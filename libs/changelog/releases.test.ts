import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { registerTsxTestHooks } from '../../scripts/register-tsx-hooks.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('changelog snapshot and merge helpers preserve descending semver, live OSS precedence, and zero Desktop wording', async (t) => {
	const hooks = registerTsxTestHooks();
	t.after(() => hooks.deregister());

	const [
		{ CHANGELOG_RELEASES_SNAPSHOT },
		{ compareSemverDesc, getIntermediatePatchVersions, mergeChangelogReleases },
	] = await Promise.all([import('./releases-snapshot.ts'), import('./releases.ts')]);

	assert.ok(CHANGELOG_RELEASES_SNAPSHOT.length >= 15, 'Snapshot must preserve all formal releases');
	assert.equal(CHANGELOG_RELEASES_SNAPSHOT[0]?.version, '0.10.12');

	for (const entry of CHANGELOG_RELEASES_SNAPSHOT) {
		assert.equal(
			/Sealos Desktop|Desktop 新用户|桌面端|桌面版/i.test(entry.markdown),
			false,
			`Snapshot ${entry.tag} must not emphasize Desktop/桌面端 wording`,
		);
	}

	// Semver descending comparison handles multi-digit minor/patch cleanly
	assert.ok(compareSemverDesc('0.10.12', '0.10.9') < 0);
	assert.ok(compareSemverDesc('0.10.0', '0.9.19') < 0);
	assert.ok(compareSemverDesc('0.10.12', '0.10.12-alpha.1') < 0);

	// Intermediate patch probe calculates missing patches when OSS is ahead of snapshot
	assert.deepEqual(getIntermediatePatchVersions('0.10.15', '0.10.12'), ['0.10.14', '0.10.13']);
	assert.deepEqual(getIntermediatePatchVersions('0.10.13', '0.10.12'), []);
	assert.deepEqual(getIntermediatePatchVersions('0.11.0', '0.10.12'), []);

	// Live OSS release newer than snapshot is prepended as latest without losing archive
	const merged = mergeChangelogReleases({
		snapshots: CHANGELOG_RELEASES_SNAPSHOT,
		intermediateLiveEntries: [
			{
				version: '0.10.13',
				tag: 'v0.10.13',
				publishedAt: '2026-12-12',
				sections: [{ heading: '新增', items: ['中间补丁版本内容'] }],
			},
		],
		liveLatest: {
			downloads: {},
			assets: {},
			version: '0.10.14',
			releaseDate: '2026-12-15T10:00:00+08:00',
			releaseNotes: {
				title: 'Sealos 0.10.14',
				sections: [{ heading: '更新', items: ['最新线上版本内容'] }],
			},
		},
	});

	assert.equal(merged[0]?.version, '0.10.14');
	assert.equal(merged[0]?.isLatest, true);
	assert.equal(merged[0]?.publishedAt, '2026-12-15');
	assert.equal(merged[1]?.version, '0.10.13');
	assert.equal(merged[1]?.isLatest, false);
	assert.equal(merged[2]?.version, '0.10.12');
	assert.equal(merged.length, CHANGELOG_RELEASES_SNAPSHOT.length + 2);

	// Live OSS matching snapshot top version updates content in place without duplicating
	const deduped = mergeChangelogReleases({
		snapshots: CHANGELOG_RELEASES_SNAPSHOT,
		liveLatest: {
			downloads: {},
			assets: {},
			version: '0.10.12',
			releaseDate: '2026-12-10T00:15:07+08:00',
			releaseNotes: {
				title: 'Sealos 0.10.12',
				sections: [{ heading: '修复', items: ['OSS 实时热更新条目'] }],
			},
		},
	});
	assert.equal(deduped.length, CHANGELOG_RELEASES_SNAPSHOT.length);
	assert.equal(deduped[0]?.sections[0]?.items[0], 'OSS 实时热更新条目');
});

test('self-hosted /changelog SEO page satisfies ISR, JSON-LD, sitemap, llms.txt, Footer, and zero outbound GitHub redirect gates', async (t) => {
	const hooks = registerTsxTestHooks();
	t.after(() => hooks.deregister());

	const [
		{ buildChangelogJsonLd, CHANGELOG_CANONICAL_URL, CHANGELOG_META },
		{ buildSitemapEntries, renderSitemapUrlsetXml },
		{ buildLlmsTxt },
	] = await Promise.all([import('../seo/changelog.ts'), import('../seo/sitemap.ts'), import('../seo/llms.ts')]);

	const [changelogPageSource, downloadsPageSource, configSource] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/changelog/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/config.tsx'), 'utf8'),
	]);

	assert.ok(changelogPageSource.includes('export const revalidate = 300;'), '/changelog must stay ISR-cacheable');
	assert.equal(
		changelogPageSource.includes('searchParams'),
		false,
		'/changelog must not read searchParams on server',
	);
	assert.equal(
		/github\.com\/sealox\/sealox-releases/i.test(`${changelogPageSource}\n${downloadsPageSource}`),
		false,
		'Neither /changelog nor /downloads may redirect release history out to github.com/sealox/sealox-releases',
	);
	assert.ok(
		downloadsPageSource.includes("href='/changelog'"),
		'/downloads 1-version changelog section must link internally to /changelog',
	);
	assert.ok(configSource.includes("url: '/changelog'"), 'Footer resources must link to /changelog');

	assert.equal(
		/Sealos Desktop|桌面端|桌面版/i.test(
			`${CHANGELOG_META.title}\n${CHANGELOG_META.description}\n${CHANGELOG_META.lead}`,
		),
		false,
		'/changelog SEO metadata must not emphasize Desktop/桌面端',
	);

	const jsonLd = buildChangelogJsonLd({
		releases: [
			{ version: '0.10.12', tag: 'v0.10.12', publishedAt: '2026-12-10' },
			{ version: '0.10.11', tag: 'v0.10.11', publishedAt: '2026-12-09' },
		],
	});
	const collectionNode = jsonLd['@graph'].find((n) => n['@type'] === 'CollectionPage');
	const itemListNode = jsonLd['@graph'].find((n) => n['@type'] === 'ItemList');
	assert.equal(collectionNode?.['url'], CHANGELOG_CANONICAL_URL);
	assert.equal(itemListNode?.['numberOfItems'], 2);

	const sitemapXml = renderSitemapUrlsetXml(
		buildSitemapEntries({
			siteUrl: 'https://sealos.cn',
			docsPages: [],
			blogPosts: [],
			appStoreTemplates: [],
		}),
	);
	assert.ok(sitemapXml.includes('<loc>https://sealos.cn/changelog</loc>'), 'Sitemap must include /changelog');

	const llms = buildLlmsTxt();
	assert.ok(llms.includes('https://sealos.cn/changelog'), 'llms.txt must reference /changelog');
	assert.ok(llms.includes('https://sealos.cn/downloads'), 'llms.txt must reference /downloads');
});

test('/changelog path pagination helpers, ISR route, canonical URLs, and 1-hop /page/1 redirects', async (t) => {
	const hooks = registerTsxTestHooks();
	t.after(() => hooks.deregister());

	const [
		{
			buildChangelogPageHref,
			buildChangelogPaginationTokens,
			CHANGELOG_PAGE_SIZE,
			getChangelogTotalPages,
			parseChangelogPageParam,
			sliceChangelogReleasesForPage,
		},
		{ buildChangelogCanonicalUrl, buildChangelogJsonLd, buildChangelogPageTitle },
	] = await Promise.all([import('./pagination.ts'), import('../seo/changelog.ts')]);

	assert.equal(CHANGELOG_PAGE_SIZE, 5);
	assert.equal(getChangelogTotalPages(15), 3);
	assert.equal(getChangelogTotalPages(16), 4);
	assert.equal(getChangelogTotalPages(0), 1);

	assert.equal(parseChangelogPageParam('2'), 2);
	assert.equal(parseChangelogPageParam('02'), null);
	assert.equal(parseChangelogPageParam('0'), null);
	assert.equal(parseChangelogPageParam('-1'), null);
	assert.equal(parseChangelogPageParam('1.5'), null);
	assert.equal(parseChangelogPageParam('abc'), null);

	assert.equal(buildChangelogPageHref(1), '/changelog');
	assert.equal(buildChangelogPageHref(2), '/changelog/page/2');
	assert.deepEqual(buildChangelogPaginationTokens(1, 3), [1, 2, 3]);
	assert.deepEqual(buildChangelogPaginationTokens(5, 10), [1, 'ellipsis-start', 4, 5, 6, 'ellipsis-end', 10]);

	const items = Array.from({ length: 15 }, (_, idx) => `v${15 - idx}`);
	assert.deepEqual(sliceChangelogReleasesForPage(items, 1), ['v15', 'v14', 'v13', 'v12', 'v11']);
	assert.deepEqual(sliceChangelogReleasesForPage(items, 2), ['v10', 'v9', 'v8', 'v7', 'v6']);
	assert.deepEqual(sliceChangelogReleasesForPage(items, 3), ['v5', 'v4', 'v3', 'v2', 'v1']);

	assert.equal(buildChangelogCanonicalUrl(2), 'https://sealos.cn/changelog/page/2');
	assert.ok(buildChangelogPageTitle(2).includes('第 2 页'));

	const page2JsonLd = buildChangelogJsonLd({
		releases: [{ version: '0.10.7', tag: 'v0.10.7', publishedAt: '2026-11-27' }],
		latestRelease: { version: '0.10.12', tag: 'v0.10.12', publishedAt: '2026-12-10' },
		page: 2,
	});
	const page2Collection = page2JsonLd['@graph'].find((n) => n['@type'] === 'CollectionPage');
	const page2Breadcrumbs = page2JsonLd['@graph'].find((n) => n['@type'] === 'BreadcrumbList') as
		| { itemListElement?: Array<{ name?: string; item?: string }> }
		| undefined;
	assert.equal(page2Collection?.['url'], 'https://sealos.cn/changelog/page/2');
	assert.equal(page2Breadcrumbs?.itemListElement?.[3]?.name, '第 2 页');
	assert.equal(page2Breadcrumbs?.itemListElement?.[3]?.item, 'https://sealos.cn/changelog/page/2');

	const [paginatedPageSource, nextConfigSource] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/changelog/page/[page]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8'),
	]);
	assert.ok(paginatedPageSource.includes('export const revalidate = 300;'));
	assert.ok(paginatedPageSource.includes('export function generateStaticParams()'));
	assert.equal(paginatedPageSource.includes('searchParams'), false);
	for (const source of ['/changelog/page/1', '/zh/changelog/page/1', '/en/changelog/page/1']) {
		assert.ok(
			nextConfigSource.includes(`source: '${source}'`),
			`next.config.ts must 301 redirect ${source} -> /changelog`,
		);
	}
});
