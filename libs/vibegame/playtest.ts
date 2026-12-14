import { createHmac } from 'node:crypto';
import type { ClientBase } from 'pg';
import { parseRateLimitSecret } from '../db/rate-limit.ts';
import type { VibegamePlaytestResult } from './types.ts';

const CLIENT_HASH_PATTERN = /^[0-9a-f]{64}$/;

export type VibegamePlaytestInput = {
	gameId: string;
	ip: string;
	clientHash: string;
	activeSeconds: number;
	secret: string;
	now?: Date;
};

export class VibegameGameNotFoundError extends Error {
	constructor(gameId: string) {
		super(`Vibe Game is not listed: ${gameId}`);
		this.name = 'VibegameGameNotFoundError';
	}
}

export function hashVibegameVisitor(secret: string, ip: string, clientHash: string): string {
	const parsedSecret = parseRateLimitSecret(secret);
	if (!parsedSecret) throw new Error('Playtest hash secret must have at least 32 bytes');
	return createHmac('sha256', parsedSecret).update(`${ip}:${clientHash}`).digest('hex');
}

export async function recordVibegamePlaytest(
	db: ClientBase,
	{ gameId, ip, clientHash, activeSeconds, secret, now }: VibegamePlaytestInput,
): Promise<VibegamePlaytestResult> {
	const parsedSecret = parseRateLimitSecret(secret);
	if (!parsedSecret) throw new Error('Playtest hash secret must have at least 32 bytes');
	const visitorIp = ip.trim();
	if (!visitorIp) throw new Error('Playtest IP is required');
	if (!CLIENT_HASH_PATTERN.test(clientHash)) throw new Error('Playtest clientHash must be SHA-256 hex');
	if (!Number.isInteger(activeSeconds) || activeSeconds < 60 || activeSeconds > 86400) {
		throw new Error('Playtest activeSeconds must be an integer from 60 to 86400');
	}

	await db.query('begin');
	try {
		const game = await db.query('select id from vibegame_games where id = $1 and hidden_at is null for update', [
			gameId,
		]);
		if (!game.rowCount) throw new VibegameGameNotFoundError(gameId);
		const playDay = await beijingDate(db, now);
		const visitorHash = hashVibegameVisitor(parsedSecret, visitorIp, clientHash);
		const inserted = await db.query(
			`insert into vibegame_playtests (game_id, visitor_hash, play_day, active_seconds)
			values ($1, $2, $3::date, $4)
			on conflict (game_id, visitor_hash, play_day) do nothing
			returning 1`,
			[gameId, visitorHash, playDay, activeSeconds],
		);
		const counted = Boolean(inserted.rowCount);
		const state = await readState(db, gameId);
		if (!state) throw new Error('Missing playtest game state');
		await db.query('commit');
		return { gameId, counted, alreadyCounted: !counted, ...state };
	} catch (error) {
		await db.query('rollback');
		throw error;
	}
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
	if (!date) throw new Error('Missing Beijing playtest date');
	return date;
}

async function readState(
	db: ClientBase,
	gameId: string,
): Promise<Pick<VibegamePlaytestResult, 'playtests' | 'heatScore' | 'popularityRank'> | null> {
	const { rows } = await db.query<{ playtests: number; heat_score: number; popularity_rank: number }>(
		`with visible as (
			select id, listed_at from vibegame_games where hidden_at is null
		), counts as (
			select v.id, v.listed_at,
				(select count(*)::int from vibegame_account_votes where game_id = v.id) as votes,
				(select count(*)::int from vibegame_playtests where game_id = v.id) as playtests
			from visible v
		), ranked as (
			select id, playtests, (votes * 3 + playtests) as heat_score,
				row_number() over (order by (votes * 3 + playtests) desc, votes desc, listed_at asc, id asc) as popularity_rank
			from counts
		)
		select playtests, heat_score, popularity_rank from ranked where id = $1`,
		[gameId],
	);
	const row = rows[0];
	if (!row) return null;
	return {
		playtests: Number(row.playtests),
		heatScore: Number(row.heat_score),
		popularityRank: Number(row.popularity_rank),
	};
}
