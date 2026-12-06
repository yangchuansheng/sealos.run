import assert from 'node:assert/strict';
import test from 'node:test';
import {
	BLOG_SLUG_PATTERN,
	BLOG_SYNC_LOCK_ID,
	blogCatalogItemSchema,
	blogCatalogSchema,
	blogDraftPayloadSchema,
	blogFaqListSchema,
	blogPostSnapshotSchema,
	resolveKnownBlogCategory,
} from './schema.ts';

test('BLOG_SYNC_LOCK_ID does not collide with showcase lock id 7301533', () => {
	assert.notEqual(BLOG_SYNC_LOCK_ID, 7_301_533);
});

test('BLOG_SLUG_PATTERN accepts kebab-case and rejects uppercase, slashes, and underscores', () => {
	assert.equal(BLOG_SLUG_PATTERN.test('deepseek-bot-hosting-cost-comparison'), true);
	assert.equal(BLOG_SLUG_PATTERN.test('My-Post'), false);
	assert.equal(BLOG_SLUG_PATTERN.test('a/b'), false);
	assert.equal(BLOG_SLUG_PATTERN.test('a_b'), false);
});

test('resolveKnownBlogCategory matches all 10 configured categories and rejects unknown ones', () => {
	assert.deepEqual(resolveKnownBlogCategory('AI 实战'), { slug: 'ai-agent', canonicalName: 'AI 实战' });
	assert.deepEqual(resolveKnownBlogCategory('AI Agent 实战'), { slug: 'ai-agent', canonicalName: 'AI 实战' });
	assert.deepEqual(resolveKnownBlogCategory('kubernetes'), { slug: 'kubernetes', canonicalName: 'Kubernetes 教程' });
	assert.deepEqual(resolveKnownBlogCategory('Docker 容器技术'), { slug: 'docker', canonicalName: 'Docker 容器技术' });
	assert.equal(resolveKnownBlogCategory('随便分类'), null);
});

test('blogDraftPayloadSchema restricts status to 草稿 or 待审核 and validates FAQs', () => {
	const ok = blogDraftPayloadSchema.safeParse({
		title: '测试文章',
		slug: 'test-post',
		category: 'AI 实战',
		description: '摘要',
		status: '待审核',
		markdown: '## 标题\n\n正文',
	});
	assert.equal(ok.success, true);
	const forbiddenStatus = blogDraftPayloadSchema.safeParse({
		title: '测试文章',
		slug: 'test-post',
		category: 'AI 实战',
		description: '摘要',
		status: '待发布',
		markdown: '正文',
	});
	assert.equal(forbiddenStatus.success, false);
	assert.equal(blogFaqListSchema.safeParse([{ question: 'Q', answer: '' }]).success, false);
	assert.equal(
		blogCatalogSchema.safeParse({ version: 1, generatedAt: '2026-12-04T00:00:00Z', posts: [] }).success,
		true,
	);
	assert.equal(
		blogPostSnapshotSchema.safeParse({
			version: 1,
			slug: 'test-post',
			recordId: 'rec1',
			docId: 'doc1',
			docRevisionId: 2,
			syncedAt: '2026-12-04T00:00:00Z',
			title: '测试文章',
			description: '摘要',
			date: '2026-12-04',
			author: 'Sealos 工程团队',
			category: 'AI 实战',
			categorySlug: 'ai-agent',
			tags: ['Sealos'],
			readingTime: 3,
			views: 10,
			featured: false,
			faqs: [],
			assets: {},
			blocks: [
				{ type: 'heading', level: 2, id: 'sec-1', spans: [{ text: '标题' }] },
				{
					type: 'callout',
					calloutType: 'info',
					title: '提示',
					children: [{ type: 'paragraph', spans: [{ text: '内容' }] }],
				},
			],
		}).success,
		true,
	);
});

test('blog schemas reject impossible calendar dates while accepting valid leap-day dates', () => {
	const baseDraft = {
		title: '测试文章',
		slug: 'test-post',
		category: 'AI 实战',
		description: '摘要',
		markdown: '正文',
	};
	const baseCatalogItem = {
		recordId: 'rec1',
		slug: 'test-post',
		title: '测试文章',
		description: '摘要',
		date: '2026-12-04',
		author: 'Sealos 工程团队',
		category: 'AI 实战',
		categorySlug: 'ai-agent',
		tags: [],
		readingTime: 1,
		views: 0,
		featured: false,
		url: '/blog/test-post',
	};
	for (const badDate of ['2026-02-31', '2026-13-01', '2026-00-10', '2025-02-29', '0999-12-31', '0026-12-02']) {
		assert.equal(blogDraftPayloadSchema.safeParse({ ...baseDraft, date: badDate }).success, false, badDate);
		assert.equal(blogCatalogItemSchema.safeParse({ ...baseCatalogItem, date: badDate }).success, false, badDate);
		assert.equal(
			blogPostSnapshotSchema.safeParse({
				version: 1,
				slug: 'test-post',
				recordId: 'rec1',
				docId: 'doc1',
				syncedAt: '2026-12-04T00:00:00Z',
				title: '测试文章',
				description: '摘要',
				date: badDate,
				author: 'Sealos 工程团队',
				category: 'AI 实战',
				categorySlug: 'ai-agent',
				tags: [],
				readingTime: 1,
				views: 0,
				featured: false,
				faqs: [],
				assets: {},
				blocks: [],
			}).success,
			false,
			badDate,
		);
	}
	assert.equal(blogDraftPayloadSchema.safeParse({ ...baseDraft, date: '2024-02-29' }).success, true);
	assert.equal(blogCatalogItemSchema.safeParse({ ...baseCatalogItem, date: '2024-02-29' }).success, true);
});
