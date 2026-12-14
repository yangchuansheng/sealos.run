import assert from 'node:assert/strict';
import test from 'node:test';
import { enforcePgRateLimit, SHOWCASE_RATE_LIMITS } from './rate-limit-guard.ts';

const secret = 's'.repeat(32);

test('vibegame voting has its own bounded rate limit', () => {
	assert.deepEqual(SHOWCASE_RATE_LIMITS.vibegameVote, { scope: 'vibegame_vote', limit: 20, windowSeconds: 60 });
});

test('vibegame playtests have their own bounded rate limit', () => {
	assert.deepEqual(SHOWCASE_RATE_LIMITS.vibegamePlaytest, {
		scope: 'vibegame_playtest',
		limit: 5,
		windowSeconds: 60,
	});
});

test('enforcePgRateLimit fails closed as unavailable when db or secret is missing or query throws', async () => {
	assert.equal(
		await enforcePgRateLimit({ db: null, secret, ...SHOWCASE_RATE_LIMITS.vote, rawKey: '192.0.2.1' }),
		'unavailable',
	);
	const okDb = { query: async () => ({ rows: [{ count: 1 }] }) };
	assert.equal(
		await enforcePgRateLimit({
			db: okDb,
			secret: 'too-short',
			...SHOWCASE_RATE_LIMITS.phoneCode,
			rawKey: '192.0.2.1',
		}),
		'unavailable',
	);
	const failDb = {
		query: async () => {
			throw new Error('conn refused');
		},
	};
	assert.equal(
		await enforcePgRateLimit({ db: failDb, secret, ...SHOWCASE_RATE_LIMITS.phoneLogin, rawKey: '192.0.2.1' }),
		'unavailable',
	);
});

test('enforcePgRateLimit returns allowed within limit and rate_limited above limit', async () => {
	let n = 0;
	const db = { query: async () => ({ rows: [{ count: ++n }] }) };
	const noPurge = () => 1;
	assert.equal(
		await enforcePgRateLimit({
			db,
			secret,
			...SHOWCASE_RATE_LIMITS.phoneCode,
			rawKey: '192.0.2.1',
			random: noPurge,
		}),
		'allowed',
	);
	assert.equal(
		await enforcePgRateLimit({
			db,
			secret,
			...SHOWCASE_RATE_LIMITS.phoneCode,
			rawKey: '192.0.2.1',
			random: noPurge,
		}),
		'allowed',
	);
	assert.equal(
		await enforcePgRateLimit({
			db,
			secret,
			...SHOWCASE_RATE_LIMITS.phoneCode,
			rawKey: '192.0.2.1',
			random: noPurge,
		}),
		'allowed',
	);
	assert.equal(
		await enforcePgRateLimit({
			db,
			secret,
			...SHOWCASE_RATE_LIMITS.phoneCode,
			rawKey: '192.0.2.1',
			random: noPurge,
		}),
		'rate_limited',
	);
});

test('enforcePgRateLimit runs opportunistic bounded cleanup on 1% sample and ignores cleanup errors', async () => {
	const sqls: string[] = [];
	const db = {
		async query(text: string) {
			sqls.push(text);
			if (/delete from site_rate_limits/i.test(text)) {
				throw new Error('cleanup transient error');
			}
			return { rows: [{ count: 1 }] };
		},
	};
	assert.equal(
		await enforcePgRateLimit({
			db,
			secret,
			...SHOWCASE_RATE_LIMITS.vote,
			rawKey: '192.0.2.1',
			random: () => 0.5,
		}),
		'allowed',
	);
	assert.equal(sqls.length, 1);

	assert.equal(
		await enforcePgRateLimit({
			db,
			secret,
			...SHOWCASE_RATE_LIMITS.vote,
			rawKey: '192.0.2.1',
			random: () => 0,
		}),
		'allowed',
	);
	assert.equal(sqls.length, 3);
	assert.match(sqls[2] ?? '', /delete from site_rate_limits/i);
});
