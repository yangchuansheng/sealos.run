import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { buildBlogSitemapEntries, buildSitemapEntries, parseValidSitemapDate } from './sitemap.ts';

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

test('buildSitemapEntries includes legal routes, deduplicates /docs, strips default locale prefix, omits invalid/missing lastModified, and excludes /invite', () => {
	const entries = buildSitemapEntries({
		siteUrl: 'https://sealos.cn',
		docsPages: [{ url: '/docs' }, { url: '/zh/docs/guides/devbox' }, { url: '/invite/ABC123' }],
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
	assert.equal(
		urls.some((u) => u.includes('/zh/') || u.includes('/invite')),
		false,
	);

	const home = entries.find((e) => e.url === 'https://sealos.cn/');
	const doc = entries.find((e) => e.url === 'https://sealos.cn/docs/guides/devbox');
	const badBlog = entries.find((e) => e.url === 'https://sealos.cn/blog/bad-date-post');
	const validBlog = entries.find((e) => e.url === 'https://sealos.cn/blog/valid-post');
	const noDateApp = entries.find((e) => e.url === 'https://sealos.cn/products/app-store/no-date');
	assert.equal(home?.lastModified, undefined);
	assert.equal(doc?.lastModified, undefined);
	assert.equal(badBlog?.lastModified, undefined);
	assert.equal(noDateApp?.lastModified, undefined);
	assert.ok(validBlog?.lastModified instanceof Date);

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

test('showcase sitemap keeps fail-loud throw and omits synthetic lastModified', async () => {
	const showcaseSitemap = await fs.readFile(path.join(repoRoot, 'app/showcase/sitemap.ts'), 'utf8');
	assert.ok(showcaseSitemap.includes('throw new Error('));
	assert.equal(showcaseSitemap.includes('lastModified'), false);
});

test('blog sitemap builds valid entries, stays isolated in /blog/sitemap.xml, and is declared in robots.ts', async () => {
	const entries = buildBlogSitemapEntries({
		siteUrl: 'https://sealos.cn',
		blogPosts: [
			{ url: '/blog/post-a', date: '2026-12-04' },
			{ url: '/zh/blog/post-a', date: '2026-12-04' },
			{ url: '/blog/bad-date', date: '2026-02-31' },
			{ url: '/invite/NOPE', date: '2026-12-04' },
		],
	});
	assert.deepEqual(
		entries.map((e) => e.url),
		['https://sealos.cn/blog/post-a', 'https://sealos.cn/blog/bad-date'],
	);
	assert.ok(entries[0]?.lastModified instanceof Date);
	assert.equal(entries[1]?.lastModified, undefined);

	const mainSitemap = await fs.readFile(path.join(repoRoot, 'app/sitemap.ts'), 'utf8');
	assert.equal(mainSitemap.includes('getAllPosts'), false, 'main /sitemap.xml must not couple to dynamic blog S3');
	assert.equal(mainSitemap.includes('force-dynamic'), false, 'main /sitemap.xml should remain static');

	const blogSitemap = await fs.readFile(path.join(repoRoot, 'app/blog/sitemap.ts'), 'utf8');
	assert.ok(blogSitemap.includes("export const dynamic = 'force-dynamic'"));
	assert.ok(blogSitemap.includes('getAllPosts'));

	const robotsTs = await fs.readFile(path.join(repoRoot, 'app/robots.ts'), 'utf8');
	assert.ok(robotsTs.includes('/blog/sitemap.xml'));

	const proxyTs = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	assert.ok(proxyTs.includes('blog/sitemap[.]xml'), 'proxy.ts must exclude blog/sitemap.xml from i18n rewrite');
});

test('Baidu URL submission script collects sealos.cn URLs from both sitemaps, interleaves them fairly, and fails closed', async () => {
	const scriptHref = pathToFileURL(path.join(repoRoot, 'scripts/submit-baidu-urls.mjs')).href;
	const baiduModule = (await import(scriptHref)) as {
		SITEMAP_URLS?: string[];
		getAllSitemapUrls?: (sitemapUrls: string[], fetchImpl?: typeof fetch) => Promise<string[]>;
	};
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
});
