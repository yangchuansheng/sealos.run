import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import type { EmbedProbeResult } from './embed-probe.ts';
import { synchronizeVibegamePublication, type VibegamePublicationServices } from './publication.ts';
import { type FeishuRecord, VIBEGAME_FIELDS } from './source-table.ts';
import { hideVibegameGames, listStoredVibegameGames } from './store.ts';
import type { VibegamePublicGame } from './types.ts';

const databaseUrl = process.env['VIBEGAME_TEST_DATABASE_URL'];
const fixedNow = () => new Date('2026-12-09T00:00:00.000Z');

function record(id: string, overrides: Record<string, unknown> = {}): FeishuRecord {
	return {
		record_id: id,
		fields: {
			[VIBEGAME_FIELDS.review]: '审核通过',
			[VIBEGAME_FIELDS.listed]: true,
			[VIBEGAME_FIELDS.name]: `游戏 ${id}`,
			[VIBEGAME_FIELDS.summary]: '简介',
			[VIBEGAME_FIELDS.cover]: [{ file_token: `cover-${id}`, file_name: 'cover.png' }],
			[VIBEGAME_FIELDS.url]: `https://${id}.example/`,
			[VIBEGAME_FIELDS.author]: '作者',
			...overrides,
		},
	};
}

function services(overrides: Partial<VibegamePublicationServices> = {}): VibegamePublicationServices {
	return {
		readRecords: async () => [],
		storeMedia: async (id, media) => ({
			coverUrl: `https://cdn.example/${id}-cover.webp`,
			gallery: media.gallery.map((image) => ({
				token: image.token,
				url: `https://cdn.example/${image.token}.webp`,
			})),
			videoUrl: media.video ? `https://cdn.example/${media.video.token}.mp4` : '',
		}),
		probe: async () => ({ ok: true, status: 200, checkedAt: fixedNow().toISOString() }),
		publish: async () => 'vibegame/catalogs/fixture.json',
		now: fixedNow,
		...overrides,
	};
}

test(
	'publishes good rows, hides probe failures, repairs them later, and deduplicates alerts',
	{ skip: !databaseUrl },
	async () => {
		const db = new pg.Client({ connectionString: databaseUrl });
		await db.connect();
		const schema = `vibegame_publication_${process.pid}`;
		try {
			await db.query(`create schema ${schema}`);
			await db.query(`set search_path to ${schema}`);
			await db.query(await readFile('db/vibegame.sql', 'utf8'));
			let records = [record('one')];
			let catalog: VibegamePublicGame[] = [];
			let failProbe = false;
			const messages: string[] = [];
			const probe = async (url: string): Promise<EmbedProbeResult> =>
				failProbe && url.includes('one.example')
					? { ok: false, reason: 'x_frame_options', checkedAt: fixedNow().toISOString() }
					: { ok: true, status: 200, checkedAt: fixedNow().toISOString() };
			const sync = (now = fixedNow) =>
				synchronizeVibegamePublication(
					db,
					services({
						readRecords: async () => records,
						probe,
						publish: async (games) => {
							catalog = games;
							return 'vibegame/catalogs/fixture.json';
						},
						notify: async (message) => {
							messages.push(message);
						},
						now,
					}),
					{ force: false },
				);

			assert.equal((await sync()).status, 'ok');
			assert.equal(catalog[0]?.name, '游戏 one');
			const listedAt = catalog[0]?.listedAt;

			failProbe = true;
			records = [record('one'), record('two')];
			const failed = await sync(() => new Date('2026-12-09T07:00:00.000Z'));
			assert.equal(failed.status, 'ok');
			assert.equal(failed.hidden, 1);
			assert.match(failed.problems?.[0]?.problem ?? '', /x_frame_options/);
			assert.deepEqual(
				catalog.map((game) => game.id),
				['two'],
			);
			assert.equal((await listStoredVibegameGames(db)).find((game) => game.id === 'one')?.hidden, true);
			assert.equal(messages.length, 1);

			await sync(() => new Date('2026-12-09T07:00:00.000Z'));
			assert.equal(messages.length, 1);

			failProbe = false;
			records = [record('one')];
			const repaired = await sync(() => new Date('2026-12-09T14:00:00.000Z'));
			assert.equal(repaired.status, 'ok');
			assert.deepEqual(
				catalog.map((game) => game.id),
				['one'],
			);
			assert.equal(catalog[0]?.listedAt, listedAt);
			assert.equal(messages.length, 2);
			assert.match(messages[1] ?? '', /恢复/);
		} finally {
			await db.query(`drop schema if exists ${schema} cascade`);
			await db.end();
		}
	},
);

test('a catalog publish failure rolls back the database visibility changes', { skip: !databaseUrl }, async () => {
	const db = new pg.Client({ connectionString: databaseUrl });
	await db.connect();
	const schema = `vibegame_publication_publish_${process.pid}`;
	try {
		await db.query(`create schema ${schema}`);
		await db.query(`set search_path to ${schema}`);
		await db.query(await readFile('db/vibegame.sql', 'utf8'));
		let records = [record('one')];
		let catalog: VibegamePublicGame[] = [];
		const sync = () =>
			synchronizeVibegamePublication(
				db,
				services({
					readRecords: async () => records,
					publish: async (games) => {
						if (records.length === 2) throw new Error('S3 offline');
						catalog = games;
						return 'vibegame/catalogs/fixture.json';
					},
				}),
				{ force: false },
			);

		assert.equal((await sync()).status, 'ok');
		records = [record('one'), record('two')];
		assert.equal((await sync()).status, 'failed');
		assert.deepEqual(
			(await listStoredVibegameGames(db)).filter((game) => !game.hidden).map((game) => game.id),
			['one'],
		);
		assert.deepEqual(
			catalog.map((game) => game.id),
			['one'],
		);
	} finally {
		await db.query(`drop schema if exists ${schema} cascade`);
		await db.end();
	}
});

test('parse problems do not block healthy rows in the publication guard', { skip: !databaseUrl }, async () => {
	const db = new pg.Client({ connectionString: databaseUrl });
	await db.connect();
	const schema = `vibegame_publication_parse_${process.pid}`;
	try {
		await db.query(`create schema ${schema}`);
		await db.query(`set search_path to ${schema}`);
		await db.query(await readFile('db/vibegame.sql', 'utf8'));
		let records = ['a', 'b', 'c', 'd', 'e'].map((id) => record(id));
		let catalog: VibegamePublicGame[] = [];
		const sync = () =>
			synchronizeVibegamePublication(
				db,
				services({
					readRecords: async () => records,
					publish: async (games) => {
						catalog = games;
						return 'vibegame/catalogs/fixture.json';
					},
				}),
				{ force: false },
			);

		assert.equal((await sync()).status, 'ok');
		records = [
			record('a', { [VIBEGAME_FIELDS.summary]: undefined }),
			record('b', { [VIBEGAME_FIELDS.summary]: undefined }),
			record('c', { [VIBEGAME_FIELDS.summary]: undefined }),
			record('d'),
			record('e'),
		];
		const result = await sync();
		assert.equal(result.status, 'ok');
		assert.deepEqual(new Set(catalog.map((game) => game.id)), new Set(['d', 'e']));
		assert.equal((await listStoredVibegameGames(db)).filter((game) => game.hidden).length, 3);
	} finally {
		await db.query(`drop schema if exists ${schema} cascade`);
		await db.end();
	}
});

test('hidden rows are retried on the next sync before the six-hour window', { skip: !databaseUrl }, async () => {
	const db = new pg.Client({ connectionString: databaseUrl });
	await db.connect();
	const schema = `vibegame_publication_retry_${process.pid}`;
	try {
		await db.query(`create schema ${schema}`);
		await db.query(`set search_path to ${schema}`);
		await db.query(await readFile('db/vibegame.sql', 'utf8'));
		let catalog: VibegamePublicGame[] = [];
		const sync = (now: () => Date) =>
			synchronizeVibegamePublication(
				db,
				services({
					readRecords: async () => [record('one')],
					publish: async (games) => {
						catalog = games;
						return 'vibegame/catalogs/fixture.json';
					},
					now,
				}),
				{ force: false },
			);

		assert.equal((await sync(fixedNow)).status, 'ok');
		assert.deepEqual(
			catalog.map((game) => game.id),
			['one'],
		);

		await hideVibegameGames(db, ['one'], 'manual', false);
		assert.equal((await listStoredVibegameGames(db))[0]?.hidden, true);

		assert.equal((await sync(() => new Date('2026-12-09T00:05:00.000Z'))).status, 'ok');
		assert.deepEqual(
			catalog.map((game) => game.id),
			['one'],
		);
		assert.equal((await listStoredVibegameGames(db))[0]?.hidden, false);
	} finally {
		await db.query(`drop schema if exists ${schema} cascade`);
		await db.end();
	}
});

test(
	'one media failure does not block other rows and mass probe failure is circuit-broken',
	{ skip: !databaseUrl },
	async () => {
		const db = new pg.Client({ connectionString: databaseUrl });
		await db.connect();
		const schema = `vibegame_publication_guard_${process.pid}`;
		try {
			await db.query(`create schema ${schema}`);
			await db.query(`set search_path to ${schema}`);
			await db.query(await readFile('db/vibegame.sql', 'utf8'));
			const records = [record('a'), record('b'), record('c'), record('d')];
			let catalog: VibegamePublicGame[] = [];
			let failingMedia = '';
			let failingProbes = new Set<string>();
			const sync = ({ force = false, now = fixedNow }: { force?: boolean; now?: () => Date } = {}) =>
				synchronizeVibegamePublication(
					db,
					services({
						readRecords: async () => records,
						storeMedia: async (id, media) => {
							if (id === failingMedia) throw new Error('download failed');
							return {
								coverUrl: `https://cdn.example/${id}.webp`,
								gallery: media.gallery.map((image) => ({
									token: image.token,
									url: `https://cdn.example/${image.token}.webp`,
								})),
								videoUrl: '',
							};
						},
						probe: async (url) =>
							[...failingProbes].some((id) => url.includes(`${id}.example`))
								? { ok: false, reason: 'bad_status', checkedAt: fixedNow().toISOString() }
								: { ok: true, status: 200, checkedAt: fixedNow().toISOString() },
						publish: async (games) => {
							catalog = games;
							return 'vibegame/catalogs/fixture.json';
						},
						now,
					}),
					{ force },
				);

			assert.equal((await sync()).status, 'ok');
			assert.equal(catalog.length, 4);

			failingMedia = 'a';
			const oneFailure = await sync();
			assert.equal(oneFailure.status, 'ok');
			assert.deepEqual(
				catalog.map((game) => game.id),
				['b', 'c', 'd'],
			);
			assert.match(oneFailure.problems?.[0]?.problem ?? '', /download failed/);

			failingMedia = '';
			assert.equal((await sync({ now: () => new Date('2026-12-09T07:00:00.000Z') })).status, 'ok');
			assert.equal(catalog.length, 4);

			failingProbes = new Set(['a', 'b', 'c']);
			const before = catalog;
			const guarded = await sync({ now: () => new Date('2026-12-09T14:00:00.000Z') });
			assert.equal(guarded.status, 'blocked');
			assert.deepEqual(catalog, before);
			assert.equal((await listStoredVibegameGames(db)).filter((game) => game.hidden).length, 0);

			const forced = await sync({ force: true, now: () => new Date('2026-12-09T14:00:00.000Z') });
			assert.equal(forced.status, 'ok');
			assert.deepEqual(
				catalog.map((game) => game.id),
				['d'],
			);
		} finally {
			await db.query(`drop schema if exists ${schema} cascade`);
			await db.end();
		}
	},
);
