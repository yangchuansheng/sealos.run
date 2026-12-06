import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import {
	cleanupZeroViewDeltas,
	clearPendingSync,
	incrementViewDelta,
	markPendingSync,
	readSyncState,
	recordBlogAlert,
	recordReconcileCompleted,
	recordViewsFlushCompleted,
	snapshotViewDeltas,
	subtractFlushedViewDeltas,
} from './sync-store.ts';

const databaseUrl = process.env['TEST_DATABASE_URL'] ?? process.env['SHOWCASE_TEST_DATABASE_URL'];

test('sync-store SQL helpers handle empty blog_sync_state and use greatest(pending_views - delta, 0)', async () => {
	assert.deepEqual(await readSyncState({ query: async () => ({ rows: [] }) }), {
		pendingSync: false,
		lastReconcileAt: null,
		lastViewsFlushAt: null,
		alertKey: 'ok',
	});

	const calls: Array<{ sql: string; values?: unknown[] }> = [];
	const mockDb = {
		async query(sql: string, values?: unknown[]) {
			calls.push({ sql, values });
			return { rows: [] };
		},
	};
	await markPendingSync(mockDb);
	await clearPendingSync(mockDb);
	await recordReconcileCompleted(mockDb);
	await recordViewsFlushCompleted(mockDb);
	await recordBlogAlert(mockDb, 'failed:test');
	await incrementViewDelta(mockDb, 'my-slug');
	await subtractFlushedViewDeltas(mockDb, [
		{ slug: 'my-slug', delta: 10 },
		{ slug: 'second-slug', delta: 4 },
	]);
	await cleanupZeroViewDeltas(mockDb);

	assert.match(calls[0]?.sql ?? '', /on conflict \(id\) do update/i);
	assert.deepEqual(calls[4]?.values, ['failed:test']);
	assert.deepEqual(calls[5]?.values, ['my-slug']);
	assert.equal(calls.length, 8, 'subtractFlushedViewDeltas must run as a single atomic SQL UPDATE');
	assert.match(calls[6]?.sql ?? '', /unnest\(\$1::text\[\], \$2::integer\[\]\)/i);
	assert.match(calls[6]?.sql ?? '', /greatest\(d\.pending_views - v\.delta, 0\)/i);
	assert.deepEqual(calls[6]?.values, [
		['my-slug', 'second-slug'],
		[10, 4],
	]);
});

test(
	'sync-store PG integration: singleton upserts and zero-loss concurrent view delta subtraction',
	{ skip: !databaseUrl },
	async () => {
		const client = new pg.Client({ connectionString: databaseUrl });
		await client.connect();
		const schema = `blog_sync_store_${process.pid}`;
		try {
			await client.query(`create schema ${schema}`);
			await client.query(`set search_path to ${schema}`);
			await client.query(await readFile(new URL('../../db/blog.sql', import.meta.url), 'utf8'));

			assert.equal((await readSyncState(client)).pendingSync, false);
			await markPendingSync(client);
			assert.equal((await readSyncState(client)).pendingSync, true);
			await clearPendingSync(client);
			assert.equal((await readSyncState(client)).pendingSync, false);
			await recordReconcileCompleted(client);
			await recordViewsFlushCompleted(client);
			await recordBlogAlert(client, 'blocked:drop');
			const state = await readSyncState(client);
			assert.ok(state.lastReconcileAt instanceof Date);
			assert.ok(state.lastViewsFlushAt instanceof Date);
			assert.equal(state.alertKey, 'blocked:drop');

			for (let i = 0; i < 10; i++) {
				await incrementViewDelta(client, 'post-a');
			}
			const snap = await snapshotViewDeltas(client);
			assert.deepEqual(snap, [{ slug: 'post-a', delta: 10 }]);
			// 3 more views arrive while flush is in flight
			for (let i = 0; i < 3; i++) {
				await incrementViewDelta(client, 'post-a');
			}
			await subtractFlushedViewDeltas(client, snap);
			assert.deepEqual(await snapshotViewDeltas(client), [{ slug: 'post-a', delta: 3 }]);
		} finally {
			await client.query(`drop schema if exists ${schema} cascade`);
			await client.end();
		}
	},
);
