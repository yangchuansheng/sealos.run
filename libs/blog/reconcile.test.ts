import assert from 'node:assert/strict';
import test from 'node:test';
import type { RawBitableRecord, RawDocxBlock } from './feishu-client.ts';
import { extractBitableDateYmd, reconcileBlog, runDrainLoop } from './reconcile.ts';
import type { BlogCatalog, BlogPostSnapshot } from './schema.ts';

function makeRecord(overrides: {
	id: string;
	slug: string;
	status: string;
	title?: string;
	category?: string;
	nodeToken?: string;
	views?: number;
}): RawBitableRecord {
	return {
		record_id: overrides.id,
		fields: {
			标题: overrides.title ?? `文章 ${overrides.slug}`,
			Slug: overrides.slug,
			分类: overrides.category ?? 'AI 实战',
			标签: ['Sealos'],
			摘要: '这是一篇测试文章摘要',
			作者: 'Sealos 工程团队',
			发布日期: Date.UTC(2026, 11, 4),
			发布状态: overrides.status,
			正文文档: { link: `https://fael3z0zfze.feishu.cn/wiki/${overrides.nodeToken ?? `wik_${overrides.id}`}` },
			Wiki节点Token: overrides.nodeToken ?? `wik_${overrides.id}`,
			浏览量: overrides.views ?? 12,
		},
	};
}

const okDocBlocks: RawDocxBlock[] = [
	{ block_id: 'root', block_type: 1, children: ['p1'] },
	{ block_id: 'p1', block_type: 2, text: { elements: [{ text_run: { content: '正文内容' } }] } },
];

const whiteboardDocBlocks: RawDocxBlock[] = [
	{ block_id: 'root', block_type: 1, children: ['w1'] },
	{ block_id: 'w1', block_type: 43 },
];

test('reconcileBlog intercepts bad post & slug change while preserving prior live entry and publishing valid post', async () => {
	const existingCatalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: [
			{
				recordId: 'rec_bad',
				slug: 'old-bad',
				title: '旧版文章',
				description: '旧摘要',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 5,
				featured: false,
				url: '/blog/old-bad',
			},
			{
				recordId: 'rec_renamed',
				slug: 'original-slug',
				title: '已发布改Slug文章',
				description: '摘要',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 20,
				featured: false,
				url: '/blog/original-slug',
			},
		],
	};

	const publishedSnapshots: BlogPostSnapshot[] = [];
	let publishedCatalog: BlogCatalog | null = null;
	const updatedRecords: Array<{ record_id: string; fields: Record<string, unknown> }> = [];
	const alerts: string[] = [];

	const result = await reconcileBlog(
		{
			readRecords: async () => [
				makeRecord({ id: 'rec_bad', slug: 'old-bad', status: '待发布' }),
				makeRecord({ id: 'rec_renamed', slug: 'mutated-slug', status: '待发布' }),
				makeRecord({ id: 'rec_good', slug: 'fresh-post', status: '待发布' }),
			],
			readExistingCatalog: async () => existingCatalog,
			readExistingPostSnapshot: async () => null,
			resolveDocId: async (nodeToken) => `doc_${nodeToken}`,
			getDocRevision: async () => 7,
			listDocxBlocks: async (docId) => (docId.includes('rec_bad') ? whiteboardDocBlocks : okDocBlocks),
			downloadMedia: async () => {
				throw new Error('unexpected media download');
			},
			uploadImage: async () => {
				throw new Error('unexpected image upload');
			},
			publishPostSnapshot: async (snap) => {
				publishedSnapshots.push(snap);
			},
			publishCatalog: async (cat) => {
				publishedCatalog = cat;
			},
			batchUpdateRecords: async (updates) => {
				updatedRecords.push(...updates);
			},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
			notify: async (msg) => {
				alerts.push(msg);
			},
		},
		{ force: false },
	);

	assert.equal(result.status, 'ok');
	assert.deepEqual(
		publishedSnapshots.map((s) => s.slug),
		['fresh-post'],
	);
	assert.ok(publishedCatalog !== null);
	const slugs = new Set((publishedCatalog as BlogCatalog).posts.map((p) => p.slug));
	assert.ok(slugs.has('old-bad'), 'prior live entry for failed post must be preserved');
	assert.ok(slugs.has('original-slug'), 'prior live entry for slug-mutated post must be preserved');
	assert.ok(slugs.has('fresh-post'), 'valid new post must be published');

	const badUpdate = updatedRecords.find((u) => u.record_id === 'rec_bad');
	const renamedUpdate = updatedRecords.find((u) => u.record_id === 'rec_renamed');
	const goodUpdate = updatedRecords.find((u) => u.record_id === 'rec_good');
	assert.equal(badUpdate?.fields['发布状态'], '发布失败');
	assert.match(String(badUpdate?.fields['同步状态说明'] ?? ''), /画板/);
	assert.equal(renamedUpdate?.fields['发布状态'], '发布失败');
	assert.match(String(renamedUpdate?.fields['同步状态说明'] ?? ''), /Slug/);
	assert.equal(goodUpdate?.fields['发布状态'], '已发布');
	assert.deepEqual(goodUpdate?.fields['官网链接'], {
		text: 'https://sealos.cn/blog/fresh-post',
		link: 'https://sealos.cn/blog/fresh-post',
	});
	assert.equal(alerts.length, 1);
});

test('reconcileBlog refreshes an already-published post only when explicitly requested', async () => {
	const existingCatalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: [
			{
				recordId: 'rec_live',
				slug: 'live-post',
				title: '已发布文章',
				description: '旧摘要',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 5,
				featured: false,
				url: '/blog/live-post',
			},
		],
	};
	const publishedSnapshots: BlogPostSnapshot[] = [];
	const publishedCatalogs: BlogCatalog[] = [];
	const updatedRecords: Array<{ record_id: string; fields: Record<string, unknown> }> = [];
	const makeDeps = () => ({
		readRecords: async () => [makeRecord({ id: 'rec_live', slug: 'live-post', status: '已发布' })],
		readExistingCatalog: async () => existingCatalog,
		readExistingPostSnapshot: async () => null,
		resolveDocId: async (token: string) => `doc_${token}`,
		getDocRevision: async () => 9,
		listDocxBlocks: async () => [
			{ block_id: 'root', block_type: 1, children: ['p1'] },
			{ block_id: 'p1', block_type: 2, text: { elements: [{ text_run: { content: '更新后的正文' } }] } },
		],
		downloadMedia: async () => {
			throw new Error('unexpected media download');
		},
		uploadImage: async () => {
			throw new Error('unexpected image upload');
		},
		publishPostSnapshot: async (snapshot: BlogPostSnapshot) => {
			publishedSnapshots.push(snapshot);
		},
		publishCatalog: async (catalog: BlogCatalog) => {
			publishedCatalogs.push(catalog);
		},
		batchUpdateRecords: async (updates: Array<{ record_id: string; fields: Record<string, unknown> }>) => {
			updatedRecords.push(...updates);
		},
		readAlertKey: async () => 'ok',
		recordAlertKey: async () => {},
	});

	const normal = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(normal.status, 'ok');
	if (normal.status === 'ok') assert.equal(normal.idle, true);
	assert.equal(publishedSnapshots.length, 0);
	assert.equal(publishedCatalogs.length, 0);
	assert.equal(updatedRecords.length, 0);

	const refreshed = await reconcileBlog(makeDeps(), { force: false, refreshPublished: true });
	assert.equal(refreshed.status, 'ok');
	if (refreshed.status === 'ok') {
		assert.equal(refreshed.idle, undefined);
		assert.deepEqual(refreshed.publishedSlugs, ['live-post']);
	}
	assert.equal(publishedSnapshots.length, 1);
	assert.equal(publishedSnapshots[0]?.docRevisionId, 9);
	assert.deepEqual(publishedSnapshots[0]?.blocks, [{ type: 'paragraph', spans: [{ text: '更新后的正文' }] }]);
	assert.equal(publishedCatalogs.length, 1);
	assert.equal(publishedCatalogs[0]?.posts[0]?.recordId, 'rec_live');
	assert.equal(updatedRecords[0]?.fields['发布状态'], '已发布');
	assert.match(String(updatedRecords[0]?.fields['同步状态说明'] ?? ''), /rev=9/);
});

test('reconcileBlog blocks mass takedown >= 50% when >= 5 existing posts unless force=true', async () => {
	const existingCatalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: Array.from({ length: 6 }, (_, i) => ({
			recordId: `rec_${i}`,
			slug: `post-${i}`,
			title: `文章 ${i}`,
			description: '摘要',
			date: '2026-12-01',
			author: 'Sealos 工程团队',
			category: 'AI 实战',
			categorySlug: 'ai-agent',
			tags: [],
			readingTime: 1,
			views: 1,
			featured: false,
			url: `/blog/post-${i}`,
		})),
	};
	let catalogWritten = 0;
	const makeDeps = () => ({
		readRecords: async () => [
			makeRecord({ id: 'rec_0', slug: 'post-0', status: '已发布' }),
			makeRecord({ id: 'rec_1', slug: 'post-1', status: '已发布' }),
			makeRecord({ id: 'rec_2', slug: 'post-2', status: '已下线' }),
			makeRecord({ id: 'rec_3', slug: 'post-3', status: '已下线' }),
			makeRecord({ id: 'rec_4', slug: 'post-4', status: '已下线' }),
			makeRecord({ id: 'rec_5', slug: 'post-5', status: '已下线' }),
		],
		readExistingCatalog: async () => existingCatalog,
		readExistingPostSnapshot: async () => null,
		resolveDocId: async (t: string) => `doc_${t}`,
		getDocRevision: async () => 1,
		listDocxBlocks: async () => okDocBlocks,
		downloadMedia: async () => {
			throw new Error('unused');
		},
		uploadImage: async () => {
			throw new Error('unused');
		},
		publishPostSnapshot: async () => {},
		publishCatalog: async () => {
			catalogWritten += 1;
		},
		batchUpdateRecords: async () => {},
		readAlertKey: async () => 'ok',
		recordAlertKey: async () => {},
	});

	const blocked = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(blocked.status, 'blocked');
	assert.equal(catalogWritten, 0);

	const forced = await reconcileBlog(makeDeps(), { force: true });
	assert.equal(forced.status, 'ok');
	assert.equal(catalogWritten, 1);
});

test('runDrainLoop re-checks pending_sync AFTER unlock to eliminate TOCTOU race and enforces 14m throttle', async () => {
	let pendingSync = true;
	let locked = false;
	let passes = 0;
	let flipDuringUnlock = true;

	const res = await runDrainLoop({
		scheduled: false,
		nowMs: () => Date.UTC(2026, 11, 4, 12, 0, 0),
		tryLock: async () => {
			if (locked) return false;
			locked = true;
			return true;
		},
		unlock: async () => {
			locked = false;
			if (flipDuringUnlock) {
				// Simulate another Pod setting pending_sync=true right before unlock completed.
				flipDuringUnlock = false;
				pendingSync = true;
			}
		},
		readSyncState: async () => ({
			pendingSync,
			lastReconcileAt: null,
			lastViewsFlushAt: null,
			alertKey: 'ok',
		}),
		clearPendingSync: async () => {
			pendingSync = false;
		},
		executePass: async () => {
			passes += 1;
			return { status: 'ok' as const, publishedSlugs: [], failedCount: 0, offlineCount: 0 };
		},
		recordReconcileCompleted: async () => {},
	});

	assert.equal(res.status, 'ok');
	assert.equal(passes, 2);
	assert.equal(locked, false);

	// 14-minute scheduled throttle skips when pendingSync is false
	let executed = 0;
	const now = Date.UTC(2026, 11, 4, 12, 10, 0);
	const skipped = await runDrainLoop({
		scheduled: true,
		nowMs: () => now,
		tryLock: async () => true,
		unlock: async () => {},
		readSyncState: async () => ({
			pendingSync: false,
			lastReconcileAt: new Date(now - 10 * 60_000),
			lastViewsFlushAt: null,
			alertKey: 'ok',
		}),
		clearPendingSync: async () => {},
		executePass: async () => {
			executed += 1;
			return { status: 'ok' as const, publishedSlugs: [], failedCount: 0, offlineCount: 0 };
		},
		recordReconcileCompleted: async () => {},
	});
	assert.equal(skipped.status, 'skipped');
	assert.equal(executed, 0);
});

test('reconcileBlog preserves prior live post across subsequent passes after 发布失败, and only removes 已下线 or deleted rows (C1)', async () => {
	let liveCatalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: [
			{
				recordId: 'rec_a',
				slug: 'post-a',
				title: '文章 A',
				description: '摘要 A',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 10,
				featured: false,
				url: '/blog/post-a',
			},
		],
	};
	let records: RawBitableRecord[] = [makeRecord({ id: 'rec_a', slug: 'post-a', status: '待发布' })];
	let catalogWrites = 0;

	const makeDeps = () => ({
		readRecords: async () => records,
		readExistingCatalog: async () => liveCatalog,
		readExistingPostSnapshot: async () => null,
		resolveDocId: async (t: string) => `doc_${t}`,
		getDocRevision: async () => 2,
		listDocxBlocks: async (docId: string) => (docId.includes('rec_a') ? whiteboardDocBlocks : okDocBlocks),
		downloadMedia: async () => {
			throw new Error('unused');
		},
		uploadImage: async () => {
			throw new Error('unused');
		},
		publishPostSnapshot: async () => {},
		publishCatalog: async (cat: BlogCatalog) => {
			catalogWrites += 1;
			liveCatalog = cat;
		},
		batchUpdateRecords: async (updates: Array<{ record_id: string; fields: Record<string, unknown> }>) => {
			for (const u of updates) {
				records = records.map((r) =>
					r.record_id === u.record_id ? { ...r, fields: { ...r.fields, ...u.fields } } : r,
				);
			}
		},
		readAlertKey: async () => 'ok',
		recordAlertKey: async () => {},
	});

	// Pass 1: rec_a fails to re-publish -> status becomes 发布失败, liveCatalog still keeps post-a
	const pass1 = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(pass1.status, 'ok');
	if (pass1.status === 'ok') {
		assert.equal(pass1.failedCount, 1);
		assert.equal(pass1.offlineCount, 0);
	}
	assert.equal(records[0]?.fields['发布状态'], '发布失败');
	assert.deepEqual(
		liveCatalog.posts.map((p) => p.slug),
		['post-a'],
	);

	// Pass 2: scheduled reconcile with rec_a still 发布失败 -> MUST be idle and keep post-a live
	const pass2 = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(pass2.status, 'ok');
	if (pass2.status === 'ok') {
		assert.equal(pass2.offlineCount, 0);
		assert.equal(pass2.idle, true);
	}
	assert.equal(catalogWrites, 0);
	assert.deepEqual(
		liveCatalog.posts.map((p) => p.slug),
		['post-a'],
	);

	// Pass 3: another post rec_b publishes while rec_a is still 发布失败 -> catalog MUST keep BOTH post-a and post-b
	records = [...records, makeRecord({ id: 'rec_b', slug: 'post-b', status: '待发布' })];
	const pass3 = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(pass3.status, 'ok');
	if (pass3.status === 'ok') {
		assert.equal(pass3.offlineCount, 0);
		assert.deepEqual(pass3.publishedSlugs, ['post-b']);
	}
	assert.deepEqual(new Set(liveCatalog.posts.map((p) => p.slug)), new Set(['post-a', 'post-b']));

	// Pass 4: explicit 已下线 removes rec_a
	records = records.map((r) => (r.record_id === 'rec_a' ? { ...r, fields: { ...r.fields, 发布状态: '已下线' } } : r));
	const pass4 = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(pass4.status, 'ok');
	if (pass4.status === 'ok') {
		assert.equal(pass4.offlineCount, 1);
	}
	assert.deepEqual(
		liveCatalog.posts.map((p) => p.slug),
		['post-b'],
	);
});

test('reconcileBlog blocks dropping to 0 posts even when catalog has fewer than 5 posts (I1) and rejects empty documents', async () => {
	const smallCatalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: [
			{
				recordId: 'rec_1',
				slug: 'one',
				title: 'One',
				description: 'D1',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 1,
				featured: false,
				url: '/blog/one',
			},
			{
				recordId: 'rec_2',
				slug: 'two',
				title: 'Two',
				description: 'D2',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 1,
				featured: false,
				url: '/blog/two',
			},
		],
	};

	let catalogWrites = 0;
	const blockedDropToZero = await reconcileBlog(
		{
			readRecords: async () => [
				makeRecord({ id: 'rec_1', slug: 'one', status: '已下线' }),
				makeRecord({ id: 'rec_2', slug: 'two', status: '已下线' }),
			],
			readExistingCatalog: async () => smallCatalog,
			readExistingPostSnapshot: async () => null,
			resolveDocId: async (t) => `doc_${t}`,
			getDocRevision: async () => 1,
			listDocxBlocks: async () => okDocBlocks,
			downloadMedia: async () => {
				throw new Error('unused');
			},
			uploadImage: async () => {
				throw new Error('unused');
			},
			publishPostSnapshot: async () => {},
			publishCatalog: async () => {
				catalogWrites += 1;
			},
			batchUpdateRecords: async () => {},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
		},
		{ force: false },
	);
	assert.equal(blockedDropToZero.status, 'blocked');
	assert.equal(catalogWrites, 0);

	// Empty Docx body must be intercepted as 发布失败 instead of publishing empty blocks
	const updates: Array<{ record_id: string; fields: Record<string, unknown> }> = [];
	const emptyDocRes = await reconcileBlog(
		{
			readRecords: async () => [makeRecord({ id: 'rec_empty', slug: 'empty-doc', status: '待发布' })],
			readExistingCatalog: async () => null,
			readExistingPostSnapshot: async () => null,
			resolveDocId: async (t) => `doc_${t}`,
			getDocRevision: async () => 1,
			listDocxBlocks: async () => [{ block_id: 'root', block_type: 1, children: [] }],
			downloadMedia: async () => {
				throw new Error('unused');
			},
			uploadImage: async () => {
				throw new Error('unused');
			},
			publishPostSnapshot: async () => {
				throw new Error('empty doc must not be published');
			},
			publishCatalog: async () => {
				throw new Error('empty doc must not update catalog');
			},
			batchUpdateRecords: async (u) => {
				updates.push(...u);
			},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
		},
		{ force: false },
	);
	assert.equal(emptyDocRes.status, 'ok');
	if (emptyDocRes.status === 'ok') {
		assert.equal(emptyDocRes.failedCount, 1);
		assert.deepEqual(emptyDocRes.publishedSlugs, []);
	}
	assert.equal(updates[0]?.fields['发布状态'], '发布失败');
	assert.match(String(updates[0]?.fields['同步状态说明'] ?? ''), /为空/);
});

test('extractBitableDateYmd rejects invalid calendar dates and out-of-range timestamps', () => {
	assert.equal(extractBitableDateYmd('2026-13-01'), null);
	assert.equal(extractBitableDateYmd('2026-02-31'), null);
	assert.equal(extractBitableDateYmd('2025-02-29'), null);
	assert.equal(extractBitableDateYmd(1e20), null);
	assert.equal(extractBitableDateYmd('2024-02-29'), '2024-02-29');
	assert.equal(extractBitableDateYmd(Date.parse('2026-12-04T00:00:00+08:00')), '2026-12-04');
});

test('takedown fuse counts removed live posts even when new posts replace them, and writes zero snapshots when blocked', async () => {
	const existingCatalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: Array.from({ length: 6 }, (_, i) => ({
			recordId: `rec_${i}`,
			slug: `post-${i}`,
			title: `文章 ${i}`,
			description: '摘要',
			date: '2026-12-01',
			author: 'Sealos 工程团队',
			category: 'AI 实战',
			categorySlug: 'ai-agent',
			tags: [],
			readingTime: 1,
			views: 1,
			featured: false,
			url: `/blog/post-${i}`,
		})),
	};
	let snapshotWrites = 0;
	let catalogWrites = 0;

	const result = await reconcileBlog(
		{
			readRecords: async () => [
				makeRecord({ id: 'rec_0', slug: 'post-0', status: '待发布', title: '更新后的文章 0' }),
				makeRecord({ id: 'rec_1', slug: 'post-1', status: '已发布' }),
				makeRecord({ id: 'rec_2', slug: 'post-2', status: '已下线' }),
				makeRecord({ id: 'rec_3', slug: 'post-3', status: '已下线' }),
				makeRecord({ id: 'rec_4', slug: 'post-4', status: '已下线' }),
				makeRecord({ id: 'rec_5', slug: 'post-5', status: '已下线' }),
				makeRecord({ id: 'rec_new_1', slug: 'new-1', status: '待发布' }),
				makeRecord({ id: 'rec_new_2', slug: 'new-2', status: '待发布' }),
				makeRecord({ id: 'rec_new_3', slug: 'new-3', status: '待发布' }),
				makeRecord({ id: 'rec_new_4', slug: 'new-4', status: '待发布' }),
			],
			readExistingCatalog: async () => existingCatalog,
			readExistingPostSnapshot: async () => null,
			resolveDocId: async (t) => `doc_${t}`,
			getDocRevision: async () => 1,
			listDocxBlocks: async () => okDocBlocks,
			downloadMedia: async () => {
				throw new Error('unused');
			},
			uploadImage: async () => {
				throw new Error('unused');
			},
			publishPostSnapshot: async () => {
				snapshotWrites += 1;
			},
			publishCatalog: async () => {
				catalogWrites += 1;
			},
			batchUpdateRecords: async () => {},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
		},
		{ force: false },
	);

	assert.equal(result.status, 'blocked');
	assert.equal(snapshotWrites, 0, 'blocked pass must not mutate any live post snapshot');
	assert.equal(catalogWrites, 0);
});

test('reconcileBlog resets the alert dedup key while failures linger so recurrences re-alert, and alerts recovery only when none remain', async () => {
	let alertKey = 'ok';
	const alerts: string[] = [];
	let records: RawBitableRecord[] = [makeRecord({ id: 'rec_bad', slug: 'post-bad', status: '待发布' })];
	let catalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: [
			{
				recordId: 'rec_bad',
				slug: 'post-bad',
				title: '文章 bad',
				description: '摘要',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 1,
				featured: false,
				url: '/blog/post-bad',
			},
		],
	};

	const makeDeps = () => ({
		readRecords: async () => records,
		readExistingCatalog: async () => catalog,
		readExistingPostSnapshot: async () => null,
		resolveDocId: async (t: string) => `doc_${t}`,
		getDocRevision: async () => 1,
		listDocxBlocks: async (docId: string) => (docId.includes('rec_bad') ? whiteboardDocBlocks : okDocBlocks),
		downloadMedia: async () => {
			throw new Error('unused');
		},
		uploadImage: async () => {
			throw new Error('unused');
		},
		publishPostSnapshot: async () => {},
		publishCatalog: async (cat: BlogCatalog) => {
			catalog = cat;
		},
		batchUpdateRecords: async (updates: Array<{ record_id: string; fields: Record<string, unknown> }>) => {
			for (const u of updates) {
				records = records.map((r) =>
					r.record_id === u.record_id ? { ...r, fields: { ...r.fields, ...u.fields } } : r,
				);
			}
		},
		readAlertKey: async () => alertKey,
		recordAlertKey: async (next: string) => {
			alertKey = next;
		},
		notify: async (msg: string) => {
			alerts.push(msg);
		},
	});

	// Pass 1: rec_bad fails -> failures alert fires and stores its dedup key
	const failRes = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(failRes.status, 'ok');
	assert.notEqual(alertKey, 'ok');
	assert.equal(alerts.length, 1);

	// Pass 2: rec_bad still 发布失败 (idle) -> no recovery alert, but the dedup key resets to 'ok'
	// so an identical recurrence is not silently swallowed.
	records = records.map((r) =>
		r.record_id === 'rec_bad' ? { ...r, fields: { ...r.fields, 发布状态: '发布失败' } } : r,
	);
	const idleRes = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(idleRes.status, 'ok');
	if (idleRes.status === 'ok') assert.equal(idleRes.idle, true);
	assert.equal(alertKey, 'ok');
	assert.equal(alerts.length, 1);

	// Pass 3: rec_bad flips back to 待发布 and fails again with the identical reason -> re-alerts;
	// rec_good publishes alongside so pass 4's takedown leaves a live catalog behind.
	records = [
		...records.map((r) => (r.record_id === 'rec_bad' ? { ...r, fields: { ...r.fields, 发布状态: '待发布' } } : r)),
		makeRecord({ id: 'rec_good', slug: 'post-good', status: '待发布' }),
	];
	const recurRes = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(recurRes.status, 'ok');
	assert.notEqual(alertKey, 'ok');
	assert.equal(alerts.length, 2);
	assert.equal(alerts[0], alerts[1], 'identical recurrence must re-alert after the key reset');

	// Pass 4: rec_bad taken offline (zero 发布失败 left) -> recovery alert fires.
	records = records.map((r) =>
		r.record_id === 'rec_bad' ? { ...r, fields: { ...r.fields, 发布状态: '已下线' } } : r,
	);
	const recoveredRes = await reconcileBlog(makeDeps(), { force: false });
	assert.equal(recoveredRes.status, 'ok');
	assert.equal(alertKey, 'ok');
	assert.equal(alerts.length, 3);
	assert.match(alerts[2] ?? '', /恢复正常/);
});

test('reconcileBlog reuses cached body image metadata from existingSnapshot without re-downloading from Feishu', async () => {
	const existingSnapshot: BlogPostSnapshot = {
		version: 1,
		slug: 'post-img',
		recordId: 'rec_img',
		docId: 'doc_wik_rec_img',
		syncedAt: '2026-12-03T00:00:00.000Z',
		title: '旧标题',
		description: '旧摘要',
		date: '2026-12-01',
		author: 'Sealos 工程团队',
		category: 'AI 实战',
		categorySlug: 'ai-agent',
		tags: [],
		readingTime: 1,
		views: 5,
		featured: false,
		faqs: [],
		assets: {
			tok_cached: 'https://cdn.example.com/blog/images/cached.png',
		},
		blocks: [
			{
				type: 'callout',
				calloutType: 'info',
				children: [
					{
						type: 'image',
						url: 'https://cdn.example.com/blog/images/cached.png',
						width: 800,
						height: 600,
						alt: '图',
					},
				],
			},
		],
	};

	const downloadedTokens: string[] = [];
	const publishedSnapshots: BlogPostSnapshot[] = [];

	const result = await reconcileBlog(
		{
			readRecords: async () => [makeRecord({ id: 'rec_img', slug: 'post-img', status: '待发布' })],
			readExistingCatalog: async () => null,
			readExistingPostSnapshot: async () => existingSnapshot,
			resolveDocId: async (t) => `doc_${t}`,
			getDocRevision: async () => 5,
			listDocxBlocks: async () => [
				{ block_id: 'root', block_type: 1, children: ['i1', 'i2'] },
				{
					block_id: 'i1',
					block_type: 27,
					image: { token: 'tok_cached', caption: { content: '缓存图片的新说明' } },
				},
				{ block_id: 'i2', block_type: 27, image: { token: 'tok_new' } },
			],
			downloadMedia: async (token) => {
				downloadedTokens.push(token);
				return { buffer: Buffer.from('img'), contentType: 'image/png' };
			},
			uploadImage: async ({ fileToken }) => ({
				url: `https://cdn.example.com/blog/images/${fileToken}.png`,
				width: 320,
				height: 240,
			}),
			publishPostSnapshot: async (snap) => {
				publishedSnapshots.push(snap);
			},
			publishCatalog: async () => {},
			batchUpdateRecords: async () => {},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
		},
		{ force: false },
	);

	assert.equal(result.status, 'ok');
	assert.deepEqual(downloadedTokens, ['tok_new']);
	assert.equal(publishedSnapshots.length, 1);
	assert.equal(publishedSnapshots[0]?.assets['tok_cached'], 'https://cdn.example.com/blog/images/cached.png');
	assert.deepEqual(publishedSnapshots[0]?.blocks[0], {
		type: 'image',
		url: 'https://cdn.example.com/blog/images/cached.png',
		width: 800,
		height: 600,
		alt: '缓存图片的新说明',
	});
});

test('zero-posts fuse does not misfire when a staged snapshot publish fails: failures alert and write-backs still run', async () => {
	const existingCatalog: BlogCatalog = {
		version: 1,
		generatedAt: '2026-12-03T00:00:00.000Z',
		posts: [
			{
				recordId: 'rec_off',
				slug: 'offline-post',
				title: '下线文章',
				description: '摘要',
				date: '2026-12-01',
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 1,
				featured: false,
				url: '/blog/offline-post',
			},
		],
	};
	const updates: Array<{ record_id: string; fields: Record<string, unknown> }> = [];
	const alerts: string[] = [];
	let publishedCatalog: BlogCatalog | null = null;

	const result = await reconcileBlog(
		{
			readRecords: async () => [
				makeRecord({ id: 'rec_off', slug: 'offline-post', status: '已下线' }),
				makeRecord({ id: 'rec_new', slug: 'brand-new', status: '待发布' }),
			],
			readExistingCatalog: async () => existingCatalog,
			readExistingPostSnapshot: async () => null,
			resolveDocId: async (t) => `doc_${t}`,
			getDocRevision: async () => 1,
			listDocxBlocks: async () => okDocBlocks,
			downloadMedia: async () => {
				throw new Error('unused');
			},
			uploadImage: async () => {
				throw new Error('unused');
			},
			publishPostSnapshot: async () => {
				throw new Error('S3 503 slow down');
			},
			publishCatalog: async (cat) => {
				publishedCatalog = cat;
			},
			batchUpdateRecords: async (u) => {
				updates.push(...u);
			},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
			notify: async (msg) => {
				alerts.push(msg);
			},
		},
		{ force: false },
	);

	// Must NOT be reported as 防误删熔断: the storage failure flows through the normal failure path.
	assert.equal(result.status, 'ok');
	if (result.status === 'ok') {
		assert.equal(result.failedCount, 1);
		assert.deepEqual(result.publishedSlugs, []);
	}
	const badUpdate = updates.find((u) => u.record_id === 'rec_new');
	assert.equal(badUpdate?.fields['发布状态'], '发布失败');
	assert.match(String(badUpdate?.fields['同步状态说明'] ?? ''), /S3 503/);
	assert.ok(publishedCatalog !== null, 'explicit offline must still take effect');
	assert.deepEqual((publishedCatalog as BlogCatalog).posts, []);
	assert.ok(
		alerts.some((m) => m.includes('S3 503')),
		'failure alert must fire',
	);
	assert.ok(!alerts.some((m) => m.includes('防误删熔断')));
});

test('busy per-record draft lock skips the record silently without marking it 发布失败', async () => {
	const updates: Array<{ record_id: string; fields: Record<string, unknown> }> = [];
	const lockCalls: string[] = [];
	const unlockCalls: string[] = [];
	const readDocFor: string[] = [];

	const result = await reconcileBlog(
		{
			readRecords: async () => [
				makeRecord({ id: 'rec_lock', slug: 'locked-post', status: '待发布' }),
				makeRecord({ id: 'rec_free', slug: 'free-post', status: '待发布' }),
			],
			readExistingCatalog: async () => null,
			readExistingPostSnapshot: async () => null,
			tryRecordLock: async (recordId) => {
				lockCalls.push(recordId);
				return recordId !== 'rec_lock';
			},
			unlockRecordLock: async (recordId) => {
				unlockCalls.push(recordId);
			},
			resolveDocId: async (t) => `doc_${t}`,
			getDocRevision: async () => 1,
			listDocxBlocks: async (docId) => {
				readDocFor.push(docId);
				return okDocBlocks;
			},
			downloadMedia: async () => {
				throw new Error('unused');
			},
			uploadImage: async () => {
				throw new Error('unused');
			},
			publishPostSnapshot: async () => {},
			publishCatalog: async () => {},
			batchUpdateRecords: async (u) => {
				updates.push(...u);
			},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
		},
		{ force: false },
	);

	assert.equal(result.status, 'ok');
	if (result.status === 'ok') {
		assert.equal(result.failedCount, 0);
		assert.deepEqual(result.publishedSlugs, ['free-post']);
	}
	assert.deepEqual(lockCalls, ['rec_lock', 'rec_free']);
	assert.deepEqual(unlockCalls, ['rec_free'], 'lock released even when skipped');
	assert.equal(
		readDocFor.some((d) => d.includes('rec_lock')),
		false,
		'locked record doc is never read',
	);
	const failedUpdate = updates.find((u) => u.record_id === 'rec_lock');
	assert.equal(failedUpdate, undefined, 'skipped record must not be marked 发布失败');
});

test('cached body image with a dead S3 URL is re-downloaded and re-uploaded instead of republished', async () => {
	const existingSnapshot: BlogPostSnapshot = {
		version: 1,
		slug: 'post-img',
		recordId: 'rec_img',
		docId: 'doc_wik_rec_img',
		syncedAt: '2026-12-03T00:00:00.000Z',
		title: '旧标题',
		description: '旧摘要',
		date: '2026-12-01',
		author: 'Sealos 工程团队',
		category: 'AI 实战',
		categorySlug: 'ai-agent',
		tags: [],
		readingTime: 1,
		views: 5,
		featured: false,
		faqs: [],
		assets: {
			tok_dead: 'https://cdn.example.com/blog/images/dead.png',
		},
		blocks: [
			{
				type: 'callout',
				calloutType: 'info',
				children: [
					{
						type: 'image',
						url: 'https://cdn.example.com/blog/images/dead.png',
						width: 800,
						height: 600,
						alt: '图',
					},
				],
			},
		],
	};
	const downloadedTokens: string[] = [];
	const publishedSnapshots: BlogPostSnapshot[] = [];

	const result = await reconcileBlog(
		{
			readRecords: async () => [makeRecord({ id: 'rec_img', slug: 'post-img', status: '待发布' })],
			readExistingCatalog: async () => null,
			readExistingPostSnapshot: async () => existingSnapshot,
			resolveDocId: async (t) => `doc_${t}`,
			getDocRevision: async () => 5,
			listDocxBlocks: async () => [
				{ block_id: 'root', block_type: 1, children: ['i1'] },
				{ block_id: 'i1', block_type: 27, image: { token: 'tok_dead' } },
			],
			headImage: async (url) => !url.includes('dead.png'),
			downloadMedia: async (token) => {
				downloadedTokens.push(token);
				return { buffer: Buffer.from('img'), contentType: 'image/png' };
			},
			uploadImage: async ({ fileToken }) => ({
				url: `https://cdn.example.com/blog/images/${fileToken}-fresh.png`,
				width: 320,
				height: 240,
			}),
			publishPostSnapshot: async (snap) => {
				publishedSnapshots.push(snap);
			},
			publishCatalog: async () => {},
			batchUpdateRecords: async () => {},
			readAlertKey: async () => 'ok',
			recordAlertKey: async () => {},
		},
		{ force: false },
	);

	assert.equal(result.status, 'ok');
	assert.deepEqual(downloadedTokens, ['tok_dead'], 'dead cached URL must be re-downloaded');
	assert.equal(publishedSnapshots.length, 1);
	assert.equal(publishedSnapshots[0]?.assets['tok_dead'], 'https://cdn.example.com/blog/images/tok_dead-fresh.png');
});

test('runDrainLoop preserves publishedSlugs and offlineCount from earlier passes when a later pass fails or blocks', async () => {
	let passCount = 0;
	let pendingSync = true;
	const failedAfterPublish = await runDrainLoop({
		scheduled: false,
		maxPasses: 3,
		tryLock: async () => true,
		unlock: async () => {},
		readSyncState: async () => ({
			pendingSync,
			lastReconcileAt: null,
			lastViewsFlushAt: null,
			alertKey: 'ok',
		}),
		clearPendingSync: async () => {
			pendingSync = false;
		},
		recordReconcileCompleted: async () => {},
		executePass: async () => {
			passCount += 1;
			if (passCount === 1) {
				pendingSync = true;
				return { status: 'ok', publishedSlugs: ['post-pass-1'], failedCount: 0, offlineCount: 1, idle: false };
			}
			return { status: 'failed', reason: 'feishu timeout on pass 2' };
		},
	});

	assert.equal(failedAfterPublish.status, 'failed');
	assert.equal(failedAfterPublish.passes, 2);
	assert.deepEqual('publishedSlugs' in failedAfterPublish ? failedAfterPublish.publishedSlugs : undefined, [
		'post-pass-1',
	]);
	assert.equal('offlineCount' in failedAfterPublish ? failedAfterPublish.offlineCount : undefined, 1);

	let blockPassCount = 0;
	let blockPending = true;
	const blockedAfterPublish = await runDrainLoop({
		scheduled: false,
		maxPasses: 3,
		tryLock: async () => true,
		unlock: async () => {},
		readSyncState: async () => ({
			pendingSync: blockPending,
			lastReconcileAt: null,
			lastViewsFlushAt: null,
			alertKey: 'ok',
		}),
		clearPendingSync: async () => {
			blockPending = false;
		},
		recordReconcileCompleted: async () => {},
		executePass: async () => {
			blockPassCount += 1;
			if (blockPassCount === 1) {
				blockPending = true;
				return {
					status: 'ok',
					publishedSlugs: ['post-a', 'post-b'],
					failedCount: 0,
					offlineCount: 2,
					idle: false,
				};
			}
			return { status: 'blocked', reason: 'zero-posts fuse' };
		},
	});

	assert.equal(blockedAfterPublish.status, 'blocked');
	assert.deepEqual('publishedSlugs' in blockedAfterPublish ? blockedAfterPublish.publishedSlugs : undefined, [
		'post-a',
		'post-b',
	]);
	assert.equal('offlineCount' in blockedAfterPublish ? blockedAfterPublish.offlineCount : undefined, 2);
});
