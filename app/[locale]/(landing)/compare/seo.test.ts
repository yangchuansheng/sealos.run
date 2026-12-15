import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { getCompareBlogLinks, PUBLISHED_COMPARE_BLOG_SNAPSHOT } from '../../../../libs/compare/blog-links.ts';
import { COMPARE_DOWNLOAD_HREF, COMPARE_HUB_META, COMPARE_HUB_PATH } from '../../../../libs/compare/constants.ts';
import {
	COMPARE_HUB_GROUPS,
	COMPARE_HUB_OVERVIEW,
	COMPARE_HUB_SCENARIOS,
	getCompareHubLastModified,
	getCompareHubOverviewColumns,
} from '../../../../libs/compare/hub.ts';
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
import { isCircuitBrokenTemplateSlug } from '../../../../libs/utils/console-links.ts';
import { registerTsxTestHooks } from '../../../../scripts/register-tsx-hooks.ts';

const repoRoot = path.resolve(import.meta.dirname, '../../../..');
const templatesDir = path.join(repoRoot, 'content/appstore/templates');

async function assertExistingTarget(href: string) {
	assert.ok(!href.startsWith('/compare/') || getComparePageBySlug(href.slice('/compare/'.length)), `missing ${href}`);
	if (href === '#migration') return;
	if (href.startsWith('/products/app-store/')) {
		const slug = href.slice('/products/app-store/'.length);
		await fs.access(path.join(templatesDir, `${slug}.md`));
		assert.equal(isCircuitBrokenTemplateSlug(slug), false, `circuit-broken template: ${slug}`);
		return;
	}
	if (href.startsWith('/use-cases/') || href.startsWith('/pricing/')) {
		await fs.access(path.join(repoRoot, 'app/[locale]/(landing)', href, 'page.tsx'));
		return;
	}
	if (href.startsWith('/blog/')) {
		const slug = href.slice('/blog/'.length);
		const localPostExists = await fs.access(path.join(repoRoot, 'content/blog', `${slug}.zh.mdx`)).then(
			() => true,
			() => false,
		);
		assert.ok(
			localPostExists || (PUBLISHED_COMPARE_BLOG_SNAPSHOT.slugs as readonly string[]).includes(slug),
			`blog target must exist locally or in the ${PUBLISHED_COMPARE_BLOG_SNAPSHOT.verifiedDate} published snapshot: ${href}`,
		);
	}
}

test('every comparison resource resolves to a real template, static route, registered page, or published blog', async () => {
	const templateFiles = await fs.readdir(templatesDir);
	const publishedTemplateSlugs = new Set(
		templateFiles.filter((fileName) => fileName.endsWith('.md')).map((fileName) => fileName.replace(/\.md$/u, '')),
	);
	for (const entry of COMPARE_PAGES) {
		for (const template of entry.templateSlugs) {
			assert.ok(
				publishedTemplateSlugs.has(template),
				`${entry.slug} template must exist in App Store: ${template}`,
			);
			const content = await fs.readFile(path.join(templatesDir, `${template}.md`), 'utf8');
			const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(content);
			assert.ok(frontmatter?.[1], `${template} must define valid frontmatter`);
			assert.match(frontmatter[1], /^templateName:\s*\S+/mu, `${template} must define templateName`);
		}
		const targets = [
			...(entry.migration.resourceLinks ?? []).map((link) => link.href),
			...(entry.relatedReads ?? []).map((link) => link.href),
			...(entry.contextualLink ? [entry.contextualLink.href] : []),
		];
		for (const href of targets) {
			await assertExistingTarget(href);
		}
	}
});

test('compare registry exposes at least the seven curated BOFU pages across four scenario groups', () => {
	assert.ok(COMPARE_PAGES.length >= 7);
	assert.equal(new Set(COMPARE_PAGES.map((entry) => entry.slug)).size, COMPARE_PAGES.length);
	for (const slug of ['railway', 'lightweight-server', 'cloudbase', 'self-hosted-paas']) {
		assert.ok(getComparePageBySlug(slug), `registry missing P0 page ${slug}`);
	}
	for (const group of COMPARE_HUB_GROUPS) {
		assert.ok(getComparePagesByGroup(group.id).length > 0, `scenario group ${group.id} must not be empty`);
	}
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

test('every comparison clears anti-thin-page, official-source, migration and conversion quality gates', () => {
	for (const entry of COMPARE_PAGES) {
		assert.ok(entry.matrix.rows.length >= 6, `${entry.slug} needs at least 6 matrix rows`);
		assert.ok(entry.brands.length >= 2 && entry.brands.length <= 3, `${entry.slug} needs 2-3 brands`);
		assert.ok(entry.deepDives.items.length >= 2, `${entry.slug} needs at least 2 deep dives`);
		assert.ok(
			new Set(entry.deepDives.items.map((item) => item.id)).size === entry.deepDives.items.length,
			`${entry.slug} deep dive IDs must be unique`,
		);
		assert.ok(entry.sources.length >= 4, `${entry.slug} needs at least 4 sources`);
		const officialCompetitorSources = entry.sources.filter(
			(source) =>
				!source.url.startsWith(SITE_URL) &&
				(source.publisher.includes('官方') || /pricing|docs|documentation|help|license/iu.test(source.url)),
		);
		assert.ok(
			officialCompetitorSources.length >= 2,
			`${entry.slug} needs at least 2 competitor official docs/pricing sources`,
		);
		assert.match(entry.verifiedDate, /^\d{4}-\d{2}-\d{2}$/u, `${entry.slug} needs explicit verifiedDate`);
		assert.ok(Number.isFinite(Date.parse(entry.lastModified)), `${entry.slug} needs explicit valid lastModified`);
		assert.ok(entry.verifiedDateZh.includes('2026'), `${entry.slug} needs readable verifiedDateZh`);
		assert.ok(entry.migration.steps.length >= 5, `${entry.slug} needs actionable migration steps`);
		assert.ok(
			entry.migration.resourceLinks.length >= 2,
			`${entry.slug} needs real /use-cases or /blog migration resources`,
		);
		for (const resource of entry.migration.resourceLinks) {
			assert.ok(
				resource.href.startsWith('/use-cases/') || resource.href.startsWith('/blog/'),
				`${entry.slug} migration link must be contextual: ${resource.href}`,
			);
		}
		assert.ok(entry.contextualLink, `${entry.slug} needs a contextual conversion link`);
		assert.ok(entry.card.priceHook?.href.startsWith('/'), `${entry.slug} needs a card price hook`);
		assert.ok(
			entry.templateSlugs.length >= 2 && entry.templateSlugs.length <= 3,
			`${entry.slug} needs 2-3 safe templates`,
		);
		for (const template of entry.templateSlugs) {
			assert.equal(
				isCircuitBrokenTemplateSlug(template),
				false,
				`${entry.slug} must not promote a paused template`,
			);
			assert.ok(['astrbot', 'deepseek-harness', 'affine', 'new-api', 'full-stack-fastapi'].includes(template));
		}
		assert.ok(entry.relatedReads && entry.relatedReads.length >= 3, `${entry.slug} needs 3 related reads`);
		const competitorWins = entry.matrix.rows.filter((row) => row.winner === 'right' || row.winner === 'third');
		const competitorAdvantages = [
			...entry.conclusions.right.points,
			...(entry.roundupTools?.map((tool) => tool.strength) ?? []),
		].filter((point) =>
			/开源|免费|原生|免登|云调用|控制|root|固定|全球|GitHub|席位|离线|自控|Kubernetes|服务器/iu.test(point),
		);
		assert.ok(
			competitorWins.length >= 1 || competitorAdvantages.length >= 3,
			`${entry.slug} must honestly retain competitor advantages`,
		);
		assert.ok(competitorAdvantages.length >= 3, `${entry.slug} needs at least 3 explicit competitor advantages`);
		assert.equal(
			entry.kind === 'roundup' && !entry.roundupTools?.length,
			false,
			`${entry.slug} roundup needs real tool entries`,
		);
	}
});

test('deep dive IDs are differentiated across the whole comparison registry', () => {
	const owners = new Map<string, string>();
	for (const entry of COMPARE_PAGES) {
		for (const item of entry.deepDives.items) {
			const owner = owners.get(item.id);
			assert.equal(owner, undefined, `${item.id} is duplicated by ${owner} and ${entry.slug}`);
			owners.set(item.id, entry.slug);
		}
	}
});

test('three-column comparisons keep every matrix and billing row aligned', () => {
	for (const entry of COMPARE_PAGES) {
		if (!entry.columnLabels.third) continue;
		for (const row of entry.matrix.rows) {
			assert.ok(row.thirdValue?.trim(), `${entry.slug} matrix row "${row.dimension}" is missing its third value`);
		}
		for (const row of entry.billing.rows) {
			assert.ok(row.thirdCost?.trim(), `${entry.slug} billing row "${row.scenario}" is missing its third cost`);
			assert.ok(
				row.thirdDetail?.trim(),
				`${entry.slug} billing row "${row.scenario}" is missing its third detail`,
			);
		}
	}
});

test('hub dates are never older than detail pages and hub routing covers the curated scenarios', () => {
	const latestDetail = Math.max(...COMPARE_PAGES.map((entry) => Date.parse(entry.lastModified)));
	assert.ok(Date.parse(getCompareHubLastModified(COMPARE_PAGES)) >= latestDetail);
	assert.equal(new Set(COMPARE_HUB_SCENARIOS.map((scenario) => scenario.slug)).size, COMPARE_HUB_SCENARIOS.length);
	assert.equal(COMPARE_HUB_OVERVIEW.length >= 4, true);
	assert.equal(
		COMPARE_HUB_OVERVIEW.every((row) => row.cells.length === 4),
		true,
	);
	assert.deepEqual(
		getCompareHubOverviewColumns(COMPARE_PAGES).map((column) => column.slug),
		['railway', 'lightweight-server', 'cloudbase', 'self-hosted-paas'],
	);
	for (const row of COMPARE_HUB_OVERVIEW) {
		assert.equal(
			row.cells.length,
			getCompareHubOverviewColumns(COMPARE_PAGES).length,
			`hub row "${row.dimension}" must align with every overview column`,
		);
		assert.ok(
			row.cells.every((cell) => cell.trim()),
			`hub row "${row.dimension}" must not contain empty cells`,
		);
	}
	for (const scenario of COMPARE_HUB_SCENARIOS) {
		assert.ok(getComparePageBySlug(scenario.slug), `hub scenario references missing page ${scenario.slug}`);
	}
	assert.equal(
		COMPARE_HUB_META.title.includes('Sealos vs'),
		false,
		'hub title must not target child-page brand queries',
	);
	assert.ok(COMPARE_HUB_META.keywords.includes('轻量服务器替代'));
	assert.ok(COMPARE_HUB_META.keywords.includes('自建面板对比'));
});

test('Zeabur keyword ownership stays with the alternative use-case and team billing is aligned', () => {
	const zeabur = getComparePageBySlug('zeabur');
	assert.ok(zeabur);
	assert.equal(zeabur.seo.keywords.includes('Zeabur 替代'), false);
	assert.ok(zeabur.seo.keywords.includes('Zeabur 停服迁移'));
	assert.ok(zeabur.seo.keywords.includes('Zeabur 迁移 Sealos'));
	assert.equal(zeabur.billing.rows.length, 3);
	assert.ok(zeabur.billing.rows[2]?.scenario.includes('3 人'));
});

test('internal links feed the compare hub from pricing, use-cases, Zeabur pages and related blog resources', async () => {
	assert.ok(
		getCompareBlogLinks({ slug: 'payg-cloud-vs-monthly-ecs-cost-comparison' }).some(
			(link) => link.url === '/compare/lightweight-server',
		),
	);
	assert.ok(
		getCompareBlogLinks({ slug: 'migrate-postgresql-from-zeabur-to-sealos' }).some(
			(link) => link.url === '/compare/zeabur',
		),
	);
	assert.ok(getCompareBlogLinks({ slug: 'unrelated-post', title: 'React 性能优化' }).length === 0);
	const sources = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/pricing/payg/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/zeabur-alternative/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/BlogSidebar.tsx'), 'utf8'),
	]);
	for (const [index, source] of sources.entries()) {
		assert.ok(
			source.includes("href='/compare") || source.includes('getCompareBlogLinks'),
			`internal link source ${index} missing compare entry`,
		);
	}
	const detail = await fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/compare/[slug]/page.tsx'), 'utf8');
	assert.ok(detail.includes("href='/products/database'"));
	assert.ok(detail.includes("href='/pricing/payg'"));
	assert.ok(detail.includes('CompareToc'));
	assert.ok(detail.includes('CompareMigrationSection'));
	assert.ok(detail.includes('console.warn'));
	assert.equal(detail.includes('use-cases/deepseek-harness/sections/FaqAccordion.module.css'), false);
	const tocWrapper = detail.indexOf("className='sticky top-16");
	assert.ok(tocWrapper > detail.indexOf('</section>'), 'sticky TOC wrapper must live outside the hero section');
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
		assert.ok(entry.billing.rows.length >= 3, `${entry.slug} should provide at least 3 billing scenarios`);
		for (const source of entry.sources) {
			assert.ok(source.url.startsWith('https://'), `source URL must be https: ${source.url}`);
		}
	}
});

test('verdict score labels stay aligned with matrix results only when a score is claimed', () => {
	for (const entry of COMPARE_PAGES) {
		const leftWins = entry.matrix.rows.filter((row) => row.winner === 'left').length;
		const rightWins = entry.matrix.rows.filter((row) => row.winner === 'right').length;
		const label = entry.card.verdict.label;
		if (!/\d+\s*:\s*\d+/u.test(label)) continue;
		const match = /(\d+)\s*:\s*(\d+)/u.exec(label);
		assert.ok(match, `${entry.slug} has malformed score label`);
		assert.equal(Number(match?.[1]), leftWins, `${entry.slug} left score mismatch`);
		assert.equal(Number(match?.[2]), rightWins, `${entry.slug} competitor/third score mismatch`);
	}
});

test('Railway facts follow the current official minute billing and regional model', () => {
	const railway = getComparePageBySlug('railway');
	const versus = getComparePageBySlug('vercel-vs-railway');
	assert.ok(railway);
	assert.ok(versus);
	const railwayCopy = JSON.stringify(railway);
	const versusCopy = JSON.stringify(versus);
	assert.equal(/按秒|秒级/u.test(railwayCopy), false);
	assert.equal(/按秒|秒级/u.test(versusCopy), false);
	assert.ok(railwayCopy.includes('按分钟计费'));
	assert.ok(versusCopy.includes('按分钟计费'));
	assert.ok(railwayCopy.includes('28 个全球边缘位置'));
	assert.ok(versusCopy.includes('28 个全球边缘位置'));
	assert.ok(versusCopy.includes('Vercel 最近为香港/新加坡，Railway 最近为新加坡'));
	assert.ok(
		railway.sources.some((source) => source.url.includes('docs.railway.com/pricing/plans')),
		'Railway facts must cite the current official pricing page',
	);
});

test('comparison copy does not contradict its explicit verification date', () => {
	for (const entry of COMPARE_PAGES) {
		assert.equal(
			JSON.stringify(entry).includes('2026-12-10'),
			false,
			`${entry.slug} retains a stale verification date`,
		);
		assert.equal(
			JSON.stringify(entry).includes('2026 年 12 月 10 日'),
			false,
			`${entry.slug} retains a stale localized verification date`,
		);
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
	assert.equal(zeabur.billing.rows.length, 3);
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
