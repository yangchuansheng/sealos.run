import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { create, insert, search } from '@orama/orama';
import { createVersionedBlogSearchIndex } from '../../../../libs/blog/search-index.ts';
import { createCaseInsensitiveMandarinTokenizer } from '../../../../libs/search/mandarin-tokenizer.ts';

test('rebuilds Mandarin Orama index when catalog version changes, deduplicates 20 concurrent rebuilds, and filters by category slug or canonical name', async () => {
	let version = 'v1';
	let posts = [
		{
			slug: 'first',
			title: 'Kubernetes 集群指南',
			description: 'K8s 教程与运维实践',
			url: '/blog/first',
			category: 'Kubernetes 教程',
			categorySlug: 'kubernetes',
			tags: ['K8s', '集群'],
		},
		{
			slug: 'ai-post',
			title: 'DeepSeek 实战',
			description: 'AI 托管指南',
			url: '/blog/ai-post',
			category: 'AI 实战',
			categorySlug: 'ai-agent',
			tags: ['AI'],
		},
	];
	let buildCount = 0;
	const index = createVersionedBlogSearchIndex({
		loadCatalog: async () => ({ version, posts }),
		onBuild: () => {
			buildCount += 1;
		},
	});

	// 20 concurrent searches on cold/new version -> exactly ONE Orama build
	const concurrentResults = await Promise.all(
		Array.from({ length: 20 }, (_, i) =>
			index.search({
				query: i % 2 === 0 ? 'Kubernetes' : '集群',
				locale: 'zh',
			}),
		),
	);
	assert.equal(buildCount, 1);
	for (const res of concurrentResults) {
		assert.equal(res.length, 1);
		assert.equal(res[0]?.url, '/blog/first');
	}

	// Category filter works with both slug ('ai-agent') and canonical name ('AI 实战')
	const bySlug = await index.search({ query: '指南', locale: 'zh', category: 'ai-agent' });
	assert.deepEqual(
		bySlug.map((r) => r.url),
		['/blog/ai-post'],
	);
	const byName = await index.search({ query: '指南', locale: 'zh', category: 'Kubernetes 教程' });
	assert.deepEqual(
		byName.map((r) => r.url),
		['/blog/first'],
	);
	assert.equal(buildCount, 1);

	// Catalog version changes -> rebuilds automatically
	version = 'v2';
	posts = [
		...posts,
		{
			slug: 'second',
			title: '飞书博客同步实践',
			description: '自动发布与多副本协同',
			url: '/blog/second',
			category: 'DevOps 实践',
			categorySlug: 'devops',
			tags: ['飞书'],
		},
	];
	const [after1, after2] = await Promise.all([
		index.search({ query: '飞书博客', locale: 'zh' }),
		index.search({ query: '自动发布', locale: 'zh' }),
	]);
	assert.equal(buildCount, 2);
	assert.equal(after1[0]?.url, '/blog/second');
	assert.equal(after2[0]?.url, '/blog/second');

	// Case-insensitive ASCII matching across title, description, and tags
	const [lowerK8s, lowerKubernetes, lowerDeepSeek, mixedCase] = await Promise.all([
		index.search({ query: 'k8s', locale: 'zh' }),
		index.search({ query: 'kubernetes', locale: 'zh' }),
		index.search({ query: 'deepseek', locale: 'zh' }),
		index.search({ query: 'DeEpSeEk', locale: 'zh' }),
	]);
	assert.equal(lowerK8s[0]?.url, '/blog/first');
	assert.equal(lowerKubernetes[0]?.url, '/blog/first');
	assert.equal(lowerDeepSeek[0]?.url, '/blog/ai-post');
	assert.equal(mixedCase[0]?.url, '/blog/ai-post');
});

test('docs search route and Mandarin tokenizer match ASCII keywords case-insensitively', async () => {
	const db = await create({
		schema: { title: 'string', content: 'string' },
		components: { tokenizer: createCaseInsensitiveMandarinTokenizer() },
	});
	await insert(db, { title: 'DevBox 快速入门', content: '使用 Docker 和 MySQL 部署服务' });

	for (const term of ['devbox', 'DevBox', 'DEVBOX', 'docker', 'mysql', '快速入门']) {
		const res = await search(db, { term, threshold: 0 });
		assert.equal(res.hits.length, 1, `expected case-insensitive Mandarin tokenizer to match "${term}"`);
	}

	const docsRoutePath = path.resolve(import.meta.dirname, '../route.ts');
	const docsRouteSource = await fs.readFile(docsRoutePath, 'utf8');
	assert.ok(
		docsRouteSource.includes('createCaseInsensitiveMandarinTokenizer'),
		'app/api/search/route.ts must use createCaseInsensitiveMandarinTokenizer',
	);
});

test('case-insensitive Mandarin tokenizer preserves duplicates when allowDuplicates is true and handles mixed-case stopWords', async () => {
	const dupTokenizer = createCaseInsensitiveMandarinTokenizer({ language: 'mandarin', allowDuplicates: true });
	assert.deepEqual(dupTokenizer.tokenize('Foo foo BAR', 'mandarin', 'title'), ['foo', 'foo', 'bar']);

	const dedupTokenizer = createCaseInsensitiveMandarinTokenizer({ language: 'mandarin', allowDuplicates: false });
	assert.deepEqual(dedupTokenizer.tokenize('Foo foo BAR', 'mandarin', 'title'), ['foo', 'bar']);

	const stopTokenizer = createCaseInsensitiveMandarinTokenizer({
		language: 'mandarin',
		stopWords: ['Foo', 'Bar'],
	});
	assert.equal(stopTokenizer.normalizeToken('title', 'Foo', false), '');
	assert.equal(stopTokenizer.normalizeToken('title', 'foo', false), '');
	assert.equal(stopTokenizer.normalizeToken('title', 'BAR', false), '');
	assert.equal(stopTokenizer.normalizeToken('title', 'Sealos', false), 'sealos');
});

test('blog search route projects hits onto display-ready PublicBlogPost objects and drops unmatched hits fail-visibly', async () => {
	const { projectBlogSearchResults, toPublicBlogPost } = await import('../../../../libs/blog/search-projection.ts');

	const firstCatalogPost = {
		recordId: 'rec-1',
		slug: 'first',
		title: 'Kubernetes 集群指南',
		description: 'K8s 教程与运维实践',
		date: '2026-12-01',
		author: 'Sealos 团队',
		category: 'Kubernetes 教程',
		categorySlug: 'kubernetes',
		tags: ['K8s', '集群'],
		readingTime: 8,
		views: 42,
		featured: true,
		url: '/blog/first',
	};
	const aiCatalogPost = {
		recordId: 'rec-2',
		slug: 'ai-post',
		title: 'DeepSeek 实战',
		description: 'AI 托管指南',
		date: '2026-12-02',
		author: 'Sealos 团队',
		category: 'AI 实战',
		categorySlug: 'ai-agent',
		tags: ['AI'],
		readingTime: 5,
		views: 7,
		thumbnail: 'https://cdn.example.com/blog/ai-cover.jpg',
		featured: false,
		url: '/blog/ai-post',
	};
	const catalogPosts = [firstCatalogPost, aiCatalogPost];

	const toPublic = toPublicBlogPost(firstCatalogPost);
	assert.equal(toPublic.url, '/blog/first');
	assert.equal(toPublic.slug, 'first');
	assert.equal('views' in toPublic, false, 'PublicBlogPost projection must omit views');
	assert.equal('faqs' in toPublic, false, 'PublicBlogPost projection must omit faqs');
	assert.equal('recordId' in toPublic, false, 'PublicBlogPost projection must omit recordId');

	const aiPost = toPublicBlogPost(aiCatalogPost);
	assert.equal(aiPost.thumbnail, 'https://cdn.example.com/blog/ai-cover.jpg');

	const aiHit = {
		id: '/blog/ai-post',
		url: '/blog/ai-post',
		title: 'DeepSeek 实战',
		description: 'AI 托管指南',
		locale: 'zh',
		category: 'AI 实战',
		categorySlug: 'ai-agent',
		score: 0.9,
	};
	const goneHit = {
		id: '/blog/gone',
		url: '/blog/gone',
		title: '已下线文章',
		description: '目录已刷新',
		locale: 'zh',
		category: 'DevOps 实践',
		categorySlug: 'devops',
		score: 0.5,
	};
	const firstHit = {
		id: '/blog/first',
		url: '/blog/first',
		title: 'Kubernetes 集群指南',
		description: 'K8s 教程与运维实践',
		locale: 'zh',
		category: 'Kubernetes 教程',
		categorySlug: 'kubernetes',
		score: 0.7,
	};
	const hits = [aiHit, goneHit, firstHit];

	const originalConsoleError = console.error;
	const errorCalls: unknown[][] = [];
	console.error = (...args: unknown[]) => {
		errorCalls.push(args);
	};
	try {
		const projected = projectBlogSearchResults(hits, catalogPosts);
		assert.deepEqual(
			projected.map((post) => post.url),
			['/blog/ai-post', '/blog/first'],
			'Projection must keep hit order and drop hits missing from the catalog',
		);
		assert.equal(errorCalls.length, 1, 'Dropped hits must be logged fail-visibly via console.error');
		assert.ok(
			errorCalls[0]?.some((part) => String(part).includes('/blog/gone')),
			'Dropped hit log must name the missing URL',
		);
	} finally {
		console.error = originalConsoleError;
	}

	// Full-hit projection keeps the display fields the /blog list cards render.
	const [firstProjected] = projectBlogSearchResults([firstHit], catalogPosts);
	assert.equal(firstProjected?.title, 'Kubernetes 集群指南');
	assert.equal(firstProjected?.description, 'K8s 教程与运维实践');
	assert.equal(firstProjected?.date, '2026-12-01');
	assert.equal(firstProjected?.author, 'Sealos 团队');
	assert.equal(firstProjected?.category, 'Kubernetes 教程');
	assert.equal(firstProjected?.categorySlug, 'kubernetes');
	assert.deepEqual(firstProjected?.tags, ['K8s', '集群']);
	assert.equal(firstProjected?.readingTime, 8);
	assert.equal(firstProjected?.featured, true);

	// Route wiring: the live GET handler must project hits through the same mapper.
	const routeSource = await fs.readFile(path.resolve(import.meta.dirname, './route.ts'), 'utf8');
	assert.ok(
		routeSource.includes('projectBlogSearchResults(result, catalog.posts)'),
		'blog search route must project hits through projectBlogSearchResults with the live catalog',
	);
});
