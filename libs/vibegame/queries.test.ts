import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import { getVibegameCounts } from './queries.ts';

const databaseUrl = process.env['VIBEGAME_TEST_DATABASE_URL'];

test('aggregates votes and playtests per game', { skip: !databaseUrl }, async () => {
	const db = new pg.Client({ connectionString: databaseUrl });
	await db.connect();
	const schema = `vibegame_counts_${process.pid}`;
	try {
		await db.query(`create schema ${schema}`);
		await db.query(`set search_path to ${schema}`);
		await db.query(await readFile('db/vibegame.sql', 'utf8'));
		await db.query(
			`insert into vibegame_games (id, name, summary, url, cover_url, cover_token, author) values
				('a', 'A', 'summary', 'https://a.example/', 'https://cdn.example/a.webp', 'a', 'Author'),
				('b', 'B', 'summary', 'https://b.example/', 'https://cdn.example/b.webp', 'b', 'Author')`,
		);
		await db.query(
			`insert into vibegame_account_votes (account_uid, game_id, vote_date) values
				('00000000-0000-4000-8000-000000000001', 'a', current_date),
				('00000000-0000-4000-8000-000000000002', 'a', current_date),
				('00000000-0000-4000-8000-000000000003', 'b', current_date)`,
		);
		await db.query(
			`insert into vibegame_playtests (game_id, visitor_hash, play_day, active_seconds) values
				('a', 'one', current_date, 60),
				('a', 'two', current_date, 60),
				('a', 'three', current_date, 60),
				('b', 'one', current_date, 60)`,
		);
		assert.deepEqual(await getVibegameCounts(db), {
			votes: { a: 2, b: 1 },
			playtests: { a: 3, b: 1 },
			visibleIds: ['a', 'b'],
		});
	} finally {
		await db.query(`drop schema if exists ${schema} cascade`);
		await db.end();
	}
});
