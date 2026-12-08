import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { calculateZeaburTierCost, formatCny } from '../../../../../libs/pricing/migrate-from-zeabur.ts';
import { SITE_URL } from '../../../../../libs/seo/site.ts';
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

test('remote-desktop pricing formulas match payg-prices.ts limits basis and derive GiB traffic rate without magic numbers', async () => {
	const { calculateRemoteDesktopCost, getNetworkPricePerGiB, REMOTE_DESKTOP_PRESETS } = await import(
		'../../../../../libs/pricing/remote-desktop.ts'
	);

	assert.equal(REMOTE_DESKTOP_PRESETS.length, 2);

	const rustdesk = calculateRemoteDesktopCost('rustdesk-relay', 'bja');
	assert.equal(rustdesk.preset.cpuCores, 0.5);
	assert.equal(rustdesk.preset.memoryGiB, 128 / 1024);
	assert.equal(rustdesk.preset.storageGiB, 256 / 1024);
	assert.equal(rustdesk.preset.storageLabel, '256Mi');
	assert.equal(rustdesk.preset.ports, 6);
	assert.equal(rustdesk.preset.specSummary, '500m CPU · 128Mi 内存 · 256Mi 持久卷 · 6 个公网端口');
	assert.equal(rustdesk.regionLabel, '北京区');
	assert.equal(rustdesk.regionFullLabel, '北京可用区');
	assert.equal(formatCny(rustdesk.computeAndStorageMonthly), '¥7.04');
	assert.equal(formatCny(rustdesk.portMonthly), '¥30.24');
	assert.equal(formatCny(rustdesk.monthlyTotal), '¥37.28');
	assert.equal(formatCny(rustdesk.dailyAverage), '¥1.24');
	assert.equal(rustdesk.creditCoverageDays, 8);

	const crossdesk = calculateRemoteDesktopCost('crossdesk-server', 'bja');
	assert.equal(crossdesk.preset.storageLabel, '1Gi');
	assert.equal(crossdesk.regionLabel, '北京区');
	assert.equal(formatCny(crossdesk.computeAndStorageMonthly), '¥10.56');
	assert.equal(formatCny(crossdesk.portMonthly), '¥20.16');
	assert.equal(formatCny(crossdesk.monthlyTotal), '¥30.72');
	assert.equal(formatCny(crossdesk.dailyAverage), '¥1.02');
	assert.equal(crossdesk.creditCoverageDays, 9);

	assert.equal(formatCny(getNetworkPricePerGiB('bja')), '¥0.80');
});

test('ad use-case routes are registered in sitemap, llms.txt, and USE_CASE_CARDS with SSOT prices and disclaimers', async () => {
	const {
		ZEABUR_ALTERNATIVE_CANONICAL_URL,
		REMOTE_SELF_HOSTED_CANONICAL_URL,
		UU_REMOTE_ALTERNATIVE_CANONICAL_URL,
		ZEABUR_ALTERNATIVE_DISCLAIMER,
		REMOTE_SELF_HOSTED_DISCLAIMER,
		UU_REMOTE_ALTERNATIVE_DISCLAIMER,
		ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL,
		isRemoteDesktopTemplateSlug,
	} = await import('../../../../../libs/seo/ad-use-cases.ts');
	const { calculateRemoteDesktopCost, getNetworkPricePerGiB } = await import(
		'../../../../../libs/pricing/remote-desktop.ts'
	);
	const { buildLlmsTxt } = await import('../../../../../libs/seo/llms.ts');
	const { USE_CASE_CARDS, buildUseCasesIndexJsonLd } = await import('../utils/use-cases.config.ts');

	assert.equal(ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL, 'https://zeabur.com/zh-CN/blogs/zeabur-is-shutting-down');
	assert.ok(ZEABUR_ALTERNATIVE_DISCLAIMER.includes('与 Zeabur、Railway、Render 官方均无隶属关系'));
	assert.ok(REMOTE_SELF_HOSTED_DISCLAIMER.includes('与 RustDesk 官方无隶属关系'));
	assert.ok(UU_REMOTE_ALTERNATIVE_DISCLAIMER.includes('与 UU 远程、RustDesk、CrossDesk 官方均无隶属关系'));

	assert.equal(isRemoteDesktopTemplateSlug('rustdesk'), true);
	assert.equal(isRemoteDesktopTemplateSlug('crossdesk'), true);
	assert.equal(isRemoteDesktopTemplateSlug('dify'), false);

	const sitemapEntries = buildSitemapEntries({
		siteUrl: SITE_URL,
		docsPages: [],
		blogPosts: [],
		appStoreTemplates: [],
	});
	const sitemapUrls = new Set(sitemapEntries.map((entry) => entry.url));
	assert.ok(sitemapUrls.has(ZEABUR_ALTERNATIVE_CANONICAL_URL));
	assert.ok(sitemapUrls.has(REMOTE_SELF_HOSTED_CANONICAL_URL));
	assert.ok(sitemapUrls.has(UU_REMOTE_ALTERNATIVE_CANONICAL_URL));

	const litePrice = formatCny(calculateZeaburTierCost('lite', 'bja').monthlyTotal);
	const rustdeskPrice = formatCny(calculateRemoteDesktopCost('rustdesk-relay', 'bja').monthlyTotal);
	const crossdeskPrice = formatCny(calculateRemoteDesktopCost('crossdesk-server', 'bja').monthlyTotal);
	const trafficPrice = formatCny(getNetworkPricePerGiB('bja'));

	const llms = buildLlmsTxt();
	const zeaburAltLine = llms.split('\n').find((line) => line.includes(ZEABUR_ALTERNATIVE_CANONICAL_URL));
	const remoteLine = llms.split('\n').find((line) => line.includes(REMOTE_SELF_HOSTED_CANONICAL_URL));
	const uuLine = llms.split('\n').find((line) => line.includes(UU_REMOTE_ALTERNATIVE_CANONICAL_URL));
	assert.ok(zeaburAltLine?.includes(litePrice));
	assert.ok(remoteLine?.includes(rustdeskPrice));
	assert.ok(remoteLine?.includes(trafficPrice));
	assert.ok(uuLine?.includes(rustdeskPrice));
	assert.ok(uuLine?.includes(crossdeskPrice));

	const cardIds = new Set(USE_CASE_CARDS.map((card) => card.id));
	assert.ok(cardIds.has('zeabur-alternative'));
	assert.ok(cardIds.has('remote-self-hosted'));
	assert.ok(cardIds.has('uu-remote-alternative'));

	const indexJsonLd = buildUseCasesIndexJsonLd();
	const collectionNode = indexJsonLd['@graph'][0];
	assert.ok(collectionNode && 'mainEntity' in collectionNode && collectionNode.mainEntity);
	const itemUrls = new Set(collectionNode.mainEntity.itemListElement.map((item: { url: string }) => item.url));
	assert.ok(itemUrls.has(ZEABUR_ALTERNATIVE_CANONICAL_URL));
	assert.ok(itemUrls.has(REMOTE_SELF_HOSTED_CANONICAL_URL));
	assert.ok(itemUrls.has(UU_REMOTE_ALTERNATIVE_CANONICAL_URL));
});

test('shared topic landing components preserve client-bundle isolation and semantic layout contracts', async () => {
	const sharedDir = path.join(repoRoot, 'app/[locale]/(landing)/use-cases/_shared');

	const serverComponents = [
		'TopicArchitectureCard.tsx',
		'TopicHeroSection.tsx',
		'TopicHighlightsSection.tsx',
		'TopicComparisonSection.tsx',
		'TopicStepsSection.tsx',
		'TopicPricingSection.tsx',
		'TopicFaqSection.tsx',
		'TopicBottomCtaSection.tsx',
	];

	assert.equal(existsSync(path.join(sharedDir, 'types.ts')), true, 'types.ts must exist');

	for (const filename of serverComponents) {
		const source = await fs.readFile(path.join(sharedDir, filename), 'utf8');
		assert.equal(
			/['"]use client['"]/.test(source),
			false,
			`${filename} must remain a Server Component without 'use client'`,
		);
	}

	const checklistSource = await fs.readFile(path.join(sharedDir, 'TopicChecklistClient.tsx'), 'utf8');
	assert.ok(/^['"]use client['"];?/m.test(checklistSource), "TopicChecklistClient.tsx must declare 'use client'");
	assert.equal(
		/config(?:\.ts)?['"]/.test(checklistSource),
		false,
		'TopicChecklistClient.tsx must not import page config modules',
	);
	assert.equal(
		checklistSource.includes('libs/pricing'),
		false,
		'TopicChecklistClient.tsx must not import libs/pricing modules',
	);
	assert.equal(
		checklistSource.includes('window.rybbit') || checklistSource.includes('window.clarity'),
		false,
		'TopicChecklistClient.tsx must not directly call window.rybbit or window.clarity',
	);
	assert.equal(
		checklistSource.includes('localStorage'),
		false,
		'TopicChecklistClient.tsx must stay in-memory without localStorage writes',
	);
	assert.ok(
		checklistSource.includes('firstCheckboxRef') && checklistSource.includes('firstCheckboxRef.current?.focus()'),
		'TopicChecklistClient must move keyboard focus back to first checkbox on resetAll',
	);
	assert.ok(
		checklistSource.includes("aria-live='polite'") && checklistSource.includes('aria-valuetext='),
		'TopicChecklistClient must expose polite live-region status and progressbar aria-valuetext',
	);

	const stepsSource = await fs.readFile(path.join(sharedDir, 'TopicStepsSection.tsx'), 'utf8');
	assert.equal(/<ol[^>]*>\s*<span/.test(stepsSource), false, '<ol> must not contain a direct <span> child');

	const heroSource = await fs.readFile(path.join(sharedDir, 'TopicHeroSection.tsx'), 'utf8');
	assert.ok(heroSource.includes('text-[30px] leading-[1.24]'), 'TopicHeroSection must apply mobile H1 typography');
	assert.ok(heroSource.includes('data-track'), 'TopicHeroSection must pass data-track attributes to action links');
	assert.ok(
		heroSource.includes('data-track-label') && heroSource.includes('data-template-slug'),
		'TopicHeroSection must pass data-track-label and data-template-slug attributes',
	);

	const comparisonSource = await fs.readFile(path.join(sharedDir, 'TopicComparisonSection.tsx'), 'utf8');
	assert.ok(
		comparisonSource.includes('overflow-x-auto'),
		'TopicComparisonSection must wrap the comparison table in overflow-x-auto',
	);
	assert.equal(
		(comparisonSource.match(/<section\b/g) ?? []).length,
		1,
		'TopicComparisonSection must not nest duplicate <section> region landmarks',
	);
	assert.ok(
		comparisonSource.includes("cellTone === 'positive'") &&
			comparisonSource.includes("action.href.startsWith('#')"),
		'TopicComparisonSection must respect cell tone for CheckIcon and render native <a> for #hash links',
	);

	for (const filename of ['TopicBottomCtaSection.tsx', 'TopicPricingSection.tsx']) {
		const source = await fs.readFile(path.join(sharedDir, filename), 'utf8');
		assert.ok(
			source.includes("action.href.startsWith('#')"),
			`${filename} must render native <a> for bare #hash links instead of next/link`,
		);
	}

	const pricingSectionSource = await fs.readFile(path.join(sharedDir, 'TopicPricingSection.tsx'), 'utf8');
	assert.ok(
		pricingSectionSource.includes('预估价') && pricingSectionSource.includes('预估 {card.dailyPrice} / 天'),
		'TopicPricingSection must structurally label headline monthly price with 预估价 and daily rate with 预估',
	);

	const outlineButtonSource = await fs.readFile(
		path.join(repoRoot, 'libs/components/LandingOutlineButton.tsx'),
		'utf8',
	);
	assert.ok(
		outlineButtonSource.includes("'data-template-slug'?: string") &&
			outlineButtonSource.includes('data-template-slug={dataTemplateSlug}'),
		'LandingOutlineButton must declare and forward data-template-slug',
	);

	const archCardSource = await fs.readFile(path.join(sharedDir, 'TopicArchitectureCard.tsx'), 'utf8');
	assert.ok(
		archCardSource.includes('flex-wrap'),
		'TopicArchitectureCard header rows must wrap on narrow mobile viewports',
	);
	assert.equal(
		/truncate[^>]*>\{config\.sourceLabel\}/.test(archCardSource),
		false,
		'TopicArchitectureCard must not truncate sourceLabel on 375px mobile viewports',
	);
});

test('existing 4 ad landing pages implement hero refinements, SSOT pricing, and funnel tracking contracts', async () => {
	const zeaburHeroSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/HeroSection.tsx'),
		'utf8',
	);
	assert.ok(zeaburHeroSource.includes('ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL'));
	assert.ok(zeaburHeroSource.includes('2026 年 12 月 31 日'));
	assert.ok(zeaburHeroSource.includes("rel='noopener noreferrer'"));

	const promptGuideSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/components/PromptGuideSection.tsx'),
		'utf8',
	);
	assert.ok(
		promptGuideSource.includes("dispatchAcquisitionEvent('migration_prompt_copy', { deployment_type: targetId })"),
		'PromptGuideSection must dispatch migration_prompt_copy on successful copy',
	);
	assert.ok(
		/setCopyState\(\{\s*status:\s*'copied',\s*topologyId:\s*targetId\s*\}\);\s*dispatchAcquisitionEvent\(\s*'migration_prompt_copy',\s*\{\s*deployment_type:\s*targetId\s*\},?\s*\)/.test(
			promptGuideSource,
		),
		'migration_prompt_copy must fire right after copied state inside the success branch',
	);
	assert.equal(
		/import\s+\{[^}]*\}\s+from\s+['"]\.\.\/utils\/migration\.config['"]/.test(promptGuideSource),
		false,
		'PromptGuideSection must not runtime-import migration.config.ts',
	);

	const zeaburFaqCtaSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/FaqAndCtaSection.tsx'),
		'utf8',
	);
	assert.ok(zeaburFaqCtaSource.includes("data-track='cta_click'"));
	assert.ok(zeaburFaqCtaSource.includes("data-track-label='zeabur_workorder'"));
	assert.ok(zeaburFaqCtaSource.includes("data-track-label='zeabur_bottom_download'"));

	const launchpadHeroSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/launchpad/sections/HeroSection.tsx'),
		'utf8',
	);
	assert.ok(launchpadHeroSource.includes("calculateZeaburTierCost('lite', 'bja')"));
	assert.ok(launchpadHeroSource.includes('unitPricesByRegion.bja.portHour'));
	assert.ok(launchpadHeroSource.includes('MONTHLY_HOURS'));
	assert.ok(launchpadHeroSource.includes('ZEABUR_CREDIT_CNY'));
	assert.ok(launchpadHeroSource.includes('公网端口'));
	assert.ok(launchpadHeroSource.includes('预估 {liteMonthlyPrice}/月起'));
	assert.equal(launchpadHeroSource.includes('5.95'), false, 'launchpad HeroSection must not hardcode 5.95');
	assert.equal(launchpadHeroSource.includes('10.99'), false, 'launchpad HeroSection must not hardcode 10.99');
	assert.ok(launchpadHeroSource.includes('/docs/getting-started/deploy-docker-image'));
	assert.ok(launchpadHeroSource.includes("data-track='cta_click'"));
	assert.ok(launchpadHeroSource.includes("data-track-label='launchpad_create'"));
	assert.ok(launchpadHeroSource.includes("data-track-label='launchpad_guide'"));

	const launchpadPageSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/launchpad/page.tsx'),
		'utf8',
	);
	assert.ok(launchpadPageSource.includes("calculateZeaburTierCost('lite', 'bja')"));
	assert.ok(launchpadPageSource.includes('unitPricesByRegion.bja.portHour'));
	assert.ok(launchpadPageSource.includes('MONTHLY_HOURS'));
	assert.ok(
		/预估 \$\{formatCny\(launchpadStartingMonthly\)\}\/月起/.test(launchpadPageSource),
		'launchpad JSON-LD Offer must mark monthly price as estimated',
	);
	assert.equal(
		/price:\s*['"]0['"]/.test(launchpadPageSource),
		false,
		'launchpad JSON-LD Offer must not declare price 0',
	);

	const rustdeskDocSource = await fs.readFile(path.join(repoRoot, 'content/appstore/templates/rustdesk.md'), 'utf8');
	assert.ok(
		rustdeskDocSource.includes('500m') &&
			rustdeskDocSource.includes('128Mi') &&
			rustdeskDocSource.includes('256Mi') &&
			rustdeskDocSource.includes('21118/TCP') &&
			rustdeskDocSource.includes('21119/TCP'),
	);
	assert.equal(rustdeskDocSource.includes('20m'), false, 'rustdesk.md must not state stale 20m CPU limit');
	assert.equal(rustdeskDocSource.includes('24Mi'), false, 'rustdesk.md must not state stale 24Mi memory limit');

	const launchpadCtaSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/launchpad/sections/CTASection.tsx'),
		'utf8',
	);
	assert.ok(launchpadCtaSource.includes("data-track='cta_click'"));
	assert.ok(launchpadCtaSource.includes("data-track-label='launchpad_create'"));
	assert.ok(launchpadCtaSource.includes("data-track-label='launchpad_docs'"));

	const appDetailHeroSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailHero.tsx'),
		'utf8',
	);
	assert.ok(appDetailHeroSource.includes("data-track='template_click'"));
	assert.ok(appDetailHeroSource.includes('data-template-slug={template.templateName}'));
	assert.equal(appDetailHeroSource.includes('data-template-slug={template.slug}'), false);

	const appDetailSidebarSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailSidebar.tsx'),
		'utf8',
	);
	assert.ok(appDetailSidebarSource.includes("data-track='template_click'"));
	assert.ok(appDetailSidebarSource.includes('data-template-slug={template.templateName}'));
	assert.equal(appDetailSidebarSource.includes('data-template-slug={template.slug}'), false);

	const appDetailPageSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/page.tsx'),
		'utf8',
	);
	assert.ok(appDetailPageSource.includes('isRemoteDesktopTemplateSlug(template.slug)'));
	assert.ok(appDetailPageSource.includes("calculateRemoteDesktopCost('rustdesk-relay', 'bja')"));
	assert.ok(appDetailPageSource.includes("calculateRemoteDesktopCost('crossdesk-server', 'bja')"));
	assert.ok(appDetailPageSource.includes("getNetworkPricePerGiB('bja')"));
	assert.ok(appDetailPageSource.includes('REMOTE_SELF_HOSTED_PATH'));
	assert.ok(appDetailPageSource.includes('UU_REMOTE_ALTERNATIVE_PATH'));
	assert.ok(appDetailPageSource.includes('端口预估 {monthlyPrice}'));
	for (const forbiddenLiteral of [
		'20.93',
		'22.26',
		'30.72',
		'37.28',
		'0.80',
		'北京区按上限含 4 端口',
		'北京区按上限含 6 端口',
	]) {
		assert.equal(
			appDetailPageSource.includes(forbiddenLiteral),
			false,
			`app-store/[slug]/page.tsx must not hardcode price or preset literal: ${forbiddenLiteral}`,
		);
	}

	const downloadContentSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'),
		'utf8',
	);
	assert.ok(downloadContentSource.includes("calculateTierCost('astrbot-basic', 'bja')"));
	assert.ok(
		/预估\s+\{formatCny\(astrbotBasicBja\.dailyAverage\)\}\s*\/天起/.test(downloadContentSource),
		'DownloadContent banner must derive daily estimate from SSOT',
	);
	assert.ok(
		/预估 ¥\$\{price\} \/ 月/.test(downloadContentSource),
		'DownloadContent comparison bar must mark Sealos price as estimated',
	);
	assert.equal(downloadContentSource.includes('0.33'), false, 'DownloadContent must not hardcode stale ¥0.33/day');
});
