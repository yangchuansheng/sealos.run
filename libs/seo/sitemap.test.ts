import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { load } from 'js-yaml';
import {
	buildBlogSitemapEntries,
	buildSitemapEntries,
	buildXmlSitemapResponse,
	computeLatestLastModified,
	parseValidSitemapDate,
	removeVibegameSitemapEntry,
	renderSitemapIndexXml,
	renderSitemapUrlsetXml,
} from './sitemap.ts';
import { createSitemapProxyResponse } from './sitemap-proxy.ts';
import { generateStaticSitemapXml } from './static-sitemap-builder.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('parseValidSitemapDate accepts valid ISO/calendar dates and rejects overflow dates or zone-less datetimes', () => {
	assert.equal(parseValidSitemapDate('2026-12-02')?.toISOString().slice(0, 10), '2026-12-02');
	assert.equal(parseValidSitemapDate('2026-1-5')?.toISOString(), '2026-01-05T00:00:00.000Z');
	assert.equal(parseValidSitemapDate('0026-12-02')?.toISOString(), '0026-12-02T00:00:00.000Z');
	assert.equal(parseValidSitemapDate('2026-11-30T10:20:30Z')?.toISOString(), '2026-11-30T10:20:30.000Z');
	assert.equal(parseValidSitemapDate('2026-11-30T10:20:30+08:00')?.toISOString(), '2026-11-30T02:20:30.000Z');
	assert.equal(parseValidSitemapDate('2026-11-30T10:20:30'), undefined);
	assert.equal(parseValidSitemapDate('2026-11-30 10:20:30'), undefined);
	assert.equal(parseValidSitemapDate('2026-02-31'), undefined);
	assert.equal(parseValidSitemapDate('not-a-date'), undefined);
	assert.equal(parseValidSitemapDate(''), undefined);
});

test('buildSitemapEntries includes legal routes, deduplicates /docs, strips default locale prefix, wires docs lastModified, omits invalid/missing lastModified, and excludes /invite', () => {
	const docDate = new Date('2026-11-15T08:30:00.000Z');
	const entries = buildSitemapEntries({
		siteUrl: 'https://sealos.cn',
		docsPages: [
			{ url: '/docs', data: { lastModified: docDate } },
			{ url: '/zh/docs/guides/devbox', data: { lastModified: new Date('invalid') } },
			{ url: '/docs/billing', lastModified: '2026-10-01' },
			{ url: '/invite/ABC123' },
		],
		blogPosts: [
			{ url: '/blog/valid-post', date: '2026-05-01' },
			{ url: '/blog/bad-date-post', date: '2026-02-31' },
			{ url: '/zh/invite/XYZ789', date: '2026-05-01' },
		],
		appStoreTemplates: [
			{ slug: 'dify', updatedAt: '2026-11-01T00:00:00Z' },
			{ slug: 'no-date', updatedAt: undefined },
		],
	});
	const urls = entries.map((e) => e.url);
	assert.ok(urls.includes('https://sealos.cn/legal/privacy-policy'));
	assert.ok(urls.includes('https://sealos.cn/legal/terms-of-service'));
	assert.ok(urls.includes('https://sealos.cn/legal/cookie-policy'));
	assert.equal(urls.filter((u) => u === 'https://sealos.cn/docs').length, 1);
	assert.ok(urls.includes('https://sealos.cn/docs/guides/devbox'));
	assert.ok(urls.includes('https://sealos.cn/docs/billing'));
	assert.equal(
		urls.some((u) => u.includes('/zh/') || u.includes('/invite')),
		false,
	);

	const home = entries.find((e) => e.url === 'https://sealos.cn/');
	const legalPrivacy = entries.find((e) => e.url === 'https://sealos.cn/legal/privacy-policy');
	const docsRoot = entries.find((e) => e.url === 'https://sealos.cn/docs');
	const doc = entries.find((e) => e.url === 'https://sealos.cn/docs/guides/devbox');
	const billingDoc = entries.find((e) => e.url === 'https://sealos.cn/docs/billing');
	const badBlog = entries.find((e) => e.url === 'https://sealos.cn/blog/bad-date-post');
	const validBlog = entries.find((e) => e.url === 'https://sealos.cn/blog/valid-post');
	const noDateApp = entries.find((e) => e.url === 'https://sealos.cn/products/app-store/no-date');
	assert.ok(home?.lastModified instanceof Date, 'static homepage route must emit a stable lastModified Date');
	assert.equal(
		legalPrivacy?.lastModified instanceof Date ? legalPrivacy.lastModified.toISOString() : undefined,
		'2026-12-03T06:44:42.000Z',
	);
	assert.equal(
		docsRoot?.lastModified instanceof Date ? docsRoot.lastModified.toISOString() : undefined,
		docDate.toISOString(),
	);
	assert.equal(doc?.lastModified, undefined);
	assert.equal(
		billingDoc?.lastModified instanceof Date ? billingDoc.lastModified.toISOString().slice(0, 10) : undefined,
		'2026-10-01',
	);
	assert.equal(badBlog?.lastModified, undefined);
	assert.equal(noDateApp?.lastModified, undefined);
	assert.ok(validBlog?.lastModified instanceof Date);
	assert.equal(validBlog?.changeFrequency, 'weekly');
	assert.equal(validBlog?.priority, 0.8);

	const multiLocaleEntries = buildSitemapEntries({
		siteUrl: 'https://sealos.cn',
		defaultLocale: 'en',
		locales: ['en', 'zh'],
		docsPages: [{ url: '/en/docs/guides/devbox' }, { url: '/zh/docs/guides/devbox' }, { url: '/en/invite/TEST' }],
		blogPosts: [{ url: '/zh/blog/hello', date: '2026-05-01' }],
		appStoreTemplates: [{ slug: 'dify', url: '/zh/products/app-store/dify', updatedAt: '2026-11-01T00:00:00Z' }],
	});
	const multiUrls = multiLocaleEntries.map((e) => e.url);
	assert.ok(multiUrls.includes('https://sealos.cn/zh'));
	assert.ok(multiUrls.includes('https://sealos.cn/docs/guides/devbox'));
	assert.ok(multiUrls.includes('https://sealos.cn/zh/docs/guides/devbox'));
	assert.ok(multiUrls.includes('https://sealos.cn/zh/blog/hello'));
	assert.ok(multiUrls.includes('https://sealos.cn/zh/products/app-store/dify'));
	assert.equal(
		multiUrls.some((u) => u.includes('/invite')),
		false,
	);
});

test('runtime sitemap filtering removes disabled Vibe Game entries and preserves other URLs', async () => {
	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
	<url><loc>https://sealos.cn/</loc></url>
	<url><loc>https://sealos.cn/vibegame</loc><lastmod>2026-12-09T00:00:00Z</lastmod></url>
	<url><loc>https://sealos.cn/zh/vibegame</loc><lastmod>2026-12-09T00:00:00Z</lastmod></url>
	<url><loc>https://sealos.cn/downloads</loc></url>
</urlset>`;
	const filtered = removeVibegameSitemapEntry(xml);
	assert.equal(filtered.includes('/vibegame'), false);
	assert.ok(filtered.includes('<loc>https://sealos.cn/</loc>'));
	assert.ok(filtered.includes('<loc>https://sealos.cn/downloads</loc>'));

	const enabled = await createSitemapProxyResponse(new Request('https://sealos.cn/sitemap-pages.xml'), {
		getStaticSitemapXml: async () => xml,
		vibegameEnabled: true,
	});
	assert.ok(enabled);
	assert.equal(
		enabled.headers.get('cache-control'),
		'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
	);
	assert.ok((await enabled.text()).includes('<loc>https://sealos.cn/vibegame</loc>'));

	const disabled = await createSitemapProxyResponse(new Request('https://sealos.cn/sitemap-pages.xml'), {
		getStaticSitemapXml: async () => xml,
		vibegameEnabled: false,
	});
	assert.ok(disabled);
	assert.equal(disabled.status, 200);
	assert.equal(disabled.headers.get('cache-control'), 'no-store');
	assert.equal((await disabled.text()).includes('/vibegame'), false);
});

test('showcase detail pages are noindex and /showcase/sitemap.xml returns 410 Gone', async () => {
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'app/showcase/sitemap.ts')));
	const showcaseRoutePath = path.join(repoRoot, 'app/showcase/sitemap.xml/route.ts');
	const showcaseRoute = await fs.readFile(showcaseRoutePath, 'utf8');
	assert.ok(showcaseRoute.includes('status: 410'), 'retired /showcase/sitemap.xml must return HTTP 410 Gone');
	const routeMod = (await import(pathToFileURL(showcaseRoutePath).href)) as {
		GET: () => Response;
		HEAD: () => Response;
	};
	assert.equal(routeMod.GET().status, 410);
	assert.equal(routeMod.HEAD().status, 410);

	const robotsTs = await fs.readFile(path.join(repoRoot, 'app/robots.ts'), 'utf8');
	assert.equal(robotsTs.includes('/showcase/sitemap.xml'), false, 'robots.ts must not advertise showcase sitemap');

	const showcaseDetail = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/showcase/[id]/page.tsx'),
		'utf8',
	);
	assert.ok(
		showcaseDetail.includes('index: false') && showcaseDetail.includes('follow: true'),
		'showcase detail page must set robots noindex, follow',
	);

	// Non-GitHub appstore templates must declare explicit stable updatedAt frontmatter so main sitemap emits lastmod
	for (const slug of ['btpanel', 'fireboom', 'glitchtip', 'kodcloud', 'readeck']) {
		const content = await fs.readFile(path.join(repoRoot, `content/appstore/templates/${slug}.md`), 'utf8');
		const frontmatterSource = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(content)?.[1];
		const frontmatter = load(frontmatterSource ?? '') as { updatedAt?: unknown };
		assert.ok(typeof frontmatter.updatedAt === 'string', `${slug}.md must declare updatedAt frontmatter`);
		assert.ok(
			parseValidSitemapDate(frontmatter.updatedAt) instanceof Date,
			`${slug}.md updatedAt must be a valid sitemap date`,
		);
	}
});

test('sitemap index, static /sitemap-pages.xml, and proxy /blog/sitemap.xml serve clean XML with caching, ETag, Last-Modified, 304, HEAD, and fail-closed 503', async () => {
	const entries = buildBlogSitemapEntries({
		siteUrl: 'https://sealos.cn',
		blogPosts: [
			{ url: '/blog/post-a', date: '2026-12-04' },
			{ url: '/zh/blog/post-a', date: '2026-12-04' },
			{ url: '/blog/bad-date', date: '2026-02-31' },
			{ url: '/invite/NOPE', date: '2026-12-04' },
		],
		blogCategories: [
			{ url: '/blog/category/ai-agent', date: '2026-12-04' },
			{ url: '/zh/blog/category/ai-agent', date: '2026-12-04' },
		],
	});
	assert.deepEqual(
		entries.map((e) => e.url),
		[
			'https://sealos.cn/blog/post-a',
			'https://sealos.cn/blog/bad-date',
			'https://sealos.cn/blog/category/ai-agent',
		],
	);
	assert.ok(entries[0]?.lastModified instanceof Date);
	assert.equal(entries[0]?.changeFrequency, 'weekly');
	assert.equal(entries[0]?.priority, 0.8);
	assert.equal(entries[1]?.lastModified, undefined);
	assert.equal(entries[1]?.changeFrequency, 'weekly');
	assert.equal(entries[1]?.priority, 0.8);
	assert.ok(entries[2]?.lastModified instanceof Date);
	assert.equal(entries[2]?.changeFrequency, 'weekly');
	assert.equal(entries[2]?.priority, 0.7);

	// Old App Router sitemap routes must be removed so proxy.ts owns /sitemap.xml, /sitemap-pages.xml, and /blog/sitemap.xml without RSC Vary
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'app/sitemap.ts')));
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'app/blog/sitemap.ts')));
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'app/sitemap-pages.xml/route.ts')));

	const staticBuilderSource = await fs.readFile(path.join(repoRoot, 'libs/seo/static-sitemap-builder.ts'), 'utf8');
	assert.equal(
		staticBuilderSource.includes('getAllPosts'),
		false,
		'static /sitemap-pages.xml builder must not couple to dynamic blog S3',
	);
	assert.equal(
		staticBuilderSource.includes('github-metadata'),
		false,
		'static /sitemap-pages.xml builder must not bump app-store lastmod from upstream GitHub pushed_at',
	);
	assert.ok(
		staticBuilderSource.includes("readGitAuthorTimestamps(repoRoot, 'content/appstore/templates')"),
		'static /sitemap-pages.xml builder must derive template lastmod fallback from template file git history',
	);

	const { xml: generatedStaticXml, urlCount } = await generateStaticSitemapXml({ repoRoot });
	assert.ok(urlCount >= 490, `expected >= 490 static sitemap URLs, got ${urlCount}`);
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/docs</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/products/app-store/dify</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/codex</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/claude-code</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/cursor</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/antigravity</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/workbuddy</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/trae</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/qoder</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/codebuddy</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/zcode</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/kimi-code</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/opencode</loc>'));
	assert.ok(generatedStaticXml.includes('<loc>https://sealos.cn/skills/openclaw</loc>'));
	assert.equal(
		generatedStaticXml.includes('/sealos-skills'),
		false,
		'static sitemap-pages.xml must exclude legacy skills URLs',
	);
	assert.equal(generatedStaticXml.includes('/blog/'), false, 'static sitemap-pages.xml must exclude blog posts');

	const nextConfig = await fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8');
	assert.ok(
		nextConfig.includes('skipTrailingSlashRedirect: true'),
		'Next automatic trailing-slash redirects must yield to the skills legacy URL 301',
	);
	assert.ok(
		nextConfig.includes("source: '/:path+/'") && nextConfig.includes("destination: '/:path+'"),
		'other routes must retain their existing trailing-slash redirect behavior',
	);
	const skillsRedirects = [
		{ source: '/sealos-skills', destination: '/skills' },
		{ source: '/zh/sealos-skills', destination: '/skills' },
		{ source: '/en/sealos-skills', destination: '/skills' },
	] as const;
	const enCatchAllIndex = nextConfig.indexOf("source: '/en/:path*'");
	const trailingSlashIndex = nextConfig.indexOf("source: '/:path+/'");
	const firstLegacyRedirectIndex = nextConfig.indexOf("source: '/docs/overview/intro'");
	for (const { source, destination } of skillsRedirects) {
		const sourcePattern = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const destinationPattern = destination.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const rulePattern = new RegExp(
			`\\{[^}]*source:\\s*'${sourcePattern}',[^}]*destination:\\s*'${destinationPattern}',[^}]*statusCode:\\s*301,[^}]*\\}`,
			's',
		);
		const match = rulePattern.exec(nextConfig);
		assert.ok(match, `next.config.ts must declare single-hop 301 ${source} -> ${destination}`);
		assert.ok(enCatchAllIndex >= 0 && match.index < enCatchAllIndex, `${source} redirect must precede /en/:path*`);
		assert.ok(match.index < trailingSlashIndex, `${source} redirect must precede the restored 308 rule`);
	}
	assert.ok(
		trailingSlashIndex > 0 && trailingSlashIndex < firstLegacyRedirectIndex,
		'restored 308 rule must run after skills exceptions and before legacy redirects',
	);

	const robotsTs = await fs.readFile(path.join(repoRoot, 'app/robots.ts'), 'utf8');
	assert.ok(robotsTs.includes('/sitemap.xml'));
	assert.ok(robotsTs.includes('/blog/sitemap.xml'));

	const proxyTs = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	assert.ok(
		proxyTs.includes('createSitemapProxyResponse'),
		'proxy.ts must handle /sitemap.xml, /sitemap-pages.xml, and /blog/sitemap.xml',
	);
	assert.equal(proxyTs.includes('sitemap-pages[.]xml'), false, 'proxy.ts must intercept /sitemap-pages.xml');
	assert.equal(proxyTs.includes('|sitemap.xml|'), false, 'proxy.ts must intercept /sitemap.xml');
	assert.equal(proxyTs.includes('blog/sitemap[.]xml'), false, 'proxy.ts must intercept /blog/sitemap.xml');

	// Verify /sitemap-pages.xml proxy response (200, ETag, Last-Modified, 304, HEAD, 405, fail-closed 503, no RSC Vary)
	const pagesRes = await createSitemapProxyResponse(new Request('https://sealos.cn/sitemap-pages.xml'), {
		getStaticSitemapXml: async () => generatedStaticXml,
	});
	assert.ok(pagesRes);
	assert.equal(pagesRes.status, 200);
	assert.equal(pagesRes.headers.get('content-type'), 'application/xml; charset=utf-8');
	assert.equal(pagesRes.headers.get('vary'), null);
	assert.equal(
		pagesRes.headers.get('cache-control'),
		'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
	);
	const pagesEtag = pagesRes.headers.get('etag');
	const pagesLastMod = pagesRes.headers.get('last-modified');
	assert.ok(pagesEtag?.startsWith('W/"'));
	assert.ok(pagesLastMod?.endsWith('GMT'));
	const pages304 = await createSitemapProxyResponse(
		new Request('https://sealos.cn/sitemap-pages.xml', {
			headers: { 'if-none-match': pagesEtag ?? '' },
		}),
		{ getStaticSitemapXml: async () => generatedStaticXml },
	);
	assert.equal(pages304?.status, 304);
	const pagesPost405 = await createSitemapProxyResponse(
		new Request('https://sealos.cn/sitemap-pages.xml', { method: 'POST' }),
		{ getStaticSitemapXml: async () => generatedStaticXml },
	);
	assert.equal(pagesPost405?.status, 405);
	const pagesErr503 = await createSitemapProxyResponse(new Request('https://sealos.cn/sitemap-pages.xml'), {
		getStaticSitemapXml: async () => {
			throw new Error('missing static sitemap');
		},
	});
	assert.equal(pagesErr503?.status, 503);
	assert.equal(pagesErr503?.headers.get('cache-control'), 'no-store');

	// Verify /sitemap.xml index response (200, ETag, Cache-Control, 304, HEAD, no RSC Vary)
	const indexRes = await createSitemapProxyResponse(new Request('https://sealos.cn/sitemap.xml'));
	assert.ok(indexRes);
	assert.equal(indexRes.status, 200);
	assert.equal(indexRes.headers.get('content-type'), 'application/xml; charset=utf-8');
	assert.equal(indexRes.headers.get('vary'), null);
	assert.ok(indexRes.headers.get('cache-control')?.includes('max-age=300'));
	const indexEtag = indexRes.headers.get('etag');
	assert.ok(indexEtag && indexEtag.startsWith('W/"'));
	const indexBody = await indexRes.text();
	assert.ok(indexBody.includes('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
	assert.ok(indexBody.includes('<loc>https://sealos.cn/sitemap-pages.xml</loc>'));
	assert.ok(indexBody.includes('<loc>https://sealos.cn/blog/sitemap.xml</loc>'));

	const index304 = await createSitemapProxyResponse(
		new Request('https://sealos.cn/sitemap.xml', { headers: { 'if-none-match': indexEtag } }),
	);
	assert.equal(index304?.status, 304);
	assert.equal(await index304?.text(), '');

	const indexHead = await createSitemapProxyResponse(
		new Request('https://sealos.cn/sitemap.xml', { method: 'HEAD' }),
	);
	assert.equal(indexHead?.status, 200);
	assert.equal(await indexHead?.text(), '');
	assert.equal(Number(indexHead?.headers.get('content-length')), Buffer.byteLength(indexBody, 'utf8'));

	// Verify /blog/sitemap.xml proxy response (sorted, ETag, Last-Modified, 304, HEAD, 405, fail-closed 503)
	const mockCatalog = {
		version: 'v1',
		catalog: {
			version: 1 as const,
			generatedAt: '2026-12-09T06:30:00Z',
			posts: [
				{
					recordId: 'r1',
					slug: 'older-post',
					title: 'Older',
					description: 'Desc',
					date: '2026-12-01',
					author: 'Sealos',
					category: 'AI 实战',
					categorySlug: 'ai-agent',
					tags: [],
					readingTime: 3,
					views: 0,
					featured: false,
					url: '/blog/older-post',
				},
				{
					recordId: 'r2',
					slug: 'newer-post',
					title: 'Newer',
					description: 'Desc',
					date: '2026-12-09',
					author: 'Sealos',
					category: 'AI 实战',
					categorySlug: 'ai-agent',
					tags: [],
					readingTime: 4,
					views: 0,
					featured: true,
					url: '/blog/newer-post',
				},
			],
		},
	};
	const blogRes = await createSitemapProxyResponse(new Request('https://sealos.cn/blog/sitemap.xml'), {
		getBlogCatalog: async () => mockCatalog,
	});
	assert.ok(blogRes);
	assert.equal(blogRes.status, 200);
	assert.equal(blogRes.headers.get('content-type'), 'application/xml; charset=utf-8');
	assert.equal(blogRes.headers.get('vary'), null);
	assert.equal(blogRes.headers.get('cache-control'), 'public, max-age=300, s-maxage=300, stale-while-revalidate=600');
	const blogEtag = blogRes.headers.get('etag');
	const blogLastMod = blogRes.headers.get('last-modified');
	assert.ok(blogEtag && blogEtag.startsWith('W/"'));
	assert.equal(blogLastMod, new Date('2026-12-09T06:30:00Z').toUTCString());
	const blogXml = await blogRes.text();
	assert.ok(
		blogXml.indexOf('/blog/newer-post') < blogXml.indexOf('/blog/older-post'),
		'blog sitemap entries must be ordered newest-first',
	);
	assert.ok(blogXml.includes('<priority>0.8</priority>'));
	assert.ok(
		blogXml.includes('<loc>https://sealos.cn/blog/category/ai-agent</loc>'),
		'blog sitemap must include populated category hub URLs',
	);
	assert.ok(blogXml.includes('<priority>0.7</priority>'));
	assert.equal(blogXml.includes('/blog/category/security'), false, 'blog sitemap must exclude empty categories');

	const blogIms304 = await createSitemapProxyResponse(
		new Request('https://sealos.cn/blog/sitemap.xml', {
			headers: { 'if-modified-since': blogLastMod ?? '' },
		}),
		{ getBlogCatalog: async () => mockCatalog },
	);
	assert.equal(blogIms304?.status, 304);

	const blogPost405 = await createSitemapProxyResponse(
		new Request('https://sealos.cn/blog/sitemap.xml', { method: 'POST' }),
		{ getBlogCatalog: async () => mockCatalog },
	);
	assert.equal(blogPost405?.status, 405);
	assert.equal(blogPost405?.headers.get('allow'), 'GET, HEAD');

	const blogErr503 = await createSitemapProxyResponse(new Request('https://sealos.cn/blog/sitemap.xml'), {
		getBlogCatalog: async () => {
			throw new Error('S3 unavailable');
		},
	});
	assert.equal(blogErr503?.status, 503);
	assert.equal(blogErr503?.headers.get('cache-control'), 'no-store');

	assert.equal(await createSitemapProxyResponse(new Request('https://sealos.cn/blog')), null);

	// Direct unit check on XML renderers & latest lastmod
	const renderedUrlset = renderSitemapUrlsetXml(entries);
	assert.ok(renderedUrlset.includes('<loc>https://sealos.cn/blog/post-a</loc>'));
	const renderedIndex = renderSitemapIndexXml([{ loc: 'https://sealos.cn/a&b.xml' }]);
	assert.ok(renderedIndex.includes('<loc>https://sealos.cn/a&amp;b.xml</loc>'));
	assert.equal(
		computeLatestLastModified(['2026-12-01', '2026-12-09T02:00:00Z', 'bad'])?.toISOString(),
		'2026-12-09T02:00:00.000Z',
	);
	const strongMatch304 = buildXmlSitemapResponse({
		xml: '<urlset/>',
		method: 'GET',
		cacheControl: 'public, max-age=60',
		ifNoneMatch: '*',
	});
	assert.equal(strongMatch304.status, 304);
});

test('Baidu URL submission script collects sealos.cn URLs from both sitemaps, interleaves them fairly, and fails closed', async () => {
	const scriptHref = pathToFileURL(path.join(repoRoot, 'scripts/submit-baidu-urls.mjs')).href;
	const baiduSource = await fs.readFile(path.join(repoRoot, 'scripts/submit-baidu-urls.mjs'), 'utf8');
	assert.equal(
		/[?&]token=[A-Za-z0-9_-]{8,}/i.test(baiduSource),
		false,
		'Baidu push token must not be hardcoded in query strings',
	);
	assert.equal(
		/BAIDU_PUSH_TOKEN\s*=\s*['"][^'"]+['"]/.test(baiduSource),
		false,
		'Baidu push token must not be hardcoded as a constant',
	);
	assert.equal(
		/searchParams\.set\(\s*['"]token['"]\s*,\s*['"][^'"]+['"]\s*\)/.test(baiduSource),
		false,
		'Baidu push token must not be hardcoded as a string literal',
	);
	assert.ok(baiduSource.includes('env.BAIDU_PUSH_TOKEN'), 'Baidu push script must read BAIDU_PUSH_TOKEN from env');
	assert.equal(
		baiduSource.includes('https://data.zz.baidu.com/urls'),
		false,
		'Baidu push endpoint must not use HTTPS',
	);

	const baiduModule = (await import(scriptHref)) as {
		BAIDU_PUSH_ENDPOINT?: string;
		SITEMAP_URLS?: string[];
		getAllSitemapUrls?: (sitemapUrls: string[], fetchImpl?: typeof fetch) => Promise<string[]>;
		getBaiduPushToken?: (env?: Record<string, string | undefined>) => string;
		redactBaiduSecrets?: (text: string, token?: string) => string;
	};
	assert.equal(
		baiduModule.BAIDU_PUSH_ENDPOINT,
		'http://data.zz.baidu.com/urls',
		'Baidu push runtime endpoint must use HTTP because data.zz.baidu.com fails TLS hostname verification',
	);
	assert.ok(typeof baiduModule.redactBaiduSecrets === 'function', 'redactBaiduSecrets must be exported');
	assert.equal(
		baiduModule.redactBaiduSecrets?.(
			'proxy error for http://data.zz.baidu.com/urls?site=sealos.cn&token=tok+123 and tok%2B123',
			'tok+123',
		),
		'proxy error for http://data.zz.baidu.com/urls?site=sealos.cn&token=[REDACTED] and [REDACTED]',
	);
	assert.ok(typeof baiduModule.getBaiduPushToken === 'function', 'getBaiduPushToken must be exported');
	assert.throws(() => baiduModule.getBaiduPushToken?.({}), /BAIDU_PUSH_TOKEN/);
	assert.equal(baiduModule.getBaiduPushToken?.({ BAIDU_PUSH_TOKEN: ' tok-xyz ' }), 'tok-xyz');
	const sitemapUrls = baiduModule.SITEMAP_URLS;
	const getAllSitemapUrls = baiduModule.getAllSitemapUrls;
	assert.deepEqual(sitemapUrls, ['https://sealos.cn/sitemap.xml', 'https://sealos.cn/blog/sitemap.xml']);
	assert.ok(sitemapUrls && typeof getAllSitemapUrls === 'function');

	const fetched: string[] = [];
	const urls = await getAllSitemapUrls(sitemapUrls, async (input) => {
		const url = String(input);
		fetched.push(url);
		if (url.endsWith('/blog/sitemap.xml')) {
			return new Response(
				'<urlset><url><loc>https://sealos.cn/blog/post-a</loc></url><url><loc>https://sealos.cn/blog/post-b</loc></url><url><loc>https://sealos.cn/</loc></url></urlset>',
				{ status: 200 },
			);
		}
		return new Response(
			'<urlset><url><loc>https://sealos.cn/</loc></url><url><loc>https://sealos.cn/docs</loc></url></urlset>',
			{ status: 200 },
		);
	});
	assert.deepEqual(fetched, ['https://sealos.cn/sitemap.xml', 'https://sealos.cn/blog/sitemap.xml']);
	// Round-robin merge: a small BAIDU_SUBMIT_LIMIT quota reaches blog URLs instead of them being
	// appended after all 492 main-sitemap URLs and deterministically sliced away.
	assert.deepEqual(urls, [
		'https://sealos.cn/',
		'https://sealos.cn/blog/post-a',
		'https://sealos.cn/docs',
		'https://sealos.cn/blog/post-b',
	]);

	await assert.rejects(
		() =>
			getAllSitemapUrls(sitemapUrls, async (input) =>
				String(input).endsWith('/blog/sitemap.xml')
					? new Response('boom', { status: 500 })
					: new Response('<urlset><url><loc>https://sealos.cn/</loc></url></urlset>', { status: 200 }),
			),
		/failed to fetch sitemap.*\/blog\/sitemap\.xml/,
	);

	// Recursive <sitemapindex> expansion with per-run deduplicated fetch and cycle guard
	const indexFetched: string[] = [];
	const expandedUrls = await getAllSitemapUrls(sitemapUrls, async (input) => {
		const url = String(input);
		const { pathname } = new URL(url);
		indexFetched.push(url);
		if (pathname === '/sitemap.xml') {
			return new Response(
				'<sitemapindex><sitemap><loc>https://sealos.cn/sitemap-pages.xml</loc></sitemap><sitemap><loc>https://sealos.cn/blog/sitemap.xml</loc></sitemap></sitemapindex>',
				{ status: 200 },
			);
		}
		if (pathname === '/sitemap-pages.xml') {
			return new Response(
				'<urlset><url><loc>https://sealos.cn/</loc></url><url><loc>https://sealos.cn/docs</loc></url></urlset>',
				{ status: 200 },
			);
		}
		return new Response(
			'<urlset><url><loc>https://sealos.cn/blog/post-a</loc></url><url><loc>https://sealos.cn/blog/post-b</loc></url></urlset>',
			{ status: 200 },
		);
	});
	assert.deepEqual(indexFetched, [
		'https://sealos.cn/sitemap.xml',
		'https://sealos.cn/sitemap-pages.xml',
		'https://sealos.cn/blog/sitemap.xml',
	]);
	assert.deepEqual(expandedUrls, [
		'https://sealos.cn/',
		'https://sealos.cn/blog/post-a',
		'https://sealos.cn/docs',
		'https://sealos.cn/blog/post-b',
	]);

	await assert.rejects(
		() =>
			getAllSitemapUrls(
				['https://sealos.cn/sitemap.xml'],
				async () =>
					new Response(
						'<sitemapindex><sitemap><loc>https://sealos.cn/sitemap.xml</loc></sitemap></sitemapindex>',
						{ status: 200 },
					),
			),
		/cyclic sitemap index/,
	);
});
