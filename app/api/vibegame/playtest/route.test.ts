import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { VibegameGameNotFoundError } from '../../../../libs/vibegame/playtest.ts';
import { signVibegamePlaytestToken } from '../../../../libs/vibegame/playtest-token.ts';
import type { VibegamePlaytestResult } from '../../../../libs/vibegame/types.ts';
import type { VibegamePlaytestRouteDeps } from './route.ts';

type PlaytestPool = NonNullable<ReturnType<NonNullable<VibegamePlaytestRouteDeps['getPool']>>>;

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		return nextResolve(specifier, context);
	},
});
const { handleVibegamePlaytestRequest } = await import('./route.ts');

const secret = 's'.repeat(32);
const now = 1_800_000_000_000;
const signedToken = signVibegamePlaytestToken(secret, 'rec1', now);
const result: VibegamePlaytestResult = {
	gameId: 'rec1',
	counted: true,
	alreadyCounted: false,
	playtests: 1,
	heatScore: 1,
	popularityRank: 1,
};

function deps(overrides: Partial<VibegamePlaytestRouteDeps> = {}): VibegamePlaytestRouteDeps {
	const client = { query: async () => ({ rows: [] }), release: () => {} };
	return {
		secret,
		playEnabled: true,
		allowedOrigins: ['https://sealos.run'],
		getPool: () => ({ connect: async () => client, query: async () => ({ rows: [] }) }) as unknown as PlaytestPool,
		enforceRateLimit: async () => 'allowed',
		recordPlaytest: async () => result,
		now: () => now + 60_000,
		...overrides,
	};
}

function request(body: unknown = { gameId: 'rec1', clientHash: 'a'.repeat(64), playtestToken: signedToken }) {
	return new Request('https://sealos.run/api/vibegame/playtest', {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			origin: 'https://sealos.run',
			'x-real-ip': '192.0.2.1',
		},
		body: JSON.stringify(body),
	});
}

test('pool, origin, IP, secret, and rate limit checks fail closed in order', async () => {
	assert.equal((await handleVibegamePlaytestRequest(request(), deps({ getPool: () => null }))).status, 503);
	assert.equal(
		(
			await handleVibegamePlaytestRequest(
				new Request('https://sealos.run/api/vibegame/playtest', {
					method: 'POST',
					headers: { origin: 'https://evil.example', 'x-real-ip': '192.0.2.1' },
					body: '{}',
				}),
				deps(),
			)
		).status,
		403,
	);
	assert.equal(
		(
			await handleVibegamePlaytestRequest(
				new Request('https://sealos.run/api/vibegame/playtest', {
					method: 'POST',
					headers: { origin: 'https://sealos.run' },
					body: '{}',
				}),
				deps(),
			)
		).status,
		503,
	);
	assert.equal((await handleVibegamePlaytestRequest(request(), deps({ secret: 'too-short' }))).status, 503);
	assert.equal(
		(await handleVibegamePlaytestRequest(request(), deps({ enforceRateLimit: async () => 'rate_limited' }))).status,
		429,
	);
	assert.equal(
		(await handleVibegamePlaytestRequest(request(), deps({ enforceRateLimit: async () => 'unavailable' }))).status,
		503,
	);
});

test('anonymous playtests remain enabled when Showcase voting is disabled', async () => {
	const previous = process.env['SHOWCASE_VOTING_DISABLED'];
	process.env['SHOWCASE_VOTING_DISABLED'] = '1';
	try {
		const response = await handleVibegamePlaytestRequest(request(), deps());
		assert.equal(response.status, 200);
		assert.deepEqual(await response.json(), result);
	} finally {
		if (previous === undefined) delete process.env['SHOWCASE_VOTING_DISABLED'];
		else process.env['SHOWCASE_VOTING_DISABLED'] = previous;
	}
});

test('playtests are rejected before infrastructure access when game play is disabled', async () => {
	let poolAccessed = false;
	const response = await handleVibegamePlaytestRequest(
		request(),
		deps({
			playEnabled: false,
			getPool: () => {
				poolAccessed = true;
				return null;
			},
		}),
	);
	assert.equal(response.status, 403);
	assert.equal(response.headers.get('cache-control'), 'no-store');
	assert.deepEqual(await response.json(), { error: 'play_disabled' });
	assert.equal(poolAccessed, false);
});

test('playtest route defaults to disabled without an explicit environment opt-in', async () => {
	const previous = process.env['VIBEGAME_PLAY_ENABLED'];
	delete process.env['VIBEGAME_PLAY_ENABLED'];
	try {
		const response = await handleVibegamePlaytestRequest(request(), deps({ playEnabled: undefined }));
		assert.equal(response.status, 403);
		assert.deepEqual(await response.json(), { error: 'play_disabled' });
	} finally {
		if (previous === undefined) delete process.env['VIBEGAME_PLAY_ENABLED'];
		else process.env['VIBEGAME_PLAY_ENABLED'] = previous;
	}
});

test('invalid JSON and invalid playtest bodies return 400', async () => {
	const invalidJson = new Request('https://sealos.run/api/vibegame/playtest', {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: 'https://sealos.run', 'x-real-ip': '192.0.2.1' },
		body: '{',
	});
	assert.equal((await handleVibegamePlaytestRequest(invalidJson, deps())).status, 400);
	for (const body of [
		{ gameId: '../bad', clientHash: 'a'.repeat(64), playtestToken: signedToken },
		{ gameId: 'rec1', clientHash: 'bad', playtestToken: signedToken },
		{ gameId: 'rec1', clientHash: 'a'.repeat(64), playtestToken: undefined },
		{ gameId: 'rec1', clientHash: 'a'.repeat(64), playtestToken: 123 },
	]) {
		assert.equal((await handleVibegamePlaytestRequest(request(body), deps())).status, 400);
	}
});

test('forged, future, expired, and wrong-game tokens are rejected before rate limiting', async () => {
	let rateLimitCalls = 0;
	for (const playtestToken of [
		'forged',
		signVibegamePlaytestToken(secret, 'rec1', now + 91_000),
		signVibegamePlaytestToken(secret, 'rec1', now - 24 * 60 * 60 * 1000 - 1000),
		signVibegamePlaytestToken(secret, 'rec2', now),
	]) {
		const response = await handleVibegamePlaytestRequest(
			request({ gameId: 'rec1', clientHash: 'a'.repeat(64), playtestToken }),
			deps({
				enforceRateLimit: async () => {
					rateLimitCalls += 1;
					return 'allowed';
				},
			}),
		);
		assert.equal(response.status, 400);
		assert.deepEqual(await response.json(), { error: 'invalid_playtest_token' });
	}
	assert.equal(rateLimitCalls, 0);
});

test('the server derives active seconds from the signed issuance time', async () => {
	let recordedSeconds: number | undefined;
	const response = await handleVibegamePlaytestRequest(
		request({ gameId: 'rec1', clientHash: 'a'.repeat(64), playtestToken: signedToken, activeSeconds: 86400 }),
		deps({
			recordPlaytest: async (_db, input) => {
				recordedSeconds = input.activeSeconds;
				return result;
			},
		}),
	);
	assert.equal(response.status, 200);
	assert.equal(recordedSeconds, 60);
});

test('a valid token still cannot report before sixty seconds have elapsed', async () => {
	const response = await handleVibegamePlaytestRequest(request(), deps({ now: () => now + 59_000 }));
	assert.equal(response.status, 409);
	assert.deepEqual(await response.json(), { error: 'playtest_too_short' });
});

test('successful reports return live state without caching', async () => {
	const response = await handleVibegamePlaytestRequest(request(), deps());
	assert.equal(response.status, 200);
	assert.equal(response.headers.get('cache-control'), 'no-store');
	assert.deepEqual(await response.json(), result);
});

test('unlisted games return 404 and database failures return 503', async (t) => {
	t.mock.method(console, 'error', () => {});
	const missing = await handleVibegamePlaytestRequest(
		request(),
		deps({
			recordPlaytest: async () => {
				throw new VibegameGameNotFoundError('rec1');
			},
		}),
	);
	assert.equal(missing.status, 404);
	assert.deepEqual(await missing.json(), { error: 'game_not_found' });
	const failed = await handleVibegamePlaytestRequest(
		request(),
		deps({
			recordPlaytest: async () => {
				throw new Error('db offline');
			},
		}),
	);
	assert.equal(failed.status, 503);
	assert.equal(failed.headers.get('cache-control'), 'no-store');
});
