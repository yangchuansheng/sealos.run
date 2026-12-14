import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import type { ClientBase } from 'pg';
import pg from 'pg';
import {
	hashVibegameVisitor,
	recordVibegamePlaytest,
	VibegameGameNotFoundError,
	type VibegamePlaytestInput,
} from './playtest.ts';

const databaseUrl = process.env['VIBEGAME_TEST_DATABASE_URL'];
const secret = 's'.repeat(32);
const clientHash = 'a'.repeat(64);
const otherClientHash = 'b'.repeat(64);
const beforeMidnight = new Date('2026-12-09T15:59:59.000Z');
const afterMidnight = new Date('2026-12-09T16:00:00.000Z');
const accountUid = 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643';

function input(overrides: Partial<VibegamePlaytestInput> = {}): VibegamePlaytestInput {
	return {
		gameId: 'g1',
		ip: '192.0.2.1',
		clientHash,
		activeSeconds: 60,
		secret,
		now: beforeMidnight,
		...overrides,
	};
}

async function setup(client: pg.Client, schema: string) {
	await client.query(`create schema ${schema}`);
	await client.query(`set search_path to ${schema}`);
	await client.query(await readFile('db/vibegame.sql', 'utf8'));
	for (const id of ['g1', 'g2']) {
		await client.query(
			`insert into vibegame_games (id, name, summary, url, cover_url, cover_token, author)
			values ($1, $1, 'summary', $2, $3, 'token', 'Author')`,
			[id, `https://${id}.example/`, `https://cdn.example/${id}.webp`],
		);
	}
	await client.query(
		`insert into vibegame_account_votes (account_uid, game_id, vote_date)
		values ($1::uuid, 'g1', '2026-12-09')`,
		[accountUid],
	);
}

test('visitor hashes are deterministic HMAC-SHA256 values without the plaintext IP', () => {
	const hash = hashVibegameVisitor(secret, '192.0.2.1', clientHash);
	assert.match(hash, /^[0-9a-f]{64}$/);
	assert.equal(hash, createHmac('sha256', secret).update(`192.0.2.1:${clientHash}`).digest('hex'));
	assert.equal(hash, hashVibegameVisitor(secret, '192.0.2.1', clientHash));
	assert.equal(hash.includes('192.0.2.1'), false);
	assert.throws(() => hashVibegameVisitor('too-short', '192.0.2.1', clientHash), /secret/i);
});

test('playtest inputs fail closed before touching the database', async () => {
	const db = {
		query: async () => {
			throw new Error('database must not be called');
		},
	} as unknown as ClientBase;
	await assert.rejects(recordVibegamePlaytest(db, input({ secret: 'too-short' })), /secret/i);
	await assert.rejects(recordVibegamePlaytest(db, input({ ip: ' ' })), /ip/i);
	await assert.rejects(recordVibegamePlaytest(db, input({ clientHash: 'not-a-hash' })), /clientHash/i);
	for (const activeSeconds of [59, 60.5, 86401]) {
		await assert.rejects(recordVibegamePlaytest(db, input({ activeSeconds })), /activeSeconds/i);
	}
});

test(
	'one visitor counts once per game per Beijing day and state includes live heat and rank',
	{ skip: !databaseUrl },
	async () => {
		const client = new pg.Client({ connectionString: databaseUrl });
		await client.connect();
		const schema = `vibegame_playtest_rules_${process.pid}`;
		try {
			await setup(client, schema);
			const first = await recordVibegamePlaytest(client, input());
			assert.deepEqual(first, {
				gameId: 'g1',
				counted: true,
				alreadyCounted: false,
				playtests: 1,
				heatScore: 4,
				popularityRank: 1,
			});
			assert.deepEqual(await recordVibegamePlaytest(client, input({ activeSeconds: 120 })), {
				gameId: 'g1',
				counted: false,
				alreadyCounted: true,
				playtests: 1,
				heatScore: 4,
				popularityRank: 1,
			});
			const otherBrowser = await recordVibegamePlaytest(client, input({ clientHash: otherClientHash }));
			assert.equal(otherBrowser.counted, true);
			assert.equal(otherBrowser.playtests, 2);
			assert.equal(otherBrowser.heatScore, 5);
			const nextDay = await recordVibegamePlaytest(client, input({ now: afterMidnight }));
			assert.equal(nextDay.counted, true);
			assert.equal(nextDay.alreadyCounted, false);
			assert.equal(nextDay.playtests, 3);
			const stored = await client.query<{ active_seconds: number }>(
				`select active_seconds from vibegame_playtests where game_id = 'g1' and play_day = '2026-12-09' order by created_at`,
			);
			assert.deepEqual(
				stored.rows.map((row) => row.active_seconds),
				[60, 60],
			);
		} finally {
			await client.query(`drop schema if exists ${schema} cascade`);
			await client.end();
		}
	},
);

test('unlisted and hidden games are rejected', { skip: !databaseUrl }, async () => {
	const client = new pg.Client({ connectionString: databaseUrl });
	await client.connect();
	const schema = `vibegame_playtest_listing_${process.pid}`;
	try {
		await setup(client, schema);
		await assert.rejects(recordVibegamePlaytest(client, input({ gameId: 'missing' })), VibegameGameNotFoundError);
		await client.query(`update vibegame_games set hidden_at = now() where id = 'g2'`);
		await assert.rejects(recordVibegamePlaytest(client, input({ gameId: 'g2' })), VibegameGameNotFoundError);
	} finally {
		await client.query(`drop schema if exists ${schema} cascade`);
		await client.end();
	}
});

test('concurrent reports from one visitor insert only one daily playtest', { skip: !databaseUrl }, async () => {
	const client = new pg.Client({ connectionString: databaseUrl });
	const clients = Array.from({ length: 8 }, () => new pg.Client({ connectionString: databaseUrl }));
	await client.connect();
	const schema = `vibegame_playtest_concurrent_${process.pid}`;
	try {
		await setup(client, schema);
		await Promise.all(
			clients.map(async (db) => {
				await db.connect();
				await db.query(`set search_path to ${schema}`);
			}),
		);
		const results = await Promise.all(clients.map((db) => recordVibegamePlaytest(db, input())));
		assert.equal(results.filter((result) => result.counted).length, 1);
		assert.equal(results.filter((result) => result.alreadyCounted).length, 7);
		assert.equal(results[0]?.playtests, 1);
	} finally {
		await Promise.all(clients.map((db) => db.end()));
		await client.query(`drop schema if exists ${schema} cascade`);
		await client.end();
	}
});
