import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import { cancelVibegameVote, castVibegameVote, getVibegameVoteState, getVibegameVoteSummary } from './votes.ts';

const databaseUrl = process.env['VIBEGAME_TEST_DATABASE_URL'];
const account = (n: number) => `c85cd505-fb10-4ff9-a8f4-${String(n).padStart(12, '0')}`;
const beijingBeforeMidnight = new Date('2026-12-09T15:59:59.000Z');
const beijingAfterMidnight = new Date('2026-12-09T16:00:00.000Z');

async function setup(client: pg.Client, schema: string, count = 12) {
	await client.query(`create schema ${schema}`);
	await client.query(`set search_path to ${schema}`);
	await client.query(await readFile('db/vibegame.sql', 'utf8'));
	for (let index = 1; index <= count; index += 1) {
		await client.query(
			`insert into vibegame_games (id, name, summary, url, cover_url, cover_token, author)
			values ($1, $1, 'summary', $2, $3, $4, 'Author')`,
			[`g${index}`, `https://g${index}.example/`, `https://cdn.example/g${index}.webp`, `token-${index}`],
		);
	}
}

test(
	'one account can vote once per game, at most ten times per Beijing day, and revoke a vote',
	{ skip: !databaseUrl },
	async () => {
		const client = new pg.Client({ connectionString: databaseUrl });
		await client.connect();
		const schema = `vibegame_vote_rules_${process.pid}`;
		try {
			await setup(client, schema);
			const first = await castVibegameVote(client, {
				accountUid: account(1),
				gameId: 'g1',
				now: beijingBeforeMidnight,
			});
			assert.equal(first.status, 'ok');
			assert.equal(first.result.voted, true);
			assert.equal(first.result.votes, 1);
			assert.equal(first.result.remainingVotes, 9);
			assert.equal(
				(await castVibegameVote(client, { accountUid: account(1), gameId: 'g1', now: beijingBeforeMidnight }))
					.status,
				'already_voted',
			);
			for (let index = 2; index <= 10; index += 1) {
				assert.equal(
					(
						await castVibegameVote(client, {
							accountUid: account(1),
							gameId: `g${index}`,
							now: beijingBeforeMidnight,
						})
					).status,
					'ok',
				);
			}
			assert.equal(
				(await castVibegameVote(client, { accountUid: account(1), gameId: 'g11', now: beijingBeforeMidnight }))
					.status,
				'daily_limit',
			);
			const cancelled = await cancelVibegameVote(client, {
				accountUid: account(1),
				gameId: 'g1',
				now: beijingBeforeMidnight,
			});
			assert.equal(cancelled.status, 'ok');
			assert.equal(cancelled.result.voted, false);
			assert.equal(cancelled.result.remainingVotes, 1);
			assert.equal(
				(await castVibegameVote(client, { accountUid: account(1), gameId: 'g11', now: beijingBeforeMidnight }))
					.status,
				'ok',
			);
			await client.query("update vibegame_games set hidden_at = now() where id = 'g1'");
			assert.equal(
				(await castVibegameVote(client, { accountUid: account(1), gameId: 'g1', now: beijingBeforeMidnight }))
					.status,
				'game_not_found',
			);
		} finally {
			await client.query(`drop schema if exists ${schema} cascade`);
			await client.end();
		}
	},
);

test('concurrent devices cannot duplicate a vote or exceed the daily allowance', { skip: !databaseUrl }, async () => {
	const client = new pg.Client({ connectionString: databaseUrl });
	const clients = Array.from({ length: 12 }, () => new pg.Client({ connectionString: databaseUrl }));
	await client.connect();
	const schema = `vibegame_vote_concurrent_${process.pid}`;
	try {
		await setup(client, schema);
		await Promise.all(
			clients.map(async (db) => {
				await db.connect();
				await db.query(`set search_path to ${schema}`);
			}),
		);
		const duplicates = await Promise.all(
			clients
				.slice(0, 8)
				.map((db) =>
					castVibegameVote(db, { accountUid: account(2), gameId: 'g1', now: beijingBeforeMidnight }),
				),
		);
		assert.equal(duplicates.filter((result) => result.status === 'ok').length, 1);
		assert.equal(duplicates.filter((result) => result.status === 'already_voted').length, 7);

		const daily = await Promise.all(
			clients.map((db, index) =>
				castVibegameVote(db, {
					accountUid: account(3),
					gameId: `g${(index % 12) + 1}`,
					now: beijingBeforeMidnight,
				}),
			),
		);
		assert.equal(daily.filter((result) => result.status === 'ok').length, 10);
		assert.equal(daily.filter((result) => result.status === 'daily_limit').length, 2);
	} finally {
		await Promise.all(clients.map((db) => db.end()));
		await client.query(`drop schema if exists ${schema} cascade`);
		await client.end();
	}
});

test('Beijing midnight renews the allowance and state reads are idempotent', { skip: !databaseUrl }, async () => {
	const client = new pg.Client({ connectionString: databaseUrl });
	await client.connect();
	const schema = `vibegame_vote_clock_${process.pid}`;
	try {
		await setup(client, schema, 11);
		for (let index = 1; index <= 10; index += 1) {
			assert.equal(
				(
					await castVibegameVote(client, {
						accountUid: account(4),
						gameId: `g${index}`,
						now: beijingBeforeMidnight,
					})
				).status,
				'ok',
			);
		}
		assert.equal(
			(await castVibegameVote(client, { accountUid: account(4), gameId: 'g11', now: beijingBeforeMidnight }))
				.status,
			'daily_limit',
		);
		assert.equal(
			(await castVibegameVote(client, { accountUid: account(4), gameId: 'g11', now: beijingAfterMidnight }))
				.status,
			'ok',
		);
		const state = await getVibegameVoteState(client, {
			accountUid: account(4),
			gameId: 'g1',
			now: beijingAfterMidnight,
		});
		assert.equal(state?.voted, true);
		assert.equal(state?.remainingVotes, 9);
		assert.equal(
			(await cancelVibegameVote(client, { accountUid: account(4), gameId: 'g2', now: beijingAfterMidnight }))
				.status,
			'ok',
		);
		assert.equal(
			(await cancelVibegameVote(client, { accountUid: account(4), gameId: 'g2', now: beijingAfterMidnight }))
				.status,
			'ok',
		);
	} finally {
		await client.query(`drop schema if exists ${schema} cascade`);
		await client.end();
	}
});

test('vote summary returns all voted games and the current Beijing-day allowance', { skip: !databaseUrl }, async () => {
	const client = new pg.Client({ connectionString: databaseUrl });
	await client.connect();
	const schema = `vibegame_vote_summary_${process.pid}`;
	try {
		await setup(client, schema);
		assert.equal(
			(await castVibegameVote(client, { accountUid: account(5), gameId: 'g1', now: beijingBeforeMidnight }))
				.status,
			'ok',
		);
		assert.equal(
			(await castVibegameVote(client, { accountUid: account(5), gameId: 'g2', now: beijingBeforeMidnight }))
				.status,
			'ok',
		);
		assert.equal(
			(await cancelVibegameVote(client, { accountUid: account(5), gameId: 'g2', now: beijingBeforeMidnight }))
				.status,
			'ok',
		);
		assert.deepEqual(await getVibegameVoteSummary(client, { accountUid: account(5), now: beijingBeforeMidnight }), {
			votedIds: ['g1'],
			remainingVotes: 9,
		});
		assert.deepEqual(await getVibegameVoteSummary(client, { accountUid: account(6), now: beijingBeforeMidnight }), {
			votedIds: [],
			remainingVotes: 10,
		});
	} finally {
		await client.query(`drop schema if exists ${schema} cascade`);
		await client.end();
	}
});
