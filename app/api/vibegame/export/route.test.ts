import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type { VibegameExportRow } from '../../../../libs/vibegame/export.ts';
import type { VibegameExportRouteDeps } from './route.ts';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		return nextResolve(specifier, context);
	},
});
const { handleVibegameExportRequest } = await import('./route.ts');
const rows: VibegameExportRow[] = [
	{
		game_id: 'g1',
		name: 'Game',
		author: 'Author',
		url: 'https://g1.example/',
		votes: 2,
		playtests: 1,
		score: 7,
		listed_at: '2026-12-01T00:00:00.000Z',
		recent_24h_votes: 1,
		recent_24h_playtests: 1,
	},
];

function deps(overrides: Partial<VibegameExportRouteDeps> = {}): VibegameExportRouteDeps {
	return {
		secret: 's'.repeat(32),
		exportRanking: async () => ({
			rows,
			contentType: 'application/json; charset=utf-8',
			body: JSON.stringify(rows),
		}),
		...overrides,
	};
}

function request(query = 'limit=15&format=json', authorization = 'Bearer ssssssssssssssssssssssssssssssss') {
	return new Request(`https://sealos.run/api/vibegame/export?${query}`, {
		method: 'GET',
		headers: { authorization },
	});
}

test('missing configuration and unauthorized requests fail closed', async () => {
	assert.equal((await handleVibegameExportRequest(request(), deps({ secret: '' }))).status, 503);
	assert.equal((await handleVibegameExportRequest(request(), deps({ secret: 'too-short' }))).status, 503);
	assert.equal(
		(await handleVibegameExportRequest(request('limit=0&format=json', 'Bearer wrong'), deps())).status,
		401,
	);
	assert.equal((await handleVibegameExportRequest(request(), deps({ secret: `  ${'s'.repeat(32)}  ` }))).status, 200);
});

test('limit clamps to 1..15 and format must be explicit and supported', async () => {
	const seen: number[] = [];
	const exportRanking: NonNullable<VibegameExportRouteDeps['exportRanking']> = async ({ limit }) => {
		seen.push(limit);
		return { rows, contentType: 'application/json; charset=utf-8', body: JSON.stringify(rows) };
	};
	assert.equal(
		(await handleVibegameExportRequest(request('limit=0&format=json'), deps({ exportRanking }))).status,
		200,
	);
	assert.equal(
		(await handleVibegameExportRequest(request('limit=99&format=json'), deps({ exportRanking }))).status,
		200,
	);
	assert.deepEqual(seen, [1, 15]);
	for (const query of [
		'format=json',
		'limit=15',
		'limit=abc&format=json',
		'limit=1.5&format=json',
		'limit=15&format=xml',
	]) {
		assert.equal((await handleVibegameExportRequest(request(query), deps({ exportRanking }))).status, 400);
	}
});

test('CSV and JSON responses preserve content type, body, and no-store', async () => {
	const csv = await handleVibegameExportRequest(
		request('limit=15&format=csv'),
		deps({ exportRanking: async () => ({ rows, contentType: 'text/csv; charset=utf-8', body: 'csv-body' }) }),
	);
	assert.equal(csv.status, 200);
	assert.equal(csv.headers.get('content-type'), 'text/csv; charset=utf-8');
	assert.equal(csv.headers.get('cache-control'), 'no-store');
	assert.equal(await csv.text(), 'csv-body');

	const json = await handleVibegameExportRequest(request(), deps());
	assert.equal(json.status, 200);
	assert.equal(json.headers.get('content-type'), 'application/json; charset=utf-8');
	assert.equal(json.headers.get('cache-control'), 'no-store');
	assert.deepEqual(await json.json(), rows);
});

test('export failures return 503 without caching', async (t) => {
	t.mock.method(console, 'error', () => {});
	const response = await handleVibegameExportRequest(
		request(),
		deps({
			exportRanking: async () => {
				throw new Error('db offline');
			},
		}),
	);
	assert.equal(response.status, 503);
	assert.equal(response.headers.get('cache-control'), 'no-store');
	assert.deepEqual(await response.json(), { error: 'unavailable' });
});
