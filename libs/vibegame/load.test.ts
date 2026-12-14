import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type { Pool } from 'pg';
import { VibegameCatalogNotFoundError, VibegameUnavailableError } from './catalog.ts';
import type { VibegameReadConfig } from './config.ts';
import type { VibegamePublicGame } from './types.ts';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		return nextResolve(specifier, context);
	},
});
const { getVibegameRelatedGames, listVibegameGames } = await import('./load.ts');
const { handleVibegameGamesRequest } = await import('../../app/api/vibegame/games/route.ts');

const config: VibegameReadConfig = {
	databaseUrl: 'postgresql://db.example/vibegame',
	s3PublicBaseUrl: 'https://cdn.example',
};

function game(id: string, overrides: Partial<VibegamePublicGame> = {}): VibegamePublicGame {
	return {
		id,
		name: `游戏 ${id}`,
		subtitle: '',
		summary: '简介',
		url: `https://${id}.example/`,
		coverUrl: `https://cdn.example/${id}.webp`,
		gallery: [],
		author: '作者',
		authorRole: '',
		category: '动作',
		tags: [],
		aiTools: [],
		controlsHint: '',
		controls: [],
		aboutParagraphs: [],
		highlights: [],
		creatorNote: '',
		platforms: [],
		awardBadge: '',
		socialLinks: [],
		sortWeight: 0,
		listedAt: '2026-12-09T00:00:00.000Z',
		...overrides,
	};
}

function deps(games: VibegamePublicGame[]) {
	return {
		loadConfig: () => config,
		getPool: () => ({ query: async () => ({ rows: [] }) }) as unknown as Pool,
		readCatalog: async () => games,
		getCatalogKey: async () => 'vibegame/catalogs/fixture.json',
		getCounts: async () => ({
			votes: { a: 5, b: 2, c: 1, target: 0 },
			playtests: { a: 1, b: 20, c: 40, target: 0 },
			visibleIds: games.map((item) => item.id),
		}),
	};
}

test('combines catalog games with live counts and ranks by heat', async () => {
	const ranked = await listVibegameGames(deps([game('a'), game('b'), game('c')]));
	assert.deepEqual(
		ranked.map((item) => item.id),
		['c', 'b', 'a'],
	);
	assert.equal(ranked[0]?.heatScore, 43);
	assert.equal(ranked[0]?.popularityRank, 1);
});

test('the database catalog pointer selects the immutable snapshot that readers fetch', async () => {
	let requestedKey: string | undefined;
	const ranked = await listVibegameGames({
		...deps([game('a')]),
		getCatalogKey: async () => 'vibegame/catalogs/selected.json',
		readCatalog: async (_config, key) => {
			requestedKey = key;
			return [game('a')];
		},
	});
	assert.equal(requestedKey, 'vibegame/catalogs/selected.json');
	assert.equal(ranked[0]?.id, 'a');
});

test('filters stale catalog entries hidden in the database', async () => {
	const ranked = await listVibegameGames({
		...deps([game('a'), game('b')]),
		getCounts: async () => ({ votes: {}, playtests: {}, visibleIds: ['a'] }),
	});
	assert.deepEqual(
		ranked.map((item) => item.id),
		['a'],
	);
});

test('a missing catalog is an empty plaza and does not query live counts', async () => {
	let countReads = 0;
	const result = await listVibegameGames({
		...deps([]),
		readCatalog: async () => {
			throw new VibegameCatalogNotFoundError('missing');
		},
		getCounts: async () => {
			countReads += 1;
			return { votes: {}, playtests: {}, visibleIds: [] };
		},
	});
	assert.deepEqual(result, []);
	assert.equal(countReads, 0);
});

test('catalog and database failures are unavailable rather than fake empty data', async () => {
	await assert.rejects(
		listVibegameGames({
			...deps([]),
			readCatalog: async () => {
				throw new VibegameUnavailableError('offline');
			},
		}),
		VibegameUnavailableError,
	);
	await assert.rejects(listVibegameGames({ ...deps([]), getPool: () => null }), VibegameUnavailableError);
});

test('related games prefer the same category before the remaining heat order', async () => {
	const related = await getVibegameRelatedGames(
		'target',
		3,
		deps([
			game('target', { category: '动作' }),
			game('a', { category: '动作' }),
			game('b', { category: '益智' }),
			game('c', { category: '动作' }),
		]),
	);
	assert.deepEqual(
		related.map((item) => item.id),
		['c', 'a', 'b'],
	);
});

test('games API returns live data with no-store and maps infrastructure failure to 503', async () => {
	const response = await handleVibegameGamesRequest({
		load: async () => [],
		now: () => new Date('2026-12-09T00:00:00.000Z'),
	});
	assert.equal(response.status, 200);
	assert.equal(response.headers.get('cache-control'), 'no-store');
	assert.deepEqual(await response.json(), { games: [], serverTime: '2026-12-09T00:00:00.000Z' });

	const unavailable = await handleVibegameGamesRequest({
		load: async () => {
			throw new VibegameUnavailableError('offline');
		},
	});
	assert.equal(unavailable.status, 503);
});
