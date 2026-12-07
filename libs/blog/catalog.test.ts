import assert from 'node:assert/strict';
import test from 'node:test';
import { BlogStorageUnavailableError, createBlogCatalogReader } from './catalog.ts';

const sampleCatalog = (gen: string, slugs: string[] = []) => ({
	version: 1,
	generatedAt: gen,
	posts: slugs.map((slug) => ({
		recordId: `rec_${slug}`,
		slug,
		title: slug,
		description: 'desc',
		date: '2026-12-04',
		author: 'Sealos 工程团队',
		category: 'AI 实战',
		categorySlug: 'ai-agent',
		tags: [],
		readingTime: 1,
		views: 0,
		featured: false,
		url: `/blog/${slug}`,
	})),
});

const samplePost = (slug: string) => ({
	version: 1,
	slug,
	recordId: `rec_${slug}`,
	docId: `doc_${slug}`,
	docRevisionId: 1,
	syncedAt: '2026-12-04T00:00:00Z',
	title: slug,
	description: 'desc',
	date: '2026-12-04',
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
});

test('caches catalog for 30s, refreshes via If-None-Match 304, updates on new ETag, and respects invalidate()', async () => {
	let nowMs = 10_000;
	let calls = 0;
	let serverEtag = '"v1"';
	let serverGen = '2026-12-04T00:00:00Z';
	const seenIfNoneMatch: Array<string | null> = [];

	const reader = createBlogCatalogReader({
		baseUrl: () => 'https://cdn.example.com/',
		now: () => nowMs,
		ttlMs: 30_000,
		fetch: async (_url, init) => {
			calls += 1;
			assert.notEqual(
				init?.cache,
				'no-store',
				'catalog reader must not pass cache: no-store so ISR blog routes do not throw DYNAMIC_SERVER_USAGE',
			);
			const inm = new Headers(init?.headers).get('if-none-match');
			seenIfNoneMatch.push(inm);
			if (inm === serverEtag) {
				return new Response(null, { status: 304, headers: { etag: serverEtag } });
			}
			return Response.json(sampleCatalog(serverGen, ['p1']), {
				status: 200,
				headers: { etag: serverEtag },
			});
		},
	});

	// First fetch -> 200
	const r1 = await reader.getCatalog();
	assert.equal(r1.catalog.generatedAt, '2026-12-04T00:00:00Z');
	assert.equal(r1.version, '"v1"');
	assert.equal(calls, 1);
	assert.equal(seenIfNoneMatch[0], null);

	// Within 30s -> served from memory cache
	nowMs += 15_000;
	const r2 = await reader.getCatalog();
	assert.equal(r2.version, '"v1"');
	assert.equal(calls, 1);

	// After 30s -> sends If-None-Match, gets 304, extends TTL without re-parsing
	nowMs += 20_000;
	const r3 = await reader.getCatalog();
	assert.equal(r3.catalog.generatedAt, '2026-12-04T00:00:00Z');
	assert.equal(calls, 2);
	assert.equal(seenIfNoneMatch[1], '"v1"');

	// Still within renewed 30s -> memory hit
	nowMs += 10_000;
	await reader.getCatalog();
	assert.equal(calls, 2);

	// Server updates ETag + content; after 30s -> 200 replaces cached catalog immediately
	serverEtag = '"v2"';
	serverGen = '2026-12-04T00:05:00Z';
	nowMs += 25_000;
	const r4 = await reader.getCatalog();
	assert.equal(r4.catalog.generatedAt, '2026-12-04T00:05:00Z');
	assert.equal(r4.version, '"v2"');
	assert.equal(calls, 3);
	assert.equal(seenIfNoneMatch[2], '"v1"');

	// invalidate() forces immediate re-fetch without If-None-Match
	reader.invalidate();
	await reader.getCatalog();
	assert.equal(calls, 4);
	assert.equal(seenIfNoneMatch[3], null);
});

test('returns null on 404 or invalid slug, throws BlogStorageUnavailableError on 500/404 catalog/missing baseUrl, and enforces LRU cap', async () => {
	const unconfigured = createBlogCatalogReader({ baseUrl: () => null });
	await assert.rejects(() => unconfigured.getCatalog(), BlogStorageUnavailableError);
	await assert.rejects(() => unconfigured.getPost('p1'), BlogStorageUnavailableError);

	const missingCatalogReader = createBlogCatalogReader({
		baseUrl: () => 'https://cdn.example.com',
		fetch: async () => new Response('not found', { status: 404 }),
	});
	await assert.rejects(() => missingCatalogReader.getCatalog(), BlogStorageUnavailableError);

	const postFetches: string[] = [];
	const reader = createBlogCatalogReader({
		baseUrl: () => 'https://cdn.example.com',
		maxPosts: 2,
		fetch: async (url) => {
			const s = String(url);
			postFetches.push(s);
			if (s.endsWith('/missing.json')) return new Response('not found', { status: 404 });
			if (s.endsWith('/boom.json')) return new Response('err', { status: 500 });
			const slug = s.split('/').pop()?.replace('.json', '') ?? '';
			return Response.json(samplePost(slug), { headers: { etag: `"${slug}-v1"` } });
		},
	});

	// Path traversal / invalid slug rejected before fetch
	assert.equal(await reader.getPost('../catalog'), null);
	assert.equal(postFetches.length, 0);

	assert.equal(await reader.getPost('missing'), null);
	await assert.rejects(() => reader.getPost('boom'), BlogStorageUnavailableError);

	postFetches.length = 0;
	await reader.getPost('p1');
	await reader.getPost('p2');
	// Access p1 again so p2 becomes least-recently-used
	await reader.getPost('p1');
	assert.equal(postFetches.length, 2);

	// Loading p3 evicts p2 (not p1)
	await reader.getPost('p3');
	assert.equal(postFetches.length, 3);
	await reader.getPost('p1'); // still cached
	assert.equal(postFetches.length, 3);
	await reader.getPost('p2'); // evicted -> must re-fetch
	assert.equal(postFetches.length, 4);

	// invalidate specific slug forces re-fetch for that slug only
	reader.invalidate('p2');
	await reader.getPost('p2');
	assert.equal(postFetches.length, 5);
});

test('deduplicates concurrent in-flight catalog fetches and handles post 304 refresh', async () => {
	let nowMs = 1_000;
	let catalogCalls = 0;
	let postCalls = 0;
	const reader = createBlogCatalogReader({
		baseUrl: () => 'https://cdn.example.com',
		now: () => nowMs,
		ttlMs: 30_000,
		fetch: async (url, init) => {
			const s = String(url);
			const inm = new Headers(init?.headers).get('if-none-match');
			if (s.endsWith('/catalog.json')) {
				catalogCalls += 1;
				return Response.json(sampleCatalog('2026-12-04T00:00:00Z', ['p1']), { headers: { etag: '"c1"' } });
			}
			postCalls += 1;
			if (inm === '"p1-etag"') {
				return new Response(null, { status: 304, headers: { etag: '"p1-etag"' } });
			}
			return Response.json(samplePost('p1'), { headers: { etag: '"p1-etag"' } });
		},
	});

	const [a, b, c] = await Promise.all([reader.getCatalog(), reader.getCatalog(), reader.getCatalog()]);
	assert.equal(catalogCalls, 1);
	assert.equal(a.version, '"c1"');
	assert.equal(b.version, '"c1"');
	assert.equal(c.version, '"c1"');

	const pFirst = await reader.getPost('p1');
	assert.equal(pFirst?.slug, 'p1');
	assert.equal(postCalls, 1);

	nowMs += 31_000;
	const pRefreshed = await reader.getPost('p1');
	assert.equal(pRefreshed?.slug, 'p1');
	assert.equal(postCalls, 2);

	nowMs += 10_000;
	await reader.getPost('p1');
	assert.equal(postCalls, 2);
});
