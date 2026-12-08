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
