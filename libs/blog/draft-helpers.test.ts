import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {
	buildBlogInsights,
	buildDraftBitableFields,
	isEditableDraftRecordStatus,
	MAX_DRAFT_IMAGE_COUNT,
	parseAndValidateDraftForm,
	readBoundedMultipartFormData,
	recordBlogView,
	replaceDraftDocxSafely,
} from './draft-helpers.ts';

async function makePngBuffer(): Promise<Buffer> {
	return sharp({
		create: { width: 4, height: 4, channels: 4, background: { r: 10, g: 20, b: 30, alpha: 1 } },
	})
		.png()
		.toBuffer();
}

const VALID_PAYLOAD = {
	title: '测试草稿',
	slug: 'test-draft-post',
	category: 'AI 实战',
	tags: ['Sealos', 'AI'],
	description: '测试摘要',
	status: '待审核',
	markdown: '## 章节\n\n正文内容\n\n![插图](image:img_1)',
};

test('parseAndValidateDraftForm returns 403 for publish/offline statuses', async () => {
	for (const forbidden of ['待发布', '已发布', '已下线']) {
		const form = new FormData();
		form.set('payload', JSON.stringify({ ...VALID_PAYLOAD, status: forbidden }));
		const result = await parseAndValidateDraftForm(form);
		assert.equal(result.ok, false);
		if (!result.ok) {
			assert.equal(result.status, 403);
		}
	}
});

test('parseAndValidateDraftForm returns 400 for missing image:<key>, unknown category, SVG cover, and unsafe HTML', async () => {
	// Missing image:img_1
	const missingImgForm = new FormData();
	missingImgForm.set('payload', JSON.stringify(VALID_PAYLOAD));
	const missingImgRes = await parseAndValidateDraftForm(missingImgForm);
	assert.equal(missingImgRes.ok, false);
	if (!missingImgRes.ok) assert.equal(missingImgRes.status, 400);

	// Unknown category
	const badCatForm = new FormData();
	badCatForm.set('payload', JSON.stringify({ ...VALID_PAYLOAD, category: '未知分类', markdown: '纯文本' }));
	const badCatRes = await parseAndValidateDraftForm(badCatForm);
	assert.equal(badCatRes.ok, false);
	if (!badCatRes.ok) assert.equal(badCatRes.status, 400);

	// Unsafe HTML
	const htmlForm = new FormData();
	htmlForm.set('payload', JSON.stringify({ ...VALID_PAYLOAD, markdown: '<script>alert(1)</script>' }));
	const htmlRes = await parseAndValidateDraftForm(htmlForm);
	assert.equal(htmlRes.ok, false);
	if (!htmlRes.ok) assert.equal(htmlRes.status, 400);

	// SVG cover disguised as image/png
	const png = await makePngBuffer();
	const svgForm = new FormData();
	svgForm.set('payload', JSON.stringify(VALID_PAYLOAD));
	svgForm.set('img_1', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'diagram.png');
	svgForm.set(
		'cover',
		new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'], { type: 'image/png' }),
		'cover.png',
	);
	const svgRes = await parseAndValidateDraftForm(svgForm);
	assert.equal(svgRes.ok, false);
	if (!svgRes.ok) assert.equal(svgRes.status, 400);

	// Valid payload + valid png body image + valid png cover
	const okForm = new FormData();
	okForm.set('payload', JSON.stringify(VALID_PAYLOAD));
	okForm.set('img_1', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'diagram.png');
	okForm.set('cover', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'cover.png');
	const okRes = await parseAndValidateDraftForm(okForm);
	assert.equal(okRes.ok, true);
	if (okRes.ok) {
		assert.equal(okRes.data.category.slug, 'ai-agent');
		assert.equal(okRes.data.images.has('img_1'), true);
		assert.ok(okRes.data.cover);
	}
});

test('isEditableDraftRecordStatus only allows 草稿, 待审核, and 发布失败', () => {
	assert.equal(isEditableDraftRecordStatus('草稿'), true);
	assert.equal(isEditableDraftRecordStatus('待审核'), true);
	assert.equal(isEditableDraftRecordStatus('发布失败'), true);
	assert.equal(isEditableDraftRecordStatus('待发布'), false);
	assert.equal(isEditableDraftRecordStatus('已发布'), false);
	assert.equal(isEditableDraftRecordStatus('已下线'), false);
	assert.equal(isEditableDraftRecordStatus(''), false);
});

test('buildDraftBitableFields formats date timestamp, link object, cover attachment, and FAQs', () => {
	const fields = buildDraftBitableFields({
		payload: {
			title: '标题',
			slug: 'slug-1',
			category: 'AI 实战',
			tags: ['Sealos'],
			description: '摘要',
			author: 'Sealos 工程团队',
			date: '2026-12-04',
			status: '待审核',
			featured: true,
			faqs: [{ question: 'Q', answer: 'A' }],
			markdown: 'body',
		},
		categoryName: 'AI 实战',
		owner: 'alice',
		nodeToken: 'wik_1',
		reviewUrl: 'https://fael3z0zfze.feishu.cn/wiki/wik_1',
		coverToken: 'cov_1',
		includeDefaultDate: true,
	});
	assert.equal(fields['发布日期'], Date.parse('2026-12-04T00:00:00+08:00'));
	assert.deepEqual(fields['正文文档'], { text: '标题', link: 'https://fael3z0zfze.feishu.cn/wiki/wik_1' });
	assert.deepEqual(fields['封面'], [{ file_token: 'cov_1' }]);
	assert.equal(fields['提交人'], 'alice');
	assert.equal(fields['FAQ'], JSON.stringify([{ question: 'Q', answer: 'A' }]));

	assert.throws(() =>
		buildDraftBitableFields({
			payload: {
				title: '标题',
				slug: 'slug-1',
				category: 'AI 实战',
				tags: [],
				description: '摘要',
				author: 'Sealos 工程团队',
				date: '2026-13-01',
				status: '草稿',
				featured: false,
				faqs: [],
				markdown: 'body',
			},
			categoryName: 'AI 实战',
			owner: 'alice',
			includeDefaultDate: true,
		}),
	);
});

test('buildBlogInsights filters by status/category and sorts by views_desc or date_desc', () => {
	const records = [
		{
			record_id: 'rec_1',
			fields: {
				标题: '旧爆款',
				Slug: 'old-hit',
				分类: 'AI 实战',
				标签: ['AI'],
				发布状态: '已发布',
				发布日期: Date.parse('2026-11-01T00:00:00+08:00'),
				浏览量: 500,
				官网链接: { text: 'https://sealos.cn/blog/old-hit', link: 'https://sealos.cn/blog/old-hit' },
			},
		},
		{
			record_id: 'rec_2',
			fields: {
				标题: '新文章',
				Slug: 'new-post',
				分类: 'AI 实战',
				标签: ['Sealos'],
				发布状态: '已发布',
				发布日期: Date.parse('2026-12-04T00:00:00+08:00'),
				浏览量: 80,
			},
		},
		{
			record_id: 'rec_3',
			fields: {
				标题: '草稿文章',
				Slug: 'draft-k8s',
				分类: 'Kubernetes 教程',
				发布状态: '草稿',
				发布日期: Date.parse('2026-12-03T00:00:00+08:00'),
				浏览量: 0,
			},
		},
	];

	const byViews = buildBlogInsights(records, { status: '已发布', category: 'ai-agent', sort: 'views_desc' });
	assert.deepEqual(
		byViews.map((i) => i.slug),
		['old-hit', 'new-post'],
	);
	assert.equal(byViews[0]?.url, 'https://sealos.cn/blog/old-hit');

	const byDate = buildBlogInsights(records, { status: '已发布', sort: 'date_desc' });
	assert.deepEqual(
		byDate.map((i) => i.slug),
		['new-post', 'old-hit'],
	);
});

test('recordBlogView enforces IP rate limit, published slug check, 5-min dedup, delta increment, and fail-closed 503', async () => {
	const secret = 's'.repeat(32);
	const counts = new Map<string, number>();
	let deltaIncrements = 0;
	let purgeCalls = 0;
	const mockDb = {
		async query(sql: string, values?: unknown[]) {
			if (sql.includes('into site_rate_limits')) {
				const key = `${String(values?.[0])}:${String(values?.[1])}`;
				const next = (counts.get(key) ?? 0) + 1;
				counts.set(key, next);
				return { rows: [{ count: next }] };
			}
			if (sql.includes('into blog_view_deltas')) {
				deltaIncrements += 1;
				return { rows: [] };
			}
			if (sql.includes('delete from site_rate_limits')) {
				purgeCalls += 1;
				return { rows: [] };
			}
			throw new Error(`unexpected sql: ${sql}`);
		},
	};

	// First view on published slug -> counted + opportunistic purge when random < 0.01
	const first = await recordBlogView({
		db: mockDb,
		rateLimitSecret: secret,
		ip: '198.51.100.1',
		slug: 'live-post',
		isPublishedSlug: async (s) => s === 'live-post',
		random: () => 0.001,
	});
	assert.deepEqual(first, { status: 204, counted: true });
	assert.equal(deltaIncrements, 1);
	assert.equal(purgeCalls, 1);

	// Second view by same IP on same slug within 5m -> 204 but NOT incremented
	const dup = await recordBlogView({
		db: mockDb,
		rateLimitSecret: secret,
		ip: '198.51.100.1',
		slug: 'live-post',
		isPublishedSlug: async (s) => s === 'live-post',
		random: () => 0.9,
	});
	assert.deepEqual(dup, { status: 204, counted: false });
	assert.equal(deltaIncrements, 1);

	// Unknown slug -> 404
	const notFound = await recordBlogView({
		db: mockDb,
		rateLimitSecret: secret,
		ip: '198.51.100.1',
		slug: 'missing-post',
		isPublishedSlug: async () => false,
		random: () => 0.9,
	});
	assert.equal(notFound.status, 404);

	// PG failure -> Fail-Closed 503
	const broken = await recordBlogView({
		db: {
			async query() {
				throw new Error('connection refused');
			},
		},
		rateLimitSecret: secret,
		ip: '198.51.100.1',
		slug: 'live-post',
		isPublishedSlug: async () => true,
	});
	assert.equal(broken.status, 503);
});

test('readBoundedMultipartFormData rejects oversized streams with 413 and parseAndValidateDraftForm caps image count', async () => {
	const oversizedForm = new FormData();
	oversizedForm.set('payload', 'x'.repeat(2048));
	const encodedResp = new Response(oversizedForm);
	const contentType = encodedResp.headers.get('content-type') ?? '';
	const serialized = await encodedResp.arrayBuffer();

	// Declared Content-Length overflow -> 413 immediately
	const declaredReq = new Request('https://sealos.cn/api/blog/drafts', {
		method: 'POST',
		headers: { 'content-type': contentType, 'content-length': '999999' },
		body: serialized,
	});
	const declaredRes = await readBoundedMultipartFormData(declaredReq, 512);
	assert.equal(declaredRes.ok, false);
	if (!declaredRes.ok) assert.equal(declaredRes.status, 413);

	// Valid multipart body under the limit succeeds and preserves fields
	const validReq = new Request('https://sealos.cn/api/blog/drafts', {
		method: 'POST',
		headers: { 'content-type': contentType },
		body: serialized,
	});
	const validBounded = await readBoundedMultipartFormData(validReq, 16 * 1024);
	assert.equal(validBounded.ok, true);
	if (validBounded.ok) {
		assert.equal(validBounded.formData.get('payload'), 'x'.repeat(2048));
	}

	// Streaming overflow without Content-Length -> 413 mid-stream
	let chunksPulled = 0;
	const stream = new ReadableStream<Uint8Array>({
		pull(controller) {
			chunksPulled += 1;
			if (chunksPulled > 20) {
				controller.close();
				return;
			}
			controller.enqueue(new Uint8Array(256));
		},
	});
	const streamReq = new Request('https://sealos.cn/api/blog/drafts', {
		method: 'POST',
		headers: { 'content-type': 'multipart/form-data; boundary=----test' },
		body: stream,
		// @ts-expect-error Node fetch RequestInit supports duplex
		duplex: 'half',
	});
	const streamRes = await readBoundedMultipartFormData(streamReq, 512);
	assert.equal(streamRes.ok, false);
	if (!streamRes.ok) assert.equal(streamRes.status, 413);
	assert.ok(chunksPulled <= 4, `should stop pulling stream early, pulled ${chunksPulled}`);

	// Too many body images (> MAX_DRAFT_IMAGE_COUNT) -> 400
	const tooManyMarkdown = Array.from({ length: MAX_DRAFT_IMAGE_COUNT + 1 }, (_, i) => `![img](image:img_${i})`).join(
		'\n\n',
	);
	const tooManyForm = new FormData();
	tooManyForm.set('payload', JSON.stringify({ ...VALID_PAYLOAD, markdown: tooManyMarkdown }));
	const tooManyRes = await parseAndValidateDraftForm(tooManyForm);
	assert.equal(tooManyRes.ok, false);
	if (!tooManyRes.ok) {
		assert.equal(tooManyRes.status, 400);
		assert.equal(tooManyRes.error, 'too_many_images');
	}
});

test('replaceDraftDocxSafely rolls back appended blocks by ID on failure, verifies human edits before deleting, and never lets unlock mask the outcome', async () => {
	type ReplaceDeps = Parameters<typeof replaceDraftDocxSafely>[0];
	let docBlocks: string[] = [];
	const baseDeps = (overrides: Partial<ReplaceDeps>): ReplaceDeps => ({
		tryLock: async () => true,
		unlock: async () => {},
		getRecord: async () => ({
			record_id: 'rec_1',
			fields: { 发布状态: '草稿', Slug: 'same-slug', Wiki节点Token: 'wik_1' },
		}),
		listAllRecords: async () => [],
		getWikiNodeDocId: async () => 'doc_1',
		listDocxTopLevelChildIds: async () => [...docBlocks],
		appendDocxDescendants: async () => ({}),
		uploadDocxImageAndBind: async () => 'tok',
		deleteDocxChildrenRange: async () => {},
		uploadCover: async () => undefined,
		updateRecord: async () => {},
		recordId: 'rec_1',
		slug: 'same-slug',
		compiled: { childrenId: ['b_1'], descendants: [], imagePlaceholders: [] },
		images: new Map(),
		buildFields: () => ({}),
		...overrides,
	});

	// 1. Image upload failure -> appended blocks rolled back BY ID, old prefix untouched
	docBlocks = ['old_1', 'old_2'];
	const deletedRanges: Array<[number, number]> = [];
	let unlocked = false;
	await assert.rejects(
		() =>
			replaceDraftDocxSafely(
				baseDeps({
					unlock: async () => {
						unlocked = true;
					},
					listDocxTopLevelChildIds: async () => [...docBlocks],
					appendDocxDescendants: async () => {
						docBlocks = [...docBlocks, 'new_1', 'new_img'];
						return { b_1: 'new_1', b_img: 'new_img' };
					},
					uploadDocxImageAndBind: async () => {
						throw new Error('Feishu upload 502');
					},
					deleteDocxChildrenRange: async (_docId, start, end) => {
						deletedRanges.push([start, end]);
						docBlocks.splice(start, end - start);
					},
					updateRecord: async () => {
						throw new Error('must not update record on upload error');
					},
					compiled: {
						childrenId: ['b_1', 'b_img'],
						descendants: [],
						imagePlaceholders: [{ blockId: 'b_img', imageKey: 'img_1' }],
					},
					images: new Map([
						['img_1', { fileName: 'a.png', buffer: Buffer.from([1]), mimeType: 'image/png' }],
					]),
				}),
			),
		/Feishu upload 502/,
	);
	assert.equal(unlocked, true);
	// Rollback deletes by per-ID indices in descending order so earlier deletions never shift targets.
	assert.deepEqual(deletedRanges, [
		[3, 4],
		[2, 3],
	]);
	assert.deepEqual(docBlocks, ['old_1', 'old_2'], 'original doc blocks must survive upload failure');

	// 2. Human flips status to 待发布 mid-upload -> 409, rollback by ID, never overwrite status
	docBlocks = ['old_1', 'old_2'];
	let recordReads = 0;
	let recordUpdated = false;
	const conflictRes = await replaceDraftDocxSafely(
		baseDeps({
			getRecord: async () => {
				recordReads += 1;
				return {
					record_id: 'rec_1',
					fields: {
						发布状态: recordReads === 1 ? '草稿' : '待发布',
						Slug: 'same-slug',
						Wiki节点Token: 'wik_1',
					},
				};
			},
			listDocxTopLevelChildIds: async () => [...docBlocks],
			appendDocxDescendants: async () => {
				docBlocks = [...docBlocks, 'new_1'];
				return { b_1: 'new_1' };
			},
			deleteDocxChildrenRange: async (_docId, start, end) => {
				docBlocks.splice(start, end - start);
			},
			updateRecord: async () => {
				recordUpdated = true;
			},
		}),
	);
	assert.equal(conflictRes.ok, false);
	if (!conflictRes.ok) assert.equal(conflictRes.status, 409);
	assert.equal(recordUpdated, false);
	assert.deepEqual(docBlocks, ['old_1', 'old_2']);

	// 3. Human structural edit during the upload window -> 409 doc_modified, appended rolled back
	//    by ID while the editor's own blocks survive.
	docBlocks = ['old_1', 'old_2'];
	const editedDeletes: Array<[number, number]> = [];
	const editedRes = await replaceDraftDocxSafely(
		baseDeps({
			listDocxTopLevelChildIds: async () => [...docBlocks],
			appendDocxDescendants: async () => {
				// A reviewer inserts a block at the head while the save is uploading.
				docBlocks = ['human_1', ...docBlocks, 'new_1'];
				return { b_1: 'new_1' };
			},
			deleteDocxChildrenRange: async (_docId, start, end) => {
				editedDeletes.push([start, end]);
				docBlocks.splice(start, end - start);
			},
		}),
	);
	assert.equal(editedRes.ok, false);
	if (!editedRes.ok) assert.equal(editedRes.error, 'doc_modified');
	// Rollback removed exactly the appended block (found by ID); the human's head insert survives.
	assert.deepEqual(editedDeletes, [[3, 4]]);
	assert.deepEqual(docBlocks, ['human_1', 'old_1', 'old_2']);

	// 4. updateRecord fails after the prefix delete -> error propagates without a bogus rollback
	docBlocks = ['old_1', 'old_2'];
	await assert.rejects(
		() =>
			replaceDraftDocxSafely(
				baseDeps({
					listDocxTopLevelChildIds: async () => [...docBlocks],
					appendDocxDescendants: async () => {
						docBlocks = [...docBlocks, 'new_1'];
						return { b_1: 'new_1' };
					},
					deleteDocxChildrenRange: async (_docId, start, end) => {
						docBlocks.splice(start, end - start);
					},
					updateRecord: async () => {
						throw new Error('Feishu update 500');
					},
				}),
			),
		/Feishu update 500/,
	);

	// 5. Unlock failure must NOT discard a fully successful replacement
	docBlocks = ['old_1'];
	const okRes = await replaceDraftDocxSafely(
		baseDeps({
			unlock: async () => {
				throw new Error('pg_advisory_unlock: connection lost');
			},
			listDocxTopLevelChildIds: async () => [...docBlocks],
			appendDocxDescendants: async () => {
				docBlocks = [...docBlocks, 'new_1'];
				return { b_1: 'new_1' };
			},
			deleteDocxChildrenRange: async (_docId, start, end) => {
				docBlocks.splice(start, end - start);
			},
		}),
	);
	assert.equal(okRes.ok, true);
	if (okRes.ok) assert.equal(okRes.nodeToken, 'wik_1');

	// 6. Busy per-record lock -> 409 draft_save_in_progress without touching Feishu
	const busyRes = await replaceDraftDocxSafely(
		baseDeps({
			tryLock: async () => false,
			getRecord: async () => {
				throw new Error('must not touch Feishu when lock busy');
			},
		}),
	);
	assert.equal(busyRes.ok, false);
	if (!busyRes.ok) {
		assert.equal(busyRes.status, 409);
		assert.equal(busyRes.error, 'draft_save_in_progress');
	}
});
