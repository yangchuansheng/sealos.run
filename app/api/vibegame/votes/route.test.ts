import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type { AuthConfig } from '../../../../libs/showcase/auth.ts';
import type { VibegameVoteResult } from '../../../../libs/vibegame/types.ts';
import type { VibegameVoteRouteDeps } from './route.ts';

type VotePool = NonNullable<ReturnType<NonNullable<VibegameVoteRouteDeps['getPool']>>>;

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		return nextResolve(specifier, context);
	},
});
const { handleVibegameVoteRequest } = await import('./route.ts');

const config: AuthConfig = {
	origin: 'https://auth.example',
	clientId: 'client',
	callbacks: ['https://sealos.run/api/showcase/auth/callback'],
	allowedOrigins: ['https://sealos.run'],
	secret: 's'.repeat(32),
	secure: true,
};
const result: VibegameVoteResult = {
	gameId: 'rec1',
	voted: true,
	votes: 1,
	playtests: 0,
	heatScore: 3,
	popularityRank: 1,
	remainingVotes: 9,
};

function deps(overrides: Partial<VibegameVoteRouteDeps> = {}): VibegameVoteRouteDeps {
	const client = { query: async () => ({ rows: [] }), release: () => {} };
	return {
		votingDisabled: false,
		parseConfig: () => config,
		getPool: () => ({ connect: async () => client, query: async () => ({ rows: [] }) }) as unknown as VotePool,
		readSession: () => 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643',
		sessionCookie: 'cookie',
		enforceRateLimit: async () => 'allowed',
		castVote: async () => ({ status: 'ok', result }),
		cancelVote: async () => ({ status: 'ok', result: { ...result, voted: false, remainingVotes: 10 } }),
		now: () => 1_000_000,
		...overrides,
	};
}

function request(body: unknown = { gameId: 'rec1' }, headers: Record<string, string> = {}) {
	return new Request('https://sealos.run/api/vibegame/votes', {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			origin: 'https://sealos.run',
			'x-real-ip': '192.0.2.1',
			...headers,
		},
		body: JSON.stringify(body),
	});
}

test('voting kill switch, origin, session, IP, rate limit, and body checks fail in order', async () => {
	const disabled = await handleVibegameVoteRequest(request(), 'POST', deps({ votingDisabled: true }));
	assert.equal(disabled.status, 403);
	assert.deepEqual(await disabled.json(), { error: 'voting_closed' });

	assert.equal((await handleVibegameVoteRequest(request(), 'POST', deps({ parseConfig: () => null }))).status, 503);
	assert.equal((await handleVibegameVoteRequest(request(), 'POST', deps({ getPool: () => null }))).status, 503);
	assert.equal(
		(await handleVibegameVoteRequest(request(undefined, { origin: 'https://evil.example' }), 'POST', deps()))
			.status,
		403,
	);
	assert.equal((await handleVibegameVoteRequest(request(), 'POST', deps({ readSession: () => null }))).status, 401);
	assert.equal(
		(await handleVibegameVoteRequest(request(undefined, { 'x-real-ip': '' }), 'POST', deps())).status,
		503,
	);
	const limited = await handleVibegameVoteRequest(
		request(),
		'POST',
		deps({ enforceRateLimit: async () => 'rate_limited' }),
	);
	assert.equal(limited.status, 429);
	const unavailable = await handleVibegameVoteRequest(
		request(),
		'POST',
		deps({ enforceRateLimit: async () => 'unavailable' }),
	);
	assert.equal(unavailable.status, 503);
	const invalid = await handleVibegameVoteRequest(request({ projectId: 'rec1' }), 'POST', deps());
	assert.equal(invalid.status, 400);
});

test('POST maps vote business results and always disables caching', async (t) => {
	t.mock.method(console, 'error', () => {});
	const ok = await handleVibegameVoteRequest(request(), 'POST', deps());
	assert.equal(ok.status, 200);
	assert.equal(ok.headers.get('cache-control'), 'no-store');
	assert.deepEqual(await ok.json(), result);

	for (const [status, code] of [
		['already_voted', 409],
		['daily_limit', 409],
		['game_not_found', 404],
	] as const) {
		const response = await handleVibegameVoteRequest(
			request(),
			'POST',
			deps({ castVote: async () => ({ status }) }),
		);
		assert.equal(response.status, code);
		assert.deepEqual(await response.json(), { error: code === 404 ? 'game_not_found' : status });
	}

	const failed = await handleVibegameVoteRequest(
		request(),
		'POST',
		deps({
			castVote: async () => {
				throw new Error('db offline');
			},
		}),
	);
	assert.equal(failed.status, 503);
});

test('DELETE is idempotent and returns the current vote state', async () => {
	const response = await handleVibegameVoteRequest(request(), 'DELETE', deps());
	assert.equal(response.status, 200);
	assert.equal(response.headers.get('cache-control'), 'no-store');
	assert.deepEqual(await response.json(), { ...result, voted: false, remainingVotes: 10 });

	const missing = await handleVibegameVoteRequest(
		request(),
		'DELETE',
		deps({ cancelVote: async () => ({ status: 'game_not_found' }) }),
	);
	assert.equal(missing.status, 404);
});
