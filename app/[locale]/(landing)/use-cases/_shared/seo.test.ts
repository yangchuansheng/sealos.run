import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ASTRBOT_BASIC_BJA_COST, DAFEIYU_CREDIT_CNY } from '../../../../../libs/pricing/deepseek-harness.ts';
import { calculateZeaburTierCost } from '../../../../../libs/pricing/migrate-from-zeabur.ts';
import {
	buildComputeCostComparison,
	formatCny,
	MONTHLY_HOURS,
	unitPricesByRegion,
} from '../../../../../libs/pricing/payg-prices.ts';
import { SITE_URL } from '../../../../../libs/seo/site.ts';
import { buildSitemapEntries } from '../../../../../libs/seo/sitemap.ts';
import { registerTsxTestHooks } from '../../../../../scripts/register-tsx-hooks.ts';

const repoRoot = path.resolve(import.meta.dirname, '../../../../..');

test('DesktopDownloadLinks server-renders tracked installers only on desktop', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true });
	t.after(() => tsxHooks.deregister());
	const { DesktopDownloadLinks } = await import('./DesktopDownloadLinks.tsx');
	const sampleDownloads = {
		macArm64: 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.15/Sealos-0.10.15-mac-arm64.dmg',
		macX64: 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.15/Sealos-0.10.15-mac-x64.dmg',
		windows: 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.15/Sealos-0.10.15-win-x64.exe',
	};
	const html = renderToStaticMarkup(
		React.createElement(DesktopDownloadLinks, {
			downloads: sampleDownloads,
			templateSlug: 'rustdesk',
			trackLabelPrefix: 'remote_self_hosted_hero_download',
		}),
	);

	assert.ok(html.includes('hidden flex-wrap items-center gap-2 lg:flex'));
	assert.equal((html.match(/data-desktop-download=""/g) ?? []).length, 3);
	for (const href of Object.values(sampleDownloads)) {
		assert.ok(html.includes(`href="${href}"`));
		assert.ok(html.includes('download=""'));
	}
	for (const suffix of ['mac_arm64', 'mac_x64', 'windows']) {
		const anchor = html.match(
			new RegExp(`<a[^>]*data-track-label="remote_self_hosted_hero_download_${suffix}"[^>]*>`),
		)?.[0];
		assert.ok(anchor?.includes('data-template-slug="rustdesk"'));
	}

	for (const props of [
		{ downloads: sampleDownloads, downloadsEnabled: false, trackLabelPrefix: 'hidden' },
		{ downloads: {}, trackLabelPrefix: 'empty' },
	]) {
		assert.equal(renderToStaticMarkup(React.createElement(DesktopDownloadLinks, props)), '');
	}
});

test('use-case estimator summaries keep the full first-download reward eligibility copy', async () => {
	const [deepseekEstimator, zeaburEstimator, zeaburAlternativeConfig] = await Promise.all([
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/use-cases/deepseek-harness/components/CostEstimatorClient.tsx'),
			'utf8',
		),
		fs.readFile(
			path.join(
				repoRoot,
				'app/[locale]/(landing)/use-cases/migrate-from-zeabur/components/CostEstimatorClient.tsx',
			),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/zeabur-alternative/utils/config.ts'), 'utf8'),
	]);

	for (const [label, source] of [
		['DeepSeek estimator', deepseekEstimator],
		['Zeabur migration estimator', zeaburEstimator],
	] as const) {
		assert.equal(source.includes('实名赠'), false, `${label} must not shorten the reward eligibility wording`);
		assert.equal(source.includes('首登 ¥'), false, `${label} must not shorten the reward label to 首登`);
		assert.equal(source.includes('首登送'), false, `${label} must not shorten the reward label to 首登送`);
		assert.equal(source.includes('体验金'), false, `${label} must call the reward a balance, not 体验金`);
		assert.ok(
			(source.match(/首次下载登录并完成实名，赠/g) ?? []).length >= 2,
			`${label} must render the full reward wording in both the heading and summary`,
		);
	}
	assert.equal(
		zeaburAlternativeConfig.includes('首登送'),
		false,
		'Zeabur alternative comparison must use the full reward eligibility wording',
	);
	assert.equal(
		zeaburAlternativeConfig.includes('体验金'),
		false,
		'Zeabur alternative comparison must call the reward a balance, not 体验金',
	);
});

test('PR-C primary CTAs use black across blog, compare, and use-case entry points', async () => {
	const sources = await Promise.all(
		(
			[
				['blog index CTA', 'app/[locale]/(landing)/blog/sections/CTABannerSection.tsx'],
				['blog mobile sticky CTA', 'app/[locale]/(landing)/blog/[slug]/components/BlogMobileStickyBar.tsx'],
				['blog conversion CTA', 'app/[locale]/(landing)/blog/[slug]/components/BlogConversionWidgets.tsx'],
				['blog cluster banner CTA', 'app/[locale]/(landing)/blog/[slug]/components/DafeiyuClusterBanner.tsx'],
				['docs conversion CTA', 'app/[locale]/docs/components/DocsConversionCta.tsx'],
				['shared desktop conversion CTA', 'libs/components/DesktopConversionCta.tsx'],
				['compare hub CTA', 'app/[locale]/(landing)/compare/page.tsx'],
				['use-cases index CTA', 'app/[locale]/(landing)/use-cases/page.tsx'],
				['topic bottom CTA', 'app/[locale]/(landing)/use-cases/_shared/TopicBottomCtaSection.tsx'],
				['topic comparison CTA', 'app/[locale]/(landing)/use-cases/_shared/TopicComparisonSection.tsx'],
				[
					'DeepSeek hero CTA',
					'app/[locale]/(landing)/use-cases/deepseek-harness/components/HeroActionClient.tsx',
				],
				[
					'DeepSeek bottom CTA',
					'app/[locale]/(landing)/use-cases/deepseek-harness/sections/FaqAndCtaSection.tsx',
				],
				[
					'Zeabur hero CTA',
					'app/[locale]/(landing)/use-cases/migrate-from-zeabur/components/HeroActionClient.tsx',
				],
				[
					'Zeabur bottom CTA',
					'app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/FaqAndCtaSection.tsx',
				],
			] as const
		).map(async ([label, file]) => [label, await fs.readFile(path.join(repoRoot, file), 'utf8')] as const),
	);

	for (const [label, source] of sources) {
		assert.ok(source.includes('bg-[#171717]'), `${label} must use the black base color`);
		assert.equal(source.includes('bg-[#005bff] px-'), false, `${label} must not use a solid blue fill`);
		assert.equal(
			source.includes('bg-brand hover:bg-brand-hover'),
			false,
			`${label} must not use the blue brand fill`,
		);
		assert.equal(
			source.includes('shadow-[0_2px_10px_-2px_rgba(0,91,255') ||
				source.includes('shadow-[0_2px_12px_-2px_rgba(0,91,255'),
			false,
			`${label} must not use a blue glow shadow`,
		);
	}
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

test('ad use-case routes are registered in sitemap, llms.txt, and USE_CASE_CARDS with SSOT prices and disclaimers', async (t) => {
	const tsxHooks = registerTsxTestHooks();
	t.after(() => tsxHooks.deregister());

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

test('TopicPricingSection renders EstimatePriceBadge with AA contrast, structured monthly prices, and estimated daily rates across all real topic configs', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true });
	t.after(() => tsxHooks.deregister());

	const { TopicPricingSection } = await import('./TopicPricingSection.tsx');
	const { ZEABUR_ALTERNATIVE_PAGE_CONFIG } = await import('../zeabur-alternative/utils/config.ts');
	const { REMOTE_SELF_HOSTED_PAGE_CONFIG } = await import('../remote-self-hosted/utils/config.ts');
	const { UU_REMOTE_ALTERNATIVE_PAGE_CONFIG } = await import('../uu-remote-alternative/utils/config.ts');

	for (const { name, config } of [
		{ name: 'zeabur-alternative', config: ZEABUR_ALTERNATIVE_PAGE_CONFIG.pricing },
		{ name: 'remote-self-hosted', config: REMOTE_SELF_HOSTED_PAGE_CONFIG.pricing },
		{ name: 'uu-remote-alternative', config: UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.pricing },
	]) {
		const html = renderToStaticMarkup(React.createElement(TopicPricingSection, { config }));
		const badgeMatches = html.match(/<span data-slot="badge"[^>]*>预估价<\/span>/g) ?? [];
		assert.equal(
			badgeMatches.length,
			config.cards.length,
			`${name} must render one EstimatePriceBadge per pricing card`,
		);
		for (const badgeHtml of badgeMatches) {
			assert.ok(
				badgeHtml.includes('text-zinc-600'),
				`${name} EstimatePriceBadge must preserve text-zinc-600 for WCAG AA contrast on bg-zinc-100`,
			);
			assert.equal(
				badgeHtml.includes('text-zinc-500'),
				false,
				`${name} EstimatePriceBadge must not drop contrast to text-zinc-500`,
			);
		}
		for (const card of config.cards) {
			const expectedMonthly = `${formatCny(card.monthlyAmountCny)}/月起`;
			const expectedDaily = `预估 ${formatCny(card.dailyAmountCny)} / 天`;
			const escapedMonthly = expectedMonthly.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			assert.ok(
				new RegExp(`data-slot="badge"[^>]*>预估价</span><span[^>]*>${escapedMonthly}</span>`).test(html),
				`${name} must render EstimatePriceBadge immediately before exact headline price ${expectedMonthly}`,
			);
			assert.ok(html.includes(`>${expectedDaily}</span>`), `${name} rendered HTML must include ${expectedDaily}`);
		}
	}
});

test('registerTsxTestHooks resolves index.tsx, .js->.ts, percent-encoded paths, CSS proxy symbols, and avoids cache poisoning after deregister', async (t) => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tsx-hooks-test-'));
	t.after(() => fs.rm(tmpDir, { recursive: true, force: true }));

	await fs.mkdir(path.join(tmpDir, 'dir-comp'));
	await fs.writeFile(
		path.join(tmpDir, 'dir-comp', 'index.tsx'),
		"export type DirMarker = 'dir-index-tsx';\nexport const DIR_MARKER: DirMarker = 'dir-index-tsx';\n",
	);
	await fs.writeFile(path.join(tmpDir, 'helper.ts'), 'export const ANSWER = 42;\n');
	await fs.writeFile(path.join(tmpDir, 'my helper.ts'), "export const ENCODED_VALUE = 'decoded-space';\n");
	await fs.writeFile(path.join(tmpDir, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" />\n');
	await fs.writeFile(path.join(tmpDir, 'box.module.css'), '.card { color: red; }\n');
	await fs.writeFile(
		path.join(tmpDir, 'entry.ts'),
		[
			"import { DIR_MARKER } from './dir-comp';",
			"import { ANSWER } from './helper.js';",
			"import { ENCODED_VALUE } from './my%20helper.js';",
			"import icon from './icon.svg';",
			"import styles from './box.module.css';",
			'export { ANSWER, DIR_MARKER, ENCODED_VALUE, icon, styles };',
		].join('\n'),
	);

	const canonicalNavUrl = pathToFileURL(path.join(repoRoot, 'libs/i18n/navigation.ts')).href;
	const canonicalSvgUrl = pathToFileURL(path.join(tmpDir, 'icon.svg')).href;
	const canonicalCssUrl = pathToFileURL(path.join(tmpDir, 'box.module.css')).href;

	let stubNav: Record<string, unknown>;
	const firstHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	try {
		const mod = await import(pathToFileURL(path.join(tmpDir, 'entry.ts')).href);
		assert.equal(mod.ANSWER, 42);
		assert.equal(mod.DIR_MARKER, 'dir-index-tsx');
		assert.equal(mod.ENCODED_VALUE, 'decoded-space');
		assert.equal(mod.icon.src, 'data:image/svg+xml,');
		assert.equal(mod.styles.card, 'card');
		assert.equal(mod.styles[Symbol.toPrimitive], undefined);
		assert.equal(mod.styles[Symbol.toStringTag], undefined);
		assert.equal(Object.prototype.toString.call(mod.styles), '[object Object]');
		assert.equal(String(mod.styles), '[object Object]');
		assert.equal(`${mod.styles}`, '[object Object]');

		stubNav = await import(canonicalNavUrl);
		assert.equal(typeof stubNav['Link'], 'function');
		assert.equal('redirect' in stubNav, false);
		const linkHtml = renderToStaticMarkup(
			React.createElement(
				stubNav['Link'] as React.ComponentType<{ href: string; children?: React.ReactNode }>,
				{ href: '/docs' },
				'Docs',
			),
		);
		assert.equal(linkHtml, '<a href="/docs">Docs</a>');

		const queriedBadgeSpecifier = './EstimatePriceBadge.tsx?case=1';
		const { EstimatePriceBadge } = await import(queriedBadgeSpecifier);
		const badgeHtml = renderToStaticMarkup(React.createElement(EstimatePriceBadge));
		assert.ok(badgeHtml.includes('>预估价<'), `queried .tsx import must transpile JSX, got: ${badgeHtml}`);
	} finally {
		firstHooks.deregister();
	}

	const secondHooks = registerTsxTestHooks();
	t.after(() => secondHooks.deregister());
	await assert.rejects(
		() => import(canonicalSvgUrl),
		'deregistered SVG stub must not poison the canonical file:// URL cache',
	);
	await assert.rejects(
		() => import(canonicalCssUrl),
		'deregistered CSS stub must not poison the canonical file:// URL cache',
	);
	let postDeregisterNav: Record<string, unknown> | null = null;
	try {
		postDeregisterNav = await import(canonicalNavUrl);
	} catch {
		postDeregisterNav = null;
	}
	assert.notEqual(
		postDeregisterNav,
		stubNav,
		'deregistered navigation stub must not poison the canonical file:// URL cache of libs/i18n/navigation.ts',
	);
	if (postDeregisterNav !== null) {
		assert.equal(
			typeof postDeregisterNav['redirect'],
			'function',
			'real libs/i18n/navigation.ts module must expose redirect instead of the stub',
		);
	}
});

test('existing 4 ad landing pages implement hero refinements, SSOT pricing, and funnel tracking contracts', async () => {
	const zeaburHeroSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/HeroSection.tsx'),
		'utf8',
	);
	assert.equal(zeaburHeroSource.includes('ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL'), false);
	assert.ok(zeaburHeroSource.includes('2026 年 12 月 31 日'));
	assert.ok(zeaburHeroSource.includes("href='#faq'"));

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
	assert.equal(zeaburFaqCtaSource.includes('ZEABUR_WORKORDER_URL'), false);
	assert.equal(zeaburFaqCtaSource.includes('cloud.sealos.run'), false);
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
	assert.ok(launchpadHeroSource.includes('/downloads?from=/products/launchpad'));
	assert.ok(launchpadHeroSource.includes("data-track='cta_click'"));
	assert.ok(launchpadHeroSource.includes("data-track-label='launchpad_hero_download'"));
	assert.ok(launchpadHeroSource.includes("data-track-label='launchpad_guide'"));

	const launchpadPageSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/launchpad/page.tsx'),
		'utf8',
	);
	assert.ok(launchpadPageSource.includes("calculateZeaburTierCost('lite', 'bja')"));
	assert.ok(launchpadPageSource.includes('unitPricesByRegion.bja.portHour'));
	assert.ok(launchpadPageSource.includes('MONTHLY_HOURS'));
	assert.ok(
		launchpadPageSource.includes('formatEstimatedMonthlyPrice(launchpadStartingMonthly)'),
		'launchpad JSON-LD Offer must reuse formatEstimatedMonthlyPrice',
	);
	assert.ok(
		launchpadPageSource.includes("'@type': 'UnitPriceSpecification'") &&
			launchpadPageSource.includes('minPrice: launchpadStartingMonthly.toFixed(2)') &&
			launchpadPageSource.includes("unitCode: 'MON'"),
		'launchpad JSON-LD Offer must publish variable starting estimate via UnitPriceSpecification.minPrice',
	);
	assert.equal(
		/\bprice:\s*/.test(launchpadPageSource),
		false,
		'launchpad JSON-LD Offer must not declare a fixed numeric Offer.price',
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
	assert.ok(launchpadCtaSource.includes('/downloads?from=/products/launchpad'));
	assert.ok(launchpadCtaSource.includes("data-track='cta_click'"));
	assert.ok(launchpadCtaSource.includes("data-track-label='launchpad_bottom_download'"));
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
	assert.ok(downloadContentSource.includes('<DownloadDeepseekBanner />'));
	assert.ok(downloadContentSource.includes('<DownloadCostComparisonCard />'));
	assert.equal(
		downloadContentSource.includes('calculateTierCost('),
		false,
		'DownloadContent must reuse ASTRBOT_BASIC_BJA_COST instead of recomputing calculateTierCost',
	);
});

test('DownloadContent pricing blocks render SSOT daily/monthly estimates, comparison bars, and guard non-savings regions', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const { DownloadCostComparisonCard, DownloadDeepseekBanner } = await import(
		'../../downloads/components/DownloadPricingBlocks.tsx'
	);
	const { DOWNLOAD_4C16G_COST_COMPARISON, DOWNLOAD_4C16G_VENDOR_A_MONTHLY, DOWNLOAD_4C16G_VENDOR_B_MONTHLY } =
		await import('../../downloads/utils/download.config.tsx');

	const bannerHtml = renderToStaticMarkup(React.createElement(DownloadDeepseekBanner));
	const expectedDailyBadge = `首次下载登录并完成实名，赠 ¥${DAFEIYU_CREDIT_CNY} 余额 · 北京区预估 ${formatCny(ASTRBOT_BASIC_BJA_COST.dailyAverage)}/天起`;
	assert.ok(
		bannerHtml.includes(expectedDailyBadge),
		`DownloadDeepseekBanner must render computed dailyAverage "${expectedDailyBadge}", got: ${bannerHtml}`,
	);
	assert.ok(
		bannerHtml.includes('href="/use-cases/deepseek-harness"'),
		'DownloadDeepseekBanner CTA must link to /use-cases/deepseek-harness',
	);

	const expectedHzh4c16g = Math.round(
		MONTHLY_HOURS * (4 * unitPricesByRegion.hzh.cpuCoreHour + 16 * unitPricesByRegion.hzh.memoryGiBHour),
	);
	const expectedMinSavings = Math.floor(
		((DOWNLOAD_4C16G_VENDOR_B_MONTHLY - expectedHzh4c16g) / DOWNLOAD_4C16G_VENDOR_B_MONTHLY) * 100,
	);
	assert.equal(DOWNLOAD_4C16G_COST_COMPARISON.sealosMonthly, expectedHzh4c16g);
	assert.equal(DOWNLOAD_4C16G_COST_COMPARISON.minSavingsPercent, expectedMinSavings);

	const cardHtml = renderToStaticMarkup(React.createElement(DownloadCostComparisonCard));
	assert.ok(cardHtml.includes(`资源成本省 ${expectedMinSavings}%+`), 'card badge must render computed savings %');
	assert.ok(
		cardHtml.includes(`杭州区按量计费预估仅需 <strong>¥${expectedHzh4c16g}/月</strong>`),
		'card copy must render computed HZH 4C16G monthly estimate',
	);
	assert.ok(cardHtml.includes('纯 CPU 与内存，不含存储与端口'));
	assert.ok(cardHtml.includes(`比云厂商包月便宜约 ${expectedMinSavings}%`));
	assert.ok(
		cardHtml.includes(`<span>Sealos · 按量计费</span><span>预估 ¥${expectedHzh4c16g} / 月</span>`),
		'comparison bar label must render 预估 qualifier before Sealos monthly estimate',
	);
	assert.ok(
		cardHtml.includes(`<span>某云厂商 A · 包月</span><span>¥${DOWNLOAD_4C16G_VENDOR_A_MONTHLY} / 月</span>`),
		'comparison bar must render vendor A benchmark',
	);
	assert.ok(
		cardHtml.includes(`<span>某云厂商 B · 包月</span><span>¥${DOWNLOAD_4C16G_VENDOR_B_MONTHLY} / 月</span>`),
		'comparison bar must render vendor B benchmark',
	);
	assert.ok(
		cardHtml.includes(`style="width:${(expectedHzh4c16g / DOWNLOAD_4C16G_COST_COMPARISON.maxPrice) * 100}%"`),
		'Sealos comparison bar width must match computed ratio against maxPrice',
	);

	const sgpComparison = buildComputeCostComparison({
		regionId: 'sgp',
		cpuCores: 4,
		memoryGiB: 16,
		sealosLabel: 'Sealos · 按量计费',
		benchmarks: [
			{ label: '某云厂商 A · 包月', monthlyPrice: DOWNLOAD_4C16G_VENDOR_A_MONTHLY },
			{ label: '某云厂商 B · 包月', monthlyPrice: DOWNLOAD_4C16G_VENDOR_B_MONTHLY },
		],
	});
	assert.equal(sgpComparison.minSavingsPercent, null);
	const sgpCardHtml = renderToStaticMarkup(
		React.createElement(DownloadCostComparisonCard, { comparison: sgpComparison }),
	);
	assert.equal(sgpCardHtml.includes('省 -'), false, 'must not render negative savings badge');
	assert.equal(sgpCardHtml.includes('便宜约 -'), false, 'must not render negative savings copy');
	assert.equal(sgpCardHtml.includes('NaN%'), false, 'must not render NaN bar width');
	assert.ok(sgpCardHtml.includes('按量计费成本对比'));
	assert.ok(sgpCardHtml.includes(`预估 ¥${sgpComparison.sealosMonthly} / 月`));
});
