import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { buildSitemapEntries, parseValidSitemapDate } from './sitemap.ts';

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
