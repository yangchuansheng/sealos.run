import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
	calculateFreeCoverage,
	calculateZeaburTierCost,
	formatCny,
	formatCoverageDuration,
	MIGRATION_REGION_IDS,
	MIGRATION_TIERS,
} from '../../../../../libs/pricing/migrate-from-zeabur.ts';
import {
	SITE_URL,
	ZEABUR_GEO_DEFINITION_BLOCK,
	ZEABUR_MIGRATION_CANONICAL_URL,
	ZEABUR_MIGRATION_PATH,
} from '../../../../../libs/seo/migrate-from-zeabur.ts';
import { buildSitemapEntries } from '../../../../../libs/seo/sitemap.ts';

const repoRoot = path.resolve(import.meta.dirname, '../../../../..');

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith('@/')) {
			const basePath = path.join(repoRoot, specifier.slice(2));
			for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`, path.join(basePath, 'index.ts')]) {
				if (existsSync(candidate)) {
					return nextResolve(pathToFileURL(candidate).href, context);
				}
			}
		}
		if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
			const basePath = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
			for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`, path.join(basePath, 'index.ts')]) {
				if (existsSync(candidate)) {
					return nextResolve(pathToFileURL(candidate).href, context);
				}
			}
		}
		return nextResolve(specifier, context);
	},
});

test('migrate-from-zeabur pricing formula matches libs/pricing/payg-prices.ts across tiers and regions', () => {
	const liteBja = calculateZeaburTierCost('lite', 'bja');
	assert.equal(formatCny(liteBja.monthlyTotal), '¥5.95');
	assert.equal(formatCny(liteBja.dailyAverage), '¥0.20');
	assert.equal(liteBja.creditCoverageDays, 50);

	const fullstackBja = calculateZeaburTierCost('fullstack', 'bja');
	assert.equal(formatCny(fullstackBja.monthlyTotal), '¥26.65');
	assert.equal(fullstackBja.creditCoverageDays, 11);

	const clusterBja = calculateZeaburTierCost('cluster', 'bja');
	assert.equal(formatCny(clusterBja.monthlyTotal), '¥78.07');

	for (const tier of MIGRATION_TIERS) {
		for (const regionId of MIGRATION_REGION_IDS) {
			const result = calculateZeaburTierCost(tier.id, regionId);
			assert.equal(result.tier.id, tier.id);
			assert.ok(result.monthlyTotal > 0);
			assert.ok(result.dailyAverage > 0);
		}
	}

	const inviteTwo = calculateFreeCoverage(liteBja.dailyAverage, 2);
	assert.equal(inviteTwo.totalBalanceCny, 20);
	assert.equal(inviteTwo.totalDays, 100);
	assert.ok(inviteTwo.totalMonths >= 3.3);
});

test('sub-day credit coverage on cluster + sgp formats in hours instead of 0 days', () => {
	const clusterSgp = calculateZeaburTierCost('cluster', 'sgp');
	assert.equal(clusterSgp.creditCoverageDays, 0);
	assert.equal(clusterSgp.creditCoverageHours, 23);
	assert.ok(clusterSgp.creditCoverageExactDays > 0.9 && clusterSgp.creditCoverageExactDays < 1);
	assert.equal(formatCoverageDuration(clusterSgp.creditCoverageDays, clusterSgp.creditCoverageHours), '23 小时');

	const baseCoverage = calculateFreeCoverage(clusterSgp.dailyAverage, 0);
	assert.equal(baseCoverage.totalDays, 0);
	assert.equal(baseCoverage.totalHours, 23);
	assert.ok(baseCoverage.exactDays > 0.9 && baseCoverage.exactDays < 1);
	assert.equal(formatCoverageDuration(baseCoverage.totalDays, baseCoverage.totalHours), '23 小时');

	const oneFriendCoverage = calculateFreeCoverage(clusterSgp.dailyAverage, 1);
	assert.equal(oneFriendCoverage.totalDays, 1);
	assert.equal(formatCoverageDuration(oneFriendCoverage.totalDays, oneFriendCoverage.totalHours), '1 天');
});

test('migrate-from-zeabur route is registered in sitemap, SEO canonical, llms.txt without duplicate price, and page contracts', async () => {
	assert.equal(ZEABUR_MIGRATION_PATH, '/use-cases/migrate-from-zeabur');
	assert.equal(ZEABUR_MIGRATION_CANONICAL_URL, `${SITE_URL}/use-cases/migrate-from-zeabur`);

	const liteBja = calculateZeaburTierCost('lite', 'bja');
	const expectedPrice = formatCny(liteBja.monthlyTotal);
	assert.ok(ZEABUR_GEO_DEFINITION_BLOCK.includes(`预估 ${expectedPrice}/月起`));

	const { buildLlmsTxt } = await import('../../../../../libs/seo/llms.ts');
	const llms = buildLlmsTxt();
	const zeaburLine = llms.split('\n').find((line) => line.includes(ZEABUR_MIGRATION_CANONICAL_URL));
	assert.ok(zeaburLine, 'llms.txt must include Zeabur migration entry');
	assert.equal(
		zeaburLine.split(expectedPrice).length - 1,
		1,
		`llms.txt Zeabur line should state ${expectedPrice} once, got: ${zeaburLine}`,
	);

	const { MIGRATION_TOPOLOGIES, MIGRATION_TOPOLOGY_MAP, MIGRATION_TRUST_METRICS, ZEABUR_WORKORDER_URL } =
		await import('./utils/migration.config.ts');
	assert.equal(ZEABUR_WORKORDER_URL, 'https://hzh.sealos.run/?openapp=system-workorder');
	for (const topology of MIGRATION_TOPOLOGIES) {
		assert.equal(MIGRATION_TOPOLOGY_MAP[topology.id].id, topology.id);
		assert.equal(MIGRATION_TOPOLOGY_MAP[topology.id], topology);
	}
	assert.equal(MIGRATION_TRUST_METRICS.length, 4);

	const faqCtaSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/FaqAndCtaSection.tsx'),
		'utf8',
	);
	assert.ok(faqCtaSource.includes('ZEABUR_WORKORDER_URL'));
	assert.ok(faqCtaSource.includes('工单协助'));
	assert.equal(faqCtaSource.includes('预约人工协助'), false);

	const sitemapEntries = buildSitemapEntries({
		siteUrl: SITE_URL,
		docsPages: [],
		blogPosts: [],
		appStoreTemplates: [],
	});
	assert.ok(sitemapEntries.some((entry) => entry.url === ZEABUR_MIGRATION_CANONICAL_URL));

	const pageSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/page.tsx'),
		'utf8',
	);
	assert.ok(pageSource.includes('serializeJsonLd(jsonLd)'));
	assert.ok(pageSource.includes('DEFAULT_OG_IMAGE'));
	assert.equal(pageSource.includes("dynamic = 'force-dynamic'"), false, 'migrate-from-zeabur page must stay ISR');
	assert.equal(
		pageSource.includes('searchParams'),
		false,
		'migrate-from-zeabur page must not read searchParams on server',
	);

	const heroActionSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/components/HeroActionClient.tsx'),
		'utf8',
	);
	assert.ok(heroActionSource.includes('useSearchParams'));
	assert.ok(heroActionSource.includes('buildInviteHandoffHref'));

	const promptSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/components/PromptGuideSection.tsx'),
		'utf8',
	);
	assert.equal(
		/import\s+\{[^}]*\}\s+from\s+['"]\.\.\/utils\/migration\.config['"]/.test(promptSource),
		false,
		'PromptGuideSection must not runtime-import migration.config.ts into the client bundle',
	);
	assert.equal(/<ol[^>]*>\s*<span/.test(promptSource), false, '<ol> must not contain a direct <span> child');

	const seoModuleSource = await fs.readFile(path.join(repoRoot, 'libs/seo/migrate-from-zeabur.ts'), 'utf8');
	assert.equal(seoModuleSource.includes('feishu.cn'), false, 'Feishu contact URL must come from libs/config.tsx');

	const configSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/utils/migration.config.ts'),
		'utf8',
	);
	assert.ok(configSource.includes('https://zeabur.com/blogs/migrate-from-zeabur.md'));
	assert.ok(configSource.includes('与 Zeabur 官方无隶属关系'));

	const costEstimatorSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/components/CostEstimatorClient.tsx'),
		'utf8',
	);
	assert.ok(
		costEstimatorSource.includes('预估价') &&
			/预估\s+<span data-cost-kpi-value='daily'>\{formatCny\(breakdown\.dailyAverage\)\}<\/span>\s*\/\s*天/.test(
				costEstimatorSource,
			),
		'migrate-from-zeabur CostEstimatorClient must label monthly and daily prices as estimates',
	);
});
