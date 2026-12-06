import assert from 'node:assert/strict';
import test from 'node:test';
import { flushBlogViews } from './views-flush.ts';

test('flushBlogViews subtracts only flushed snapshot delta so views arriving mid-flush are preserved', async () => {
	const liveDeltas = new Map<string, number>([['post-a', 10]]);
	const writtenToFeishu: Array<{ record_id: string; fields: Record<string, unknown> }> = [];

	const outcome = await flushBlogViews({
		snapshotDeltas: async () => Array.from(liveDeltas, ([slug, delta]) => ({ slug, delta })),
		readRecords: async () => [{ record_id: 'rec_a', fields: { Slug: 'post-a', 浏览量: 100 } }],
		batchUpdateRecords: async (records) => {
			writtenToFeishu.push(...records);
			// Simulate 3 new visits hitting other Pods while Feishu batch_update is in flight.
			liveDeltas.set('post-a', (liveDeltas.get('post-a') ?? 0) + 3);
		},
		subtractDeltas: async (items) => {
			for (const item of items) {
				liveDeltas.set(item.slug, Math.max((liveDeltas.get(item.slug) ?? 0) - item.delta, 0));
			}
		},
	});

	assert.deepEqual(outcome, { flushed: 1, failed: 0 });
	assert.deepEqual(writtenToFeishu, [{ record_id: 'rec_a', fields: { 浏览量: 110 } }]);
	assert.equal(liveDeltas.get('post-a'), 3);
});

test('flushBlogViews keeps pending_views intact when Feishu batch_update fails', async () => {
	let subtracted = false;
	await assert.rejects(
		() =>
			flushBlogViews({
				snapshotDeltas: async () => [{ slug: 'post-a', delta: 5 }],
				readRecords: async () => [{ record_id: 'rec_a', fields: { Slug: 'post-a', 浏览量: 20 } }],
				batchUpdateRecords: async () => {
					throw new Error('Feishu 500');
				},
				subtractDeltas: async () => {
					subtracted = true;
				},
			}),
		/Feishu 500/,
	);
	assert.equal(subtracted, false);
});

test('flushBlogViews subtracts deltas per chunk so chunk-2 failure does not double-count chunk-1, and drains orphan slugs', async () => {
	const liveDeltas = new Map<string, number>([
		['post-a', 4],
		['post-b', 6],
		['post-c', 9],
		['deleted-slug', 7],
	]);
	let batchCalls = 0;

	await assert.rejects(
		() =>
			flushBlogViews({
				batchSize: 2,
				snapshotDeltas: async () => Array.from(liveDeltas, ([slug, delta]) => ({ slug, delta })),
				readRecords: async () => [
					{ record_id: 'rec_a', fields: { Slug: 'post-a', 浏览量: 10 } },
					{ record_id: 'rec_b', fields: { Slug: 'post-b', 浏览量: 20 } },
					{ record_id: 'rec_c', fields: { Slug: 'post-c', 浏览量: 30 } },
				],
				batchUpdateRecords: async () => {
					batchCalls += 1;
					if (batchCalls === 2) throw new Error('chunk 2 failed');
				},
				subtractDeltas: async (items) => {
					for (const item of items) {
						liveDeltas.set(item.slug, Math.max((liveDeltas.get(item.slug) ?? 0) - item.delta, 0));
					}
				},
			}),
		/chunk 2 failed/,
	);

	// Chunk 1 (post-a, post-b) MUST already be subtracted; chunk 2 (post-c) remains pending
	assert.equal(liveDeltas.get('post-a'), 0);
	assert.equal(liveDeltas.get('post-b'), 0);
	assert.equal(liveDeltas.get('post-c'), 9);

	// On retry when chunk 2 succeeds, orphan slug 'deleted-slug' MUST also be drained to 0
	const res = await flushBlogViews({
		batchSize: 2,
		snapshotDeltas: async () =>
			Array.from(liveDeltas, ([slug, delta]) => ({ slug, delta })).filter((d) => d.delta > 0),
		readRecords: async () => [
			{ record_id: 'rec_a', fields: { Slug: 'post-a', 浏览量: 14 } },
			{ record_id: 'rec_b', fields: { Slug: 'post-b', 浏览量: 26 } },
			{ record_id: 'rec_c', fields: { Slug: 'post-c', 浏览量: 30 } },
		],
		batchUpdateRecords: async () => {},
		subtractDeltas: async (items) => {
			for (const item of items) {
				liveDeltas.set(item.slug, Math.max((liveDeltas.get(item.slug) ?? 0) - item.delta, 0));
			}
		},
	});

	assert.deepEqual(res, { flushed: 1, failed: 1 });
	assert.equal(liveDeltas.get('post-c'), 0);
	assert.equal(liveDeltas.get('deleted-slug'), 0, 'orphan slug must be drained to 0 so cleanup can reap it');
});

test('flushBlogViews keeps unmatched deltas pending when the Bitable listing is empty (wrong/empty table guard)', async () => {
	const liveDeltas = new Map<string, number>([['post-a', 4]]);
	let subtractCalls = 0;

	const outcome = await flushBlogViews({
		snapshotDeltas: async () => Array.from(liveDeltas, ([slug, delta]) => ({ slug, delta })),
		readRecords: async () => [],
		batchUpdateRecords: async () => {},
		subtractDeltas: async () => {
			subtractCalls += 1;
		},
	});

	// An empty listing may mean a wrong/empty table or a truncated response without `total`;
	// draining then would permanently discard pending views, so they stay pending as `failed`.
	assert.deepEqual(outcome, { flushed: 0, failed: 1 });
	assert.equal(subtractCalls, 0);
	assert.equal(liveDeltas.get('post-a'), 4);
});
