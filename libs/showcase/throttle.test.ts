import assert from 'node:assert/strict';
import test from 'node:test';
import { readLastSyncedAt, recordLastSyncedAt } from './store.ts';
import {
	computeNextDelayMs,
	SHOWCASE_MAX_JITTER_MS,
	SHOWCASE_SCHEDULE_INTERVAL_MS,
	SHOWCASE_THROTTLE_WINDOW_MS,
	shouldThrottleScheduledSync,
} from './throttle.ts';

test('shouldThrottleScheduledSync allows first run (null) and skips inside 4m30s window', () => {
	const now = Date.UTC(2026, 11, 4, 12, 5, 0);
	assert.equal(shouldThrottleScheduledSync(null, now), false);
	assert.equal(shouldThrottleScheduledSync(new Date(now - SHOWCASE_THROTTLE_WINDOW_MS + 1), now), true);
	assert.equal(shouldThrottleScheduledSync(new Date(now - SHOWCASE_THROTTLE_WINDOW_MS), now), false);
	assert.equal(shouldThrottleScheduledSync(new Date(now + 10_000), now), true);
});

test('computeNextDelayMs adds bounded non-negative jitter', () => {
	assert.equal(
		computeNextDelayMs(SHOWCASE_SCHEDULE_INTERVAL_MS, SHOWCASE_MAX_JITTER_MS, () => 0),
		300_000,
	);
	assert.equal(
		computeNextDelayMs(SHOWCASE_SCHEDULE_INTERVAL_MS, SHOWCASE_MAX_JITTER_MS, () => 0.5),
		315_000,
	);
	assert.equal(
		computeNextDelayMs(SHOWCASE_SCHEDULE_INTERVAL_MS, SHOWCASE_MAX_JITTER_MS, () => 1),
		330_000,
	);
});

test('readLastSyncedAt handles empty row / null / ISO string / Date and recordLastSyncedAt upserts singleton row', async () => {
	assert.equal(await readLastSyncedAt({ query: async () => ({ rows: [] }) }), null);
	assert.equal(await readLastSyncedAt({ query: async () => ({ rows: [{ last_synced_at: null }] }) }), null);
	const ts = '2026-12-04T12:00:00.000Z';
	assert.equal(
		(await readLastSyncedAt({ query: async () => ({ rows: [{ last_synced_at: ts }] }) }))?.toISOString(),
		ts,
	);
	let sql = '';
	await recordLastSyncedAt({
		query: async (text) => {
			sql = text;
			return { rows: [] };
		},
	});
	assert.match(sql, /insert into showcase_sync_state/i);
	assert.match(sql, /on conflict \(id\) do update/i);
	assert.doesNotMatch(sql, /alert_key/i);
});
