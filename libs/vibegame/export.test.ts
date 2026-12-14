import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type { Pool } from 'pg';
import pg from 'pg';
import type { VibegameExportRow } from './export.ts';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		return nextResolve(specifier, context);
	},
});
const { exportVibegameRanking, toVibegameCsv } = await import('./export.ts');

const databaseUrl = process.env['VIBEGAME_TEST_DATABASE_URL'];
const row: VibegameExportRow = {
	game_id: 'g1',
	name: '=SUM(A1:A2)',
	author: 'Author, "Quoted"',
	url: 'https://g1.example/',
	votes: 2,
	playtests: 1,
	score: 7,
	listed_at: '2026-12-01T00:00:00.000Z',
	recent_24h_votes: 1,
	recent_24h_playtests: 1,
};

function databaseRow(overrides: Record<string, unknown> = {}) {
	return {
		game_id: 'g1',
		name: '=SUM(A1:A2)',
		author: 'Author, "Quoted"',
		url: 'https://g1.example/',
		votes: 2,
		playtests: 1,
		score: 7,
		listed_at: new Date('2026-12-01T00:00:00.000Z'),
		recent_24h_votes: 1,
		recent_24h_playtests: 1,
		...overrides,
	};
}

test('CSV export keeps the contract field order and escapes formulas and CSV syntax', () => {
	const csv = toVibegameCsv([row, { ...row, game_id: 'g2', name: '+cmd', author: '-risk', url: '@link' }]);
	assert.equal(
		csv,
		[
			'game_id,name,author,url,votes,playtests,score,listed_at,recent_24h_votes,recent_24h_playtests',
			`g1,'=SUM(A1:A2),"Author, ""Quoted""",https://g1.example/,2,1,7,2026-12-01T00:00:00.000Z,1,1`,
			`g2,'+cmd,'-risk,'@link,2,1,7,2026-12-01T00:00:00.000Z,1,1`,
		].join('\n'),
	);
});

test('CSV export neutralizes formula prefixes hidden behind tabs and line breaks', () => {
	const csv = toVibegameCsv([
		{ ...row, game_id: 'g2', name: '\t=SUM(A1:A2)', author: '\r@link', url: 'https://g2.example/' },
	]);
	assert.ok(csv.includes(`g2,'\t=SUM(A1:A2),"'\r@link",https://g2.example/`));
});

test('JSON export maps database rows and clamps the requested limit', async () => {
	const calls: { values?: unknown[] }[] = [];
	const pool = {
		query: async (config: { values?: unknown[] }) => {
			calls.push(config);
			return { rows: [databaseRow()] };
		},
	} as unknown as Pool;
	const result = await exportVibegameRanking({ limit: 99, format: 'json' }, { getPool: () => pool });
	assert.equal(calls[0]?.values?.[0], 15);
	assert.equal(result.contentType, 'application/json; charset=utf-8');
	assert.deepEqual(result.rows, [row]);
	assert.deepEqual(JSON.parse(result.body), [row]);

	await exportVibegameRanking({ limit: 0, format: 'csv' }, { getPool: () => pool });
	assert.equal(calls[1]?.values?.[0], 1);
});

test('export fails closed for an unavailable pool or unsupported format', async () => {
	await assert.rejects(exportVibegameRanking({ limit: 15, format: 'json' }, { getPool: () => null }), /unavailable/i);
	await assert.rejects(exportVibegameRanking({ limit: 15, format: 'xml' as 'json' }), /format/i);
});

test(
	'ranking uses heat, vote count, listing time, and rolling 24-hour aggregates',
	{ skip: !databaseUrl },
	async () => {
		const client = new pg.Client({ connectionString: databaseUrl });
		await client.connect();
		const schema = `vibegame_export_${process.pid}`;
		let pool: pg.Pool | undefined;
		try {
			await client.query(`create schema ${schema}`);
			await client.query(`set search_path to ${schema}`);
			await client.query(await readFile('db/vibegame.sql', 'utf8'));
			const games = [
				['g1', '2026-12-01T00:00:00Z', false],
				['g2', '2026-12-02T00:00:00Z', false],
				['g3', '2026-12-03T00:00:00Z', false],
				['g4', '2026-12-04T00:00:00Z', true],
				['g5', '2026-12-05T00:00:00Z', false],
			] as const;
			for (const [id, listedAt, hidden] of games) {
				await client.query(
					`insert into vibegame_games (id, name, summary, url, cover_url, cover_token, author, listed_at, hidden_at)
					values ($1, $1, 'summary', $2, 'https://cdn.example/cover.webp', 'token', 'Author', $3, $4)`,
					[id, `https://${id}.example/`, listedAt, hidden ? new Date() : null],
				);
			}
			const account = (n: number) => `c85cd505-fb10-4ff9-a8f4-${String(n).padStart(12, '0')}`;
			let accountIndex = 1;
			const vote = async (gameId: string, recent: boolean) => {
				await client.query(
					`insert into vibegame_account_votes (account_uid, game_id, vote_date, created_at)
					values ($1::uuid, $2, '2026-12-09', case when $3 then now() - interval '1 hour' else now() - interval '25 hours' end)`,
					[account(accountIndex++), gameId, recent],
				);
			};
			const playtest = async (gameId: string, visitor: string, recent: boolean) => {
				await client.query(
					`insert into vibegame_playtests (game_id, visitor_hash, play_day, active_seconds, created_at)
					values ($1, $2, '2026-12-09', 60, case when $3 then now() - interval '1 hour' else now() - interval '25 hours' end)`,
					[gameId, visitor, recent],
				);
			};
			await vote('g1', false);
			await vote('g1', true);
			await vote('g2', true);
			await vote('g2', true);
			await vote('g4', true);
			await vote('g4', true);
			await vote('g5', true);
			await vote('g5', true);
			await playtest('g1', 'visitor-1', true);
			await playtest('g3', 'visitor-2', true);
			await playtest('g3', 'visitor-3', true);
			await playtest('g3', 'visitor-4', false);
			await playtest('g3', 'visitor-5', false);
			await playtest('g4', 'visitor-6', true);

			pool = new pg.Pool({ connectionString: databaseUrl, options: `-c search_path=${schema}` });
			const result = await exportVibegameRanking(
				{ limit: 15, format: 'json' },
				{ getPool: () => pool as pg.Pool },
			);
			assert.deepEqual(
				result.rows.map(({ game_id, votes, playtests, score, recent_24h_votes, recent_24h_playtests }) => ({
					game_id,
					votes,
					playtests,
					score,
					recent_24h_votes,
					recent_24h_playtests,
				})),
				[
					{ game_id: 'g1', votes: 2, playtests: 1, score: 7, recent_24h_votes: 1, recent_24h_playtests: 1 },
					{ game_id: 'g2', votes: 2, playtests: 0, score: 6, recent_24h_votes: 2, recent_24h_playtests: 0 },
					{ game_id: 'g5', votes: 2, playtests: 0, score: 6, recent_24h_votes: 2, recent_24h_playtests: 0 },
					{ game_id: 'g3', votes: 0, playtests: 4, score: 4, recent_24h_votes: 0, recent_24h_playtests: 2 },
				],
			);
			const limited = await exportVibegameRanking(
				{ limit: 2, format: 'json' },
				{ getPool: () => pool as pg.Pool },
			);
			assert.deepEqual(
				limited.rows.map((entry) => entry.game_id),
				['g1', 'g2'],
			);
		} finally {
			await pool?.end();
			await client.query(`drop schema if exists ${schema} cascade`);
			await client.end();
		}
	},
);
