import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type { VibegameConfig } from './config.ts';
import type { VibegameSyncDeps, VibegameSyncResult } from './sync.ts';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		return nextResolve(specifier, context);
	},
});
const { handleVibegameSyncRequest } = await import('../../app/api/vibegame/sync/route.ts');
const {
	computeNextDelayMs,
	shouldThrottleScheduledSync,
	VIBEGAME_MAX_JITTER_MS,
	VIBEGAME_SCHEDULE_INTERVAL_MS,
	VIBEGAME_THROTTLE_WINDOW_MS,
} = await import('./scheduler.ts');
const { runVibegameSync } = await import('./sync.ts');

const config = {
	feishu: { appId: 'app', appSecret: ['fixture', 'secret'].join('-'), baseToken: 'base', tableId: 'table' },
	storage: {
		endpoint: 'https://objects.example',
		bucket: 'bucket',
		accessKey: ['fixture', 'access'].join('-'),
		secretKey: ['fixture', 'storage'].join('-'),
		publicBaseUrl: 'https://cdn.example',
	},
} as VibegameConfig;

test('scheduler jitter is bounded and scheduled sync throttles at the shared window', () => {
	assert.equal(
		computeNextDelayMs(VIBEGAME_SCHEDULE_INTERVAL_MS, VIBEGAME_MAX_JITTER_MS, () => -1),
		VIBEGAME_SCHEDULE_INTERVAL_MS,
	);
	assert.equal(
		computeNextDelayMs(VIBEGAME_SCHEDULE_INTERVAL_MS, VIBEGAME_MAX_JITTER_MS, () => 0.5),
		VIBEGAME_SCHEDULE_INTERVAL_MS + VIBEGAME_MAX_JITTER_MS / 2,
	);
	assert.equal(
		computeNextDelayMs(VIBEGAME_SCHEDULE_INTERVAL_MS, VIBEGAME_MAX_JITTER_MS, () => 2),
		VIBEGAME_SCHEDULE_INTERVAL_MS + VIBEGAME_MAX_JITTER_MS,
	);
	assert.equal(shouldThrottleScheduledSync(null, 1_000_000), false);
	assert.equal(shouldThrottleScheduledSync(new Date(1_000_000 - VIBEGAME_THROTTLE_WINDOW_MS + 1), 1_000_000), true);
	assert.equal(shouldThrottleScheduledSync(new Date(1_000_000 - VIBEGAME_THROTTLE_WINDOW_MS), 1_000_000), false);
});

test('advisory lock contention returns busy and scheduled runs skip inside the throttle window', async () => {
	for (const mode of ['busy', 'skipped'] as const) {
		let released = false;
		let unlocked = false;
		const client = {
			query: async (text: string) => {
				if (text.includes('pg_try_advisory_lock')) return { rows: [{ locked: mode === 'skipped' }] };
				if (text.includes('last_synced_at')) return { rows: [{ last_synced_at: new Date(999_000) }] };
				if (text.includes('pg_advisory_unlock')) {
					unlocked = true;
					return { rows: [] };
				}
				assert.fail(`unexpected query: ${text}`);
			},
			release: () => {
				released = true;
			},
		};
		const deps: VibegameSyncDeps = {
			enabled: () => true,
			getPool: () => ({ connect: async () => client }),
			loadConfig: () => config,
			now: () => 1_000_000,
		};
		const result = await runVibegameSync({ force: false, scheduled: mode === 'skipped' }, deps);
		assert.equal(result.status, mode);
		assert.equal(released, true);
		assert.equal(unlocked, mode === 'skipped');
	}
});

test('disabled sync is reported as unconfigured', async () => {
	const result = await runVibegameSync(
		{ force: false },
		{ enabled: () => false, getPool: () => null, loadConfig: () => config, now: () => 0 },
	);
	assert.deepEqual(result, { status: 'unconfigured', missing: ['VIBEGAME_SYNC_ENABLED'] });
});

test('sync route authenticates before running and maps busy, failed, and unconfigured statuses', async () => {
	const secret = 's'.repeat(32);
	const request = (authorization?: string) =>
		new Request('https://example.com/api/vibegame/sync?force=1', {
			method: 'POST',
			headers: authorization ? { authorization } : {},
		});

	assert.equal(
		(
			await handleVibegameSyncRequest(request(), {
				secret,
				synchronize: async () => ({ status: 'ok', listed: 0, hidden: 0, problems: [] }),
			})
		).status,
		401,
	);
	assert.equal(
		(
			await handleVibegameSyncRequest(request('Bearer short'), {
				secret: 'short',
				synchronize: async () => ({ status: 'ok', listed: 0, hidden: 0, problems: [] }),
			})
		).status,
		503,
	);
	assert.equal(
		(
			await handleVibegameSyncRequest(request(), {
				secret: undefined,
				synchronize: async () => ({ status: 'ok', listed: 0, hidden: 0, problems: [] }),
			})
		).status,
		503,
	);
	assert.equal(
		(
			await handleVibegameSyncRequest(request(`Bearer ${secret}`), {
				secret: `  ${secret}  `,
				synchronize: async () => ({ status: 'ok', listed: 0, hidden: 0, problems: [] }),
			})
		).status,
		200,
	);

	for (const [status, expected] of [
		['ok', 200],
		['busy', 409],
		['blocked', 409],
		['failed', 502],
		['unconfigured', 503],
	] as const) {
		let force: boolean | undefined;
		const response = await handleVibegameSyncRequest(request(`Bearer ${secret}`), {
			secret,
			synchronize: async (options) => {
				force = options.force;
				return { status } as VibegameSyncResult;
			},
		});
		assert.equal(response.status, expected);
		assert.equal(force, true);
	}
});
