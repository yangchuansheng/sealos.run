import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { formatCny } from '../../../../../libs/pricing/migrate-from-zeabur.ts';
import { calculateRemoteDesktopCost, getNetworkPricePerGiB } from '../../../../../libs/pricing/remote-desktop.ts';
import { UU_REMOTE_ALTERNATIVE_CANONICAL_URL } from '../../../../../libs/seo/ad-use-cases.ts';
import { DEFAULT_OG_IMAGE, SITE_URL } from '../../../../../libs/seo/site.ts';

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

test('uu-remote-alternative derives prices from SSOT without hardcoded literals and satisfies SEO, disclaimer, and comparison contracts', async () => {
	const {
		UU_REMOTE_ALTERNATIVE_META,
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG,
		buildUuRemoteAlternativeJsonLd,
		buildUuRemoteAlternativeMetadata,
	} = await import('./utils/config.ts');

	const rustdeskBja = calculateRemoteDesktopCost('rustdesk-relay', 'bja');
	const crossdeskBja = calculateRemoteDesktopCost('crossdesk-server', 'bja');
	const rustdeskPrice = formatCny(rustdeskBja.monthlyTotal);
	const crossdeskPrice = formatCny(crossdeskBja.monthlyTotal);
	const trafficPrice = formatCny(getNetworkPricePerGiB('bja'));

	const minMonthly = formatCny(Math.min(rustdeskBja.monthlyTotal, crossdeskBja.monthlyTotal));
	const maxMonthly = formatCny(Math.max(rustdeskBja.monthlyTotal, crossdeskBja.monthlyTotal));
	const minPorts = Math.min(rustdeskBja.preset.ports, crossdeskBja.preset.ports);
	const maxPorts = Math.max(rustdeskBja.preset.ports, crossdeskBja.preset.ports);
	const expectedPortsRange = minPorts === maxPorts ? `${minPorts}` : `${minPorts}–${maxPorts}`;

	assert.ok(UU_REMOTE_ALTERNATIVE_META.title.includes('RustDesk'));
	assert.ok(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.hero.rewardBadge.includes(`预估 ${minMonthly}–${maxMonthly}/月起`));
	assert.ok(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.hero.rewardBadge.includes(`含 ${expectedPortsRange} 端口`));
	assert.ok(
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.pricing.cards.some((card) => card.monthlyPrice === `${rustdeskPrice}/月起`),
		'pricing cards must show computed rustdesk monthly price with /月起 suffix',
	);
	assert.ok(
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.pricing.cards.some((card) => card.monthlyPrice === `${crossdeskPrice}/月起`),
		'pricing cards must show computed crossdesk monthly price with /月起 suffix',
	);
	assert.ok(
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.pricing.cards.every((card) =>
			card.breakdown.every((row) => !row.value.includes('/月') || row.value.includes('预估')),
		),
		'monthly pricing breakdown items must explicitly mark estimated prices',
	);
	assert.ok(
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.pricing.footnote?.includes('预估'),
		'pricing footnote must clarify estimated billing',
	);
	assert.ok(
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.pricing.trafficNote?.includes(trafficPrice),
		'pricing trafficNote must show computed GiB traffic rate',
	);

	const configSource = await fs.readFile(path.join(import.meta.dirname, 'utils/config.ts'), 'utf8');
	for (const forbiddenLiteral of [
		'20.93',
		'22.26',
		'30.72',
		'37.28',
		'20.16',
		'30.24',
		'10.56',
		'0.77',
		'2.10',
		'7.04',
		'0.70',
		'0.74',
		'1.02',
		'1.24',
		'0.80',
		'北京区',
		'北京可用区',
		'4 端口',
		'4 个公网',
		'6 端口',
		'6 个公网',
		'1Gi 持久卷',
		'1Gi 存储',
	]) {
		assert.equal(
			configSource.includes(forbiddenLiteral),
			false,
			`uu-remote-alternative config.ts must not contain hardcoded price or preset literal: ${forbiddenLiteral}`,
		);
	}
	const cellText = (cell: string | { text: string; tone?: 'positive' | 'neutral' } | undefined) =>
		typeof cell === 'string' ? cell : (cell?.text ?? '');
	assert.ok(
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.comparison?.table.rows.some(
			(row) => cellText(row.cells[0]).includes('256Mi 持久卷') && cellText(row.cells[1]).includes('1Gi 持久卷'),
		),
		'comparison table must show 256Mi for RustDesk and 1Gi for CrossDesk from presets',
	);
	const webAdminRow = UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.comparison?.table.rows.find(
		(row) => row.dimension === 'Web 管理后台',
	);
	assert.ok(
		webAdminRow &&
			typeof webAdminRow.cells[0] === 'object' &&
			webAdminRow.cells[0] !== null &&
			webAdminRow.cells[0].tone === 'neutral',
		'RustDesk Web 管理后台 absence cell must use neutral tone instead of positive checkmark',
	);
	for (const internalJargon of ['广告落地页', '观察阶段', '文案替换表', '兜底', 'NodePort', 'limits', '（bja）']) {
		assert.equal(configSource.includes(internalJargon), false, `must not leak internal term: ${internalJargon}`);
		assert.equal(
			JSON.stringify(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG).includes(internalJargon),
			false,
			`rendered copy must not leak internal term: ${internalJargon}`,
		);
	}

	assert.ok(
		UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.bottomCta.disclaimer.includes(
			'与 UU 远程、RustDesk、CrossDesk 官方均无隶属关系',
		),
	);

	const comparison = UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.comparison;
	assert.ok(comparison);
	assert.equal(comparison.id, 'comparison');
	assert.equal(comparison.cards?.length, 2);
	const rustdeskCard = comparison.cards?.find((card) => card.id === 'rustdesk');
	const crossdeskCard = comparison.cards?.find((card) => card.id === 'crossdesk');
	assert.ok(rustdeskCard);
	assert.ok(crossdeskCard);
	assert.equal(rustdeskCard.primaryCta.trackEvent, 'template_click');
	assert.equal(rustdeskCard.primaryCta.templateSlug, 'rustdesk');
	assert.equal(rustdeskCard.secondaryCta.href, '/products/app-store/rustdesk');
	assert.equal(crossdeskCard.primaryCta.trackEvent, 'template_click');
	assert.equal(crossdeskCard.primaryCta.templateSlug, 'crossdesk');
	assert.equal(crossdeskCard.secondaryCta.href, '/products/app-store/crossdesk');
	assert.equal(comparison.table.rows.length, 6);

	assert.equal(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.bottomCta.primaryCta.trackEvent, 'template_click');
	assert.equal(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.bottomCta.primaryCta.templateSlug, 'rustdesk');
	assert.equal(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.bottomCta.secondaryCta.trackEvent, 'template_click');
	assert.equal(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.bottomCta.secondaryCta.templateSlug, 'crossdesk');

	assert.equal(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.checklist.items.length, 6);
	assert.equal(UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.faq.items.length, 4);

	const jsonLd = buildUuRemoteAlternativeJsonLd();
	const graph = jsonLd['@graph'];
	const organization = graph.find((node: { '@type': string }) => node['@type'] === 'Organization');
	const webPage = graph.find((node: { '@type': string }) => node['@type'] === 'WebPage');
	const breadcrumb = graph.find((node: { '@type': string }) => node['@type'] === 'BreadcrumbList');
	const faqPage = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
	assert.ok(
		organization && 'logo' in organization && organization.logo === `${SITE_URL}/favicon/favicon-96x96.png`,
		'Organization JSON-LD must include canonical logo',
	);
	assert.ok(webPage && 'url' in webPage && webPage.url === UU_REMOTE_ALTERNATIVE_CANONICAL_URL);
	assert.ok(
		webPage &&
			'disambiguatingDescription' in webPage &&
			webPage.disambiguatingDescription === UU_REMOTE_ALTERNATIVE_PAGE_CONFIG.bottomCta.disclaimer,
		'WebPage JSON-LD must carry the third-party non-affiliation disclaimer',
	);
	assert.ok(JSON.stringify(jsonLd).includes('无隶属关系'), 'Serialized JSON-LD must include disclaimer');
	assert.ok(breadcrumb && 'itemListElement' in breadcrumb && breadcrumb.itemListElement?.length === 3);
	assert.ok(faqPage && 'mainEntity' in faqPage && faqPage.mainEntity?.length === 4);

	const zhMetadata = buildUuRemoteAlternativeMetadata(true);
	const nonZhMetadata = buildUuRemoteAlternativeMetadata(false);
	assert.deepEqual(zhMetadata.openGraph?.images, [DEFAULT_OG_IMAGE]);
	assert.equal(typeof zhMetadata.robots === 'object' && zhMetadata.robots !== null && zhMetadata.robots.index, true);
	assert.equal(
		typeof nonZhMetadata.robots === 'object' && nonZhMetadata.robots !== null && nonZhMetadata.robots.index,
		false,
	);

	const pageSource = await fs.readFile(path.join(import.meta.dirname, 'page.tsx'), 'utf8');
	assert.ok(pageSource.includes('serializeJsonLd(jsonLd)'));
	assert.ok(pageSource.includes("isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh'"));
	assert.ok(pageSource.includes('buildUuRemoteAlternativeMetadata(isIndexableLocale)'));
	assert.ok(/\{isZh\s*&&\s*\([\s\S]*application\/ld\+json/.test(pageSource));
});
