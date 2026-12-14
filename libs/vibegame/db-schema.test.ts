import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';

const databaseUrl = process.env['VIBEGAME_TEST_DATABASE_URL'] ?? process.env['SHOWCASE_TEST_DATABASE_URL'];

test(
	'vibegame schema is idempotent and contains all public detail and dedupe fields',
	{ skip: !databaseUrl },
	async () => {
		const db = new pg.Client({ connectionString: databaseUrl });
		const schema = `vibegame_schema_${process.pid}`;
		await db.connect();
		try {
			await db.query(`create schema ${schema}`);
			await db.query(`set search_path to ${schema}`);
			const sql = await readFile('db/vibegame.sql', 'utf8');
			await db.query(sql);
			await db.query(sql);

			for (const table of [
				'vibegame_games',
				'vibegame_account_votes',
				'vibegame_playtests',
				'vibegame_sync_state',
			]) {
				const result = await db.query<{ table_name: string }>(
					'select table_name from information_schema.tables where table_schema = $1 and table_name = $2',
					[schema, table],
				);
				assert.equal(result.rows[0]?.table_name, table);
			}

			const columns = await db.query<{ column_name: string; data_type: string }>(
				`select column_name, data_type from information_schema.columns
			 where table_schema = $1 and table_name = 'vibegame_games'`,
				[schema],
			);
			const byName = new Map(columns.rows.map((row) => [row.column_name, row.data_type]));
			for (const name of [
				'subtitle',
				'author_role',
				'tags',
				'controls',
				'about_paragraphs',
				'highlights',
				'creator_note',
				'platforms',
				'video_url',
				'video_token',
				'embeddable',
				'embed_check_reason',
				'embed_checked_at',
			]) {
				assert.ok(byName.has(name), `missing vibegame_games.${name}`);
			}
			assert.equal(byName.get('tags'), 'jsonb');
			assert.equal(byName.get('controls'), 'jsonb');
			assert.equal(byName.get('about_paragraphs'), 'jsonb');
			assert.equal(byName.get('highlights'), 'jsonb');
			assert.equal(byName.get('platforms'), 'jsonb');

			const playDay = await db.query<{ data_type: string }>(
				`select data_type from information_schema.columns
			 where table_schema = $1 and table_name = 'vibegame_playtests' and column_name = 'play_day'`,
				[schema],
			);
			assert.equal(playDay.rows[0]?.data_type, 'date');

			const indexes = await db.query<{ indexname: string }>(
				'select indexname from pg_indexes where schemaname = $1',
				[schema],
			);
			const indexNames = new Set(indexes.rows.map((row) => row.indexname));
			for (const name of [
				'vibegame_account_votes_game_idx',
				'vibegame_account_votes_daily_idx',
				'vibegame_playtests_game_idx',
			]) {
				assert.ok(indexNames.has(name), `missing index ${name}`);
			}
		} finally {
			await db.query(`drop schema if exists ${schema} cascade`);
			await db.end();
		}
	},
);
