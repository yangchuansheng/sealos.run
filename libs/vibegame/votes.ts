import type { ClientBase } from 'pg';
import type { VibegameVoteResult } from './types.ts';

const DAILY_VOTE_LIMIT = 10;

export type VibegameVoteInput = { accountUid: string; gameId: string; now?: Date };
export type CastVibegameVoteResult =
	| { status: 'ok'; result: VibegameVoteResult }
	| { status: 'already_voted' | 'daily_limit' | 'game_not_found' };
export type CancelVibegameVoteResult = { status: 'ok'; result: VibegameVoteResult } | { status: 'game_not_found' };

export async function castVibegameVote(
	db: ClientBase,
	{ accountUid, gameId, now }: VibegameVoteInput,
): Promise<CastVibegameVoteResult> {
	await db.query('begin');
	try {
		await lockAccount(db, accountUid);
		const game = await db.query('select id from vibegame_games where id = $1 and hidden_at is null for update', [
			gameId,
		]);
		if (!game.rowCount) {
			await db.query('commit');
			return { status: 'game_not_found' };
		}
		const voteDate = await beijingDate(db, now);
		const existing = await db.query(
			'select 1 from vibegame_account_votes where account_uid = $1::uuid and game_id = $2',
			[accountUid, gameId],
		);
		if (existing.rowCount) {
			await db.query('commit');
			return { status: 'already_voted' };
		}
		const daily = await db.query<{ count: number }>(
			'select count(*)::int as count from vibegame_account_votes where account_uid = $1::uuid and vote_date = $2::date',
			[accountUid, voteDate],
		);
		if ((daily.rows[0]?.count ?? 0) >= DAILY_VOTE_LIMIT) {
			await db.query('commit');
			return { status: 'daily_limit' };
		}
		await db.query(
			'insert into vibegame_account_votes (account_uid, game_id, vote_date) values ($1::uuid, $2, $3::date)',
			[accountUid, gameId, voteDate],
		);
		const result = await readState(db, accountUid, gameId, voteDate);
		if (!result) throw new Error('Missing voted game');
		await db.query('commit');
		return { status: 'ok', result };
	} catch (error) {
		await db.query('rollback');
		throw error;
	}
}

export async function cancelVibegameVote(
	db: ClientBase,
	{ accountUid, gameId, now }: VibegameVoteInput,
): Promise<CancelVibegameVoteResult> {
	await db.query('begin');
	try {
		await lockAccount(db, accountUid);
		const game = await db.query('select id from vibegame_games where id = $1 and hidden_at is null for update', [
			gameId,
		]);
		if (!game.rowCount) {
			await db.query('commit');
			return { status: 'game_not_found' };
		}
		const voteDate = await beijingDate(db, now);
		await db.query('delete from vibegame_account_votes where account_uid = $1::uuid and game_id = $2', [
			accountUid,
			gameId,
		]);
		const result = await readState(db, accountUid, gameId, voteDate);
		if (!result) throw new Error('Missing cancelled game');
		await db.query('commit');
		return { status: 'ok', result };
	} catch (error) {
		await db.query('rollback');
		throw error;
	}
}

export async function getVibegameVoteState(
	db: ClientBase,
	{ accountUid, gameId, now }: VibegameVoteInput,
): Promise<VibegameVoteResult | null> {
	const voteDate = await beijingDate(db, now);
	return readState(db, accountUid, gameId, voteDate);
}

export type VibegameVoteSummary = { votedIds: string[]; remainingVotes: number };

export async function getVibegameVoteSummary(
	db: ClientBase,
	{ accountUid, now }: { accountUid: string; now?: Date },
): Promise<VibegameVoteSummary> {
	const voteDate = await beijingDate(db, now);
	const { rows } = await db.query<{ voted_ids: string[] | null; remaining_votes: number }>(
		`with daily as (
			select count(*)::int as count from vibegame_account_votes
			where account_uid = $1::uuid and vote_date = $2::date
		)
		select
			coalesce((
				select array_agg(game_id order by game_id) from vibegame_account_votes
				where account_uid = $1::uuid
			), '{}'::text[]) as voted_ids,
			greatest(0, $3 - (select count from daily)) as remaining_votes`,
		[accountUid, voteDate, DAILY_VOTE_LIMIT],
	);
	const row = rows[0];
	if (!row) throw new Error('Missing vote summary');
	return {
		votedIds: row.voted_ids ?? [],
		remainingVotes: Number(row.remaining_votes),
	};
}

async function lockAccount(db: ClientBase, accountUid: string): Promise<void> {
	await db.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [accountUid]);
}

async function beijingDate(db: ClientBase, now?: Date): Promise<string> {
	const { rows } = now
		? await db.query<{ date: string }>(
				"select to_char(($1::timestamptz at time zone 'Asia/Shanghai')::date, 'YYYY-MM-DD') as date",
				[now.toISOString()],
			)
		: await db.query<{ date: string }>(
				"select to_char((clock_timestamp() at time zone 'Asia/Shanghai')::date, 'YYYY-MM-DD') as date",
			);
	const date = rows[0]?.date;
	if (!date) throw new Error('Missing Beijing voting date');
	return date;
}

async function readState(
	db: ClientBase,
	accountUid: string,
	gameId: string,
	voteDate: string,
): Promise<VibegameVoteResult | null> {
	const { rows } = await db.query<{
		votes: number;
		playtests: number;
		heat_score: number;
		popularity_rank: number;
		voted: boolean;
		daily_count: number;
	}>(
		`with visible as (
			select id, listed_at from vibegame_games where hidden_at is null
		), counts as (
			select v.id, v.listed_at,
				(select count(*)::int from vibegame_account_votes where game_id = v.id) as votes,
				(select count(*)::int from vibegame_playtests where game_id = v.id) as playtests
			from visible v
		), ranked as (
			select id, votes, playtests, (votes * 3 + playtests) as heat_score,
				row_number() over (order by (votes * 3 + playtests) desc, votes desc, listed_at asc, id asc) as popularity_rank
			from counts
		)
		select r.votes, r.playtests, r.heat_score, r.popularity_rank,
			exists(select 1 from vibegame_account_votes where account_uid = $1::uuid and game_id = r.id) as voted,
			(select count(*)::int from vibegame_account_votes where account_uid = $1::uuid and vote_date = $3::date) as daily_count
		from ranked r where r.id = $2`,
		[accountUid, gameId, voteDate],
	);
	const row = rows[0];
	if (!row) return null;
	return {
		gameId,
		voted: Boolean(row.voted),
		votes: Number(row.votes),
		playtests: Number(row.playtests),
		heatScore: Number(row.heat_score),
		popularityRank: Number(row.popularity_rank),
		remainingVotes: Math.max(0, DAILY_VOTE_LIMIT - Number(row.daily_count)),
	};
}
