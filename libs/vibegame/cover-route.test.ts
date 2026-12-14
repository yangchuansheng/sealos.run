import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type { Pool } from 'pg';
import type { StorageConfig } from '../showcase/covers.ts';
import { VibegameCatalogNotFoundError, VibegameUnavailableError } from './catalog.ts';
import type { VibegamePublicGame } from './types.ts';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		return nextResolve(specifier, context);
	},
});
const { handleVibegameCoverRequest } = await import('../../app/api/vibegame/cover/[id]/route.ts');

const storage: StorageConfig = {
	endpoint: 'https://objects.example',
	bucket: 'bucket',
	accessKey: ['fixture', 'access'].join('-'),
	secretKey: ['fixture', 'secret'].join('-'),
	publicBaseUrl: 'https://cdn.example',
};

function game(coverUrl = 'https://cdn.example/vibegame/covers/rec1-abc.webp'): VibegamePublicGame {
	return {
		id: 'rec1',
		name: '星弹',
		subtitle: '',
		summary: '简介',
		url: 'https://game.example/',
		coverUrl,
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
	};
}

test('cover API signs a same-origin covers object and returns immutable public caching', async () => {
	const bytes = new Uint8Array([1, 2, 3]);
	let requested = '';
	let requestedKey: string | undefined;
	const response = await handleVibegameCoverRequest('rec1', {
		loadStorage: () => storage,
		getPool: () => ({ query: async () => ({ rows: [] }) }) as unknown as Pool,
		getCatalogKey: async () => 'vibegame/catalogs/selected.json',
		readCatalog: async (_config, key) => {
			requestedKey = key;
			return [game()];
		},
		fetch: async (input, init) => {
			requested = String(input);
			assert.ok(new Headers(init?.headers).has('authorization'));
			return new Response(bytes);
		},
	});
	assert.equal(response.status, 200);
	assert.equal(requestedKey, 'vibegame/catalogs/selected.json');
	assert.equal(requested, 'https://objects.example/bucket/vibegame/covers/rec1-abc.webp');
	assert.equal(response.headers.get('content-type'), 'image/webp');
	assert.equal(response.headers.get('cache-control'), 'public, max-age=86400');
	assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
});

test('unknown games, wrong hosts, and non-cover prefixes are 404 without object access', async () => {
	let fetches = 0;
	const fetchImpl: typeof fetch = async () => {
		fetches += 1;
		return new Response(null);
	};
	for (const [id, coverUrl] of [
		['missing', 'https://cdn.example/vibegame/covers/rec1-abc.webp'],
		['rec1', 'https://evil.example/vibegame/covers/rec1-abc.webp'],
		['rec1', 'https://cdn.example/vibegame/gallery/rec1-abc.webp'],
	] as const) {
		const response = await handleVibegameCoverRequest(id, {
			loadStorage: () => storage,
			getPool: () => ({ query: async () => ({ rows: [] }) }) as unknown as Pool,
			getCatalogKey: async () => 'vibegame/catalogs/selected.json',
			readCatalog: async () => [game(coverUrl)],
			fetch: fetchImpl,
		});
		assert.equal(response.status, 404);
	}
	assert.equal(fetches, 0);
});

test('cover API maps catalog and object storage failures to 503 and 502', async (t) => {
	t.mock.method(console, 'error', () => {});
	const unavailable = await handleVibegameCoverRequest('rec1', {
		loadStorage: () => storage,
		getPool: () => ({ query: async () => ({ rows: [] }) }) as unknown as Pool,
		getCatalogKey: async () => 'vibegame/catalogs/selected.json',
		readCatalog: async () => {
			throw new VibegameUnavailableError('offline');
		},
	});
	assert.equal(unavailable.status, 503);

	const missing = await handleVibegameCoverRequest('rec1', {
		loadStorage: () => storage,
		getPool: () => ({ query: async () => ({ rows: [] }) }) as unknown as Pool,
		getCatalogKey: async () => 'vibegame/catalogs/selected.json',
		readCatalog: async () => {
			throw new VibegameCatalogNotFoundError('missing');
		},
	});
	assert.equal(missing.status, 404);

	const failedObject = await handleVibegameCoverRequest('rec1', {
		loadStorage: () => storage,
		getPool: () => ({ query: async () => ({ rows: [] }) }) as unknown as Pool,
		getCatalogKey: async () => 'vibegame/catalogs/selected.json',
		readCatalog: async () => [game()],
		fetch: async () => new Response(null, { status: 503 }),
	});
	assert.equal(failedObject.status, 502);

	const noConfig = await handleVibegameCoverRequest('rec1', {
		loadStorage: () => {
			throw new Error('missing');
		},
	});
	assert.equal(noConfig.status, 503);
});
