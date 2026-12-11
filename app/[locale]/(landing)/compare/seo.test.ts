import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { COMPARE_DOWNLOAD_HREF, COMPARE_HUB_META, COMPARE_HUB_PATH } from '../../../../libs/compare/constants.ts';
import {
	calculateCompareSealosMonthlyCost,
	calculateRailwaySustainedMonthlyUsd,
} from '../../../../libs/compare/pricing.ts';
import {
	COMPARE_PAGES,
	getComparePageBySlug,
	getComparePagePath,
	getComparePagesByGroup,
	getRelatedComparePages,
} from '../../../../libs/compare/registry.ts';
import {
	buildCompareCanonicalUrl,
	buildCompareDetailJsonLd,
	buildCompareDetailMetadata,
	buildCompareHubJsonLd,
	buildCompareHubMetadata,
	COMPARE_HUB_CANONICAL_URL,
} from '../../../../libs/seo/compare.ts';
import { SITE_URL } from '../../../../libs/seo/site.ts';
import { buildSitemapEntries, renderSitemapUrlsetXml } from '../../../../libs/seo/sitemap.ts';
import { registerTsxTestHooks } from '../../../../scripts/register-tsx-hooks.ts';

const repoRoot = path.resolve(import.meta.dirname, '../../../..');

test('compare registry exposes 3 MVP detail pages across 2 differentiated groups with valid cross-links', () => {
	assert.deepEqual(
		COMPARE_PAGES.map((entry) => entry.slug),
		['zeabur', 'vercel', 'vercel-vs-railway'],
	);

	assert.deepEqual(
		getComparePagesByGroup('sealos-vs').map((entry) => entry.slug),
		['zeabur', 'vercel'],
	);
	assert.deepEqual(
		getComparePagesByGroup('roundup-and-versus').map((entry) => entry.slug),
		['vercel-vs-railway'],
	);

	for (const entry of COMPARE_PAGES) {
		assert.equal(getComparePageBySlug(entry.slug), entry);
		const related = getRelatedComparePages(entry.slug);
		assert.ok(related.length >= 2, `${entry.slug} should cross-link at least 2 sibling comparisons`);
		assert.equal(
			related.some((item) => item.slug === entry.slug),
			false,
			`${entry.slug} must not cross-link itself`,
		);
	}
});

test('compare metadata and JSON-LD obey self-referencing canonical, hreflang, and schema contracts', () => {
	const hubMetaZh = buildCompareHubMetadata(true);
	assert.equal(hubMetaZh.alternates?.canonical, COMPARE_HUB_PATH);
	assert.deepEqual(hubMetaZh.alternates?.languages, {
		'zh-CN': COMPARE_HUB_PATH,
		zh: COMPARE_HUB_PATH,
	});
	assert.equal(hubMetaZh.openGraph?.url, COMPARE_HUB_CANONICAL_URL);
	assert.equal(
		typeof hubMetaZh.robots === 'object' && hubMetaZh.robots !== null && 'index' in hubMetaZh.robots
			? hubMetaZh.robots.index
			: undefined,
		true,
	);

	const hubMetaEn = buildCompareHubMetadata(false);
	assert.equal(
		typeof hubMetaEn.robots === 'object' && hubMetaEn.robots !== null && 'index' in hubMetaEn.robots
			? hubMetaEn.robots.index
			: undefined,
		false,
	);

	const hubJsonLd = buildCompareHubJsonLd(COMPARE_PAGES);
	const hubTypes = hubJsonLd['@graph'].map((node) => node['@type']);
	assert.deepEqual(hubTypes, ['CollectionPage', 'ItemList', 'BreadcrumbList']);
	const itemList = hubJsonLd['@graph'].find((node) => node['@type'] === 'ItemList');
	assert.equal(itemList && 'numberOfItems' in itemList ? itemList.numberOfItems : 0, COMPARE_PAGES.length);

	for (const entry of COMPARE_PAGES) {
		const expectedPath = getComparePagePath(entry.slug);
		const expectedCanonical = buildCompareCanonicalUrl(entry.slug);
		const metaZh = buildCompareDetailMetadata(entry, true);
		assert.equal(metaZh.alternates?.canonical, expectedPath);
		assert.equal(expectedPath.startsWith('/blog'), false, 'compare canonical must never point to /blog');
		assert.deepEqual(metaZh.alternates?.languages, {
			'zh-CN': expectedPath,
			zh: expectedPath,
		});
		assert.equal(metaZh.openGraph?.url, expectedCanonical);

		const detailJsonLd = buildCompareDetailJsonLd(entry);
		const detailTypes = detailJsonLd['@graph'].map((node) => node['@type']);
		assert.deepEqual(detailTypes, ['WebPage', 'BreadcrumbList', 'FAQPage']);

		const faqNode = detailJsonLd['@graph'].find((node) => node['@type'] === 'FAQPage');
		assert.equal(
			faqNode && 'mainEntity' in faqNode && faqNode.mainEntity ? faqNode.mainEntity.length : 0,
			entry.faqs.length,
			`${entry.slug} FAQPage schema count must match rendered FAQs`,
		);
	}
});

test('compare pricing derives strictly from payg-prices.ts SSOT including public port fees and retains honest competitor wins', () => {
	const liteBja = calculateCompareSealosMonthlyCost({
		regionId: 'bja',
		cpuCores: 0.2,
		memoryGiB: 0.5,
		storageGiB: 1,
		ports: 1,
	});
	const fullstackBja = calculateCompareSealosMonthlyCost({
		regionId: 'bja',
		cpuCores: 1,
		memoryGiB: 2,
		storageGiB: 10,
		ports: 1,
	});
	const teamBja = calculateCompareSealosMonthlyCost({
		regionId: 'bja',
		cpuCores: 2,
		memoryGiB: 4,
		storageGiB: 20,
		ports: 1,
	});
	const overseasSgp = calculateCompareSealosMonthlyCost({
		regionId: 'sgp',
		cpuCores: 0.5,
		memoryGiB: 1,
		storageGiB: 5,
		ports: 1,
	});
	const fullstackSgp = calculateCompareSealosMonthlyCost({
		regionId: 'sgp',
		cpuCores: 1,
		memoryGiB: 2,
		storageGiB: 10,
		ports: 1,
	});
	const railwayFullstack = calculateRailwaySustainedMonthlyUsd({
		cpuCores: 1,
		memoryGiB: 2,
		storageGiB: 10,
	});

	assert.equal(liteBja.formattedMonthly, '¥10.99/月');
	assert.equal(fullstackBja.formattedMonthly, '¥33.57/月');
	assert.equal(teamBja.formattedMonthly, '¥62.11/月');
	assert.equal(overseasSgp.formattedMonthly, '¥65.83/月');
	assert.equal(fullstackSgp.formattedMonthly, '¥121.65/月');
	assert.equal(railwayFullstack.formattedMonthly, '$41.50/月');

	const zeabur = getComparePageBySlug('zeabur');
	assert.ok(zeabur);
	assert.ok(zeabur.billing.rows[0]?.leftCost.includes(liteBja.formattedMonthly));
	assert.ok(zeabur.billing.rows[1]?.leftCost.includes(fullstackBja.formattedMonthly));

	const vercel = getComparePageBySlug('vercel');
	assert.ok(vercel);
	assert.ok(vercel.billing.rows[0]?.leftCost.includes(liteBja.formattedMonthly));
	assert.ok(vercel.billing.rows[1]?.leftCost.includes(fullstackBja.formattedMonthly));
	assert.ok(vercel.billing.rows[2]?.leftCost.includes(teamBja.formattedMonthly));

	const versus = getComparePageBySlug('vercel-vs-railway');
	assert.ok(versus);
	assert.ok(versus.billing.rows[0]?.thirdCost?.includes(liteBja.formattedMonthly));
	assert.ok(versus.billing.rows[1]?.thirdCost?.includes(fullstackBja.formattedMonthly));
	assert.ok(versus.billing.rows[1]?.thirdDetail?.includes(fullstackSgp.formattedMonthly));
	assert.ok(versus.billing.rows[1]?.rightCost.includes(railwayFullstack.formattedMonthly));
	assert.ok(versus.billing.rows[2]?.thirdCost?.includes(teamBja.formattedMonthly));

	for (const entry of COMPARE_PAGES) {
		const leftWins = entry.matrix.rows.filter((row) => row.winner === 'left').length;
		const rightWins = entry.matrix.rows.filter((row) => row.winner === 'right').length;
		assert.ok(rightWins >= 1, `${entry.slug} must honestly retain at least 1 competitor win`);
		assert.ok(
			entry.card.verdict.label.includes(`${leftWins} : ${rightWins}`),
			`${entry.slug} verdict "${entry.card.verdict.label}" must match matrix score ${leftWins} : ${rightWins}`,
		);
		assert.ok(entry.sources.length >= 4, `${entry.slug} must cite official direct source links`);
		for (const source of entry.sources) {
			assert.ok(source.url.startsWith('https://'), `source URL must be https: ${source.url}`);
		}
	}
});

test('Zeabur comparison leads with shutdown and Agent without promoting Singapore', () => {
	const zeabur = getComparePageBySlug('zeabur');
	assert.ok(zeabur);

	const serialized = JSON.stringify(zeabur);
	assert.equal(
		serialized.includes('新加坡'),
		false,
		'Zeabur comparison must not promote the retiring Singapore region',
	);
	assert.equal(serialized.includes('sgp'), false, 'Zeabur comparison must not include Singapore pricing data');
	assert.equal(zeabur.matrix.rows[0]?.dimension, '云端持续运营状态');
	assert.equal(zeabur.matrix.rows[1]?.dimension, '内置 Agent 自动部署与迁移');
	assert.equal(zeabur.matrix.rows[1]?.winner, 'left');
	assert.equal(zeabur.matrix.rows[1]?.winnerLabel, '明显更优');
	assert.equal(zeabur.matrix.rows.length, 9);
	assert.ok(zeabur.matrix.subtitle.includes('9 个关键选型维度'));
	assert.equal(zeabur.card.verdict.label, 'Sealos 7 : 2');
	assert.equal(zeabur.billing.rows.length, 2);
	assert.deepEqual(zeabur.billing.sealosRegionIds, ['bja', 'gzg', 'hzh']);
	assert.ok(zeabur.hero.lead.includes('Agent'));
	assert.ok(zeabur.hero.lead.includes('2026 年 12 月 31 日'));
});

test('compare routes are wired into sitemap, llms.txt, footer resources, and contain no forbidden copy or redirect loops', async (t) => {
	const tsxHooks = registerTsxTestHooks();
	t.after(() => tsxHooks.deregister());

	const sitemapEntries = buildSitemapEntries({
		siteUrl: SITE_URL,
		docsPages: [],
		blogPosts: [],
		appStoreTemplates: [],
	});
	const sitemapUrls = new Set(sitemapEntries.map((entry) => entry.url));
	const sitemapXml = renderSitemapUrlsetXml(sitemapEntries);

	assert.ok(sitemapUrls.has(COMPARE_HUB_CANONICAL_URL));
	assert.ok(sitemapXml.includes(`<loc>${COMPARE_HUB_CANONICAL_URL}</loc>`));
	for (const entry of COMPARE_PAGES) {
		const canonicalUrl = buildCompareCanonicalUrl(entry.slug);
		assert.ok(sitemapUrls.has(canonicalUrl), `sitemap missing ${canonicalUrl}`);
		assert.ok(sitemapXml.includes(`<loc>${canonicalUrl}</loc>`));
	}

	const { buildLlmsTxt } = await import('../../../../libs/seo/llms.ts');
	const llms = buildLlmsTxt();
	assert.ok(llms.includes('## Compare'), 'llms.txt must expose ## Compare section');
	assert.ok(llms.includes(COMPARE_HUB_CANONICAL_URL), 'llms.txt missing /compare hub URL');
	for (const entry of COMPARE_PAGES) {
		assert.ok(llms.includes(buildCompareCanonicalUrl(entry.slug)), `llms.txt missing /compare/${entry.slug}`);
	}

	const [
		configSource,
		zhMessages,
		enMessages,
		nextConfigSource,
		hubPageSource,
		detailPageSource,
		bottomCtaSource,
		topicHeroSource,
		compareCardSource,
		compareSeoSource,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'libs/config.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/zh.json'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/en.json'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/compare/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/compare/[slug]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/compare/components/CompareBottomCta.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/_shared/TopicHeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/compare/components/CompareCard.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/seo/compare.ts'), 'utf8'),
	]);

	assert.ok(configSource.includes("url: '/compare'"), 'Footer resources must link /compare');
	assert.ok(zhMessages.includes('"compare": "平台对比"'), 'zh.json missing footer compare label');
	assert.ok(enMessages.includes('"compare": "平台对比"'), 'en.json missing footer compare label');

	assert.equal(
		nextConfigSource.includes("'/zh/compare'"),
		false,
		'next.config.ts must not add /zh/compare redirect (next-intl rewrite loop risk)',
	);
	assert.equal(COMPARE_DOWNLOAD_HREF, '/downloads?from=/compare');
	assert.equal(
		detailPageSource.includes('https://cloud.sealos.run'),
		false,
		'compare detail page must not include content-area web console links',
	);
	assert.equal(
		bottomCtaSource.includes('https://cloud.sealos.run'),
		false,
		'CompareBottomCta must not include content-area web console links',
	);
	assert.ok(hubPageSource.includes('export const revalidate = 300;'));
	assert.ok(detailPageSource.includes('export const revalidate = 300;'));
	assert.equal(hubPageSource.includes('searchParams'), false);
	assert.equal(detailPageSource.includes('searchParams'), false);

	const serializedAllData = JSON.stringify(COMPARE_PAGES);
	assert.equal(serializedAllData.includes('云操作系统'), false, 'compare copy must never use 云操作系统');
	assert.equal(/sealox/i.test(serializedAllData), false, 'compare copy must never mention Sealox');
	for (const forbiddenTerm of ['兜底', '口径', '熔断', '白名单', '硬门禁']) {
		assert.equal(
			serializedAllData.includes(forbiddenTerm),
			false,
			`compare public copy must never leak internal term "${forbiddenTerm}"`,
		);
	}
	assert.equal(
		detailPageSource.includes('左右滑动'),
		false,
		'detail page must not render mobile table swipe-instruction copy',
	);
	assert.equal(
		serializedAllData.includes('非商业'),
		false,
		'compare copy must not assert unverified Vercel non-commercial claim',
	);
	assert.equal(
		/non-commercial/i.test(serializedAllData),
		false,
		'compare copy must not assert unverified non-commercial claim',
	);
	assert.equal(
		serializedAllData.includes('us-west4'),
		false,
		'Railway US West region must be us-west2, not us-west4',
	);
	assert.equal(serializedAllData.includes('$1/月额度'), false, 'Railway Free tier gives $5/mo credit, not $1/mo');
	assert.equal(serializedAllData.includes('$1 额度'), false, 'Railway Free tier gives $5/mo credit, not $1');
	assert.equal(serializedAllData.includes('20 个计算区域'), false, 'Vercel has 19 compute regions, not 20');
	assert.equal(
		serializedAllData.includes('/#download'),
		false,
		'compare data must not link legacy /#download anchor',
	);
	const serializedHubMeta = JSON.stringify(COMPARE_HUB_META);
	assert.ok(
		bottomCtaSource.includes('首次下载登录并完成实名，赠 ¥') &&
			bottomCtaSource.includes('余额') &&
			bottomCtaSource.includes('下载 Sealos'),
		'CompareBottomCta must use exact unified Sealos download and ¥10 balance wording',
	);
	for (const [label, source] of [
		['compare detail', detailPageSource],
		['compare bottom CTA', bottomCtaSource],
		['topic hero', topicHeroSource],
	] as const) {
		assert.ok(source.includes('bg-[#171717]'), `${label} primary CTA must use the black base color`);
		assert.equal(source.includes('bg-[#005bff] px-'), false, `${label} primary CTA must not use a solid blue fill`);
		assert.equal(
			source.includes('shadow-[0_2px_10px_-2px_rgba(0,91,255'),
			false,
			`${label} primary CTA must not use a blue glow shadow`,
		);
	}
	for (const [label, source] of [
		['compare data', serializedAllData],
		['COMPARE_HUB_META', serializedHubMeta],
		['compare/page.tsx', hubPageSource],
		['compare/[slug]/page.tsx', detailPageSource],
		['CompareBottomCta.tsx', bottomCtaSource],
		['CompareCard.tsx', compareCardSource],
		['libs/seo/compare.ts', compareSeoSource],
	] as const) {
		assert.equal(
			/desktop|桌面|体验金/i.test(source),
			false,
			`${label} must not render legacy Desktop/桌面 or 体验金 wording`,
		);
	}
	for (const ambiguousCreditCopy of ['首登实名', '首登送', '首登 ¥10', '首次登录实名']) {
		assert.equal(
			serializedAllData.includes(ambiguousCreditCopy),
			false,
			`compare data must clarify download+login+real-name prerequisite instead of "${ambiguousCreditCopy}"`,
		);
		assert.equal(
			serializedHubMeta.includes(ambiguousCreditCopy),
			false,
			`COMPARE_HUB_META must clarify download+login+real-name prerequisite instead of "${ambiguousCreditCopy}"`,
		);
		assert.equal(
			bottomCtaSource.includes(ambiguousCreditCopy),
			false,
			`CompareBottomCta must clarify download+login+real-name prerequisite instead of "${ambiguousCreditCopy}"`,
		);
	}

	for (const entry of COMPARE_PAGES) {
		assert.ok(
			entry.relatedReads && entry.relatedReads.length >= 3,
			`${entry.slug} should include at least 3 verified /blog/* reads`,
		);
		for (const read of entry.relatedReads) {
			assert.ok(read.href.startsWith('/blog/'), `relatedRead href must point to /blog/*: ${read.href}`);
		}
	}
});
