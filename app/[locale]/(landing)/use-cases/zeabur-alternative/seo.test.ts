import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { calculateZeaburTierCost, formatCny } from '../../../../../libs/pricing/migrate-from-zeabur.ts';
import { ZEABUR_ALTERNATIVE_CANONICAL_URL } from '../../../../../libs/seo/ad-use-cases.ts';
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

test('zeabur-alternative derives prices from SSOT without hardcoded literals and satisfies SEO, disclaimer, and tracking contracts', async () => {
	const {
		ZEABUR_ALTERNATIVE_META,
		ZEABUR_ALTERNATIVE_PAGE_CONFIG,
		buildZeaburAlternativeJsonLd,
		buildZeaburAlternativeMetadata,
	} = await import('./utils/config.ts');

	const liteBja = calculateZeaburTierCost('lite', 'bja');
	const fullstackBja = calculateZeaburTierCost('fullstack', 'bja');
	const litePrice = formatCny(liteBja.monthlyTotal);
	const fullstackPrice = formatCny(fullstackBja.monthlyTotal);

	assert.ok(ZEABUR_ALTERNATIVE_META.description.includes(`预估 ${litePrice}/月起`));
	assert.ok(ZEABUR_ALTERNATIVE_PAGE_CONFIG.hero.rewardBadge.includes(`预估 ${litePrice}/月起`));
	assert.ok(
		ZEABUR_ALTERNATIVE_PAGE_CONFIG.pricing.cards.some((card) => card.monthlyPrice === `${litePrice}/月起`),
		'pricing cards must show computed lite monthly price with /月起 suffix',
	);
	assert.ok(
		ZEABUR_ALTERNATIVE_PAGE_CONFIG.pricing.cards.some((card) => card.monthlyPrice === `${fullstackPrice}/月起`),
		'pricing cards must show computed fullstack monthly price with /月起 suffix',
	);
	assert.ok(
		ZEABUR_ALTERNATIVE_PAGE_CONFIG.pricing.cards.every((card) =>
			card.breakdown.every((row) => !row.value.includes('/月') || row.value.includes('预估')),
		),
		'monthly pricing breakdown items must explicitly mark estimated prices',
	);
	assert.ok(
		ZEABUR_ALTERNATIVE_PAGE_CONFIG.pricing.footnote?.includes('预估'),
		'pricing footnote must clarify estimated billing',
	);

	const configSource = await fs.readFile(path.join(import.meta.dirname, 'utils/config.ts'), 'utf8');
	for (const forbiddenLiteral of ['5.95', '26.65', '0.20', '0.89', '300+']) {
		assert.equal(
			configSource.includes(forbiddenLiteral),
			false,
			`zeabur-alternative config.ts must not contain hardcoded or deprecated literal: ${forbiddenLiteral}`,
		);
	}
	for (const internalJargon of ['广告落地页', '观察阶段', '文案替换表', '兜底', '（bja）']) {
		assert.equal(configSource.includes(internalJargon), false, `must not leak internal term: ${internalJargon}`);
		assert.equal(
			JSON.stringify(ZEABUR_ALTERNATIVE_PAGE_CONFIG).includes(internalJargon),
			false,
			`rendered copy must not leak internal term: ${internalJargon}`,
		);
	}

	assert.ok(
		ZEABUR_ALTERNATIVE_PAGE_CONFIG.bottomCta.disclaimer.includes('与 Zeabur、Railway、Render 官方均无隶属关系'),
	);
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.hero.primaryCta.href, '/use-cases/migrate-from-zeabur');
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.hero.primaryCta.trackEvent, 'cta_click');
	assert.equal(
		ZEABUR_ALTERNATIVE_PAGE_CONFIG.hero.secondaryCta.href,
		'https://cloud.sealos.run/?openapp=system-applaunchpad%3F%2Fapp%2Fedit%3F',
	);
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.hero.secondaryCta.trackEvent, 'cta_click');
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.bottomCta.primaryCta.href, '/use-cases/migrate-from-zeabur');
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.bottomCta.primaryCta.trackEvent, 'cta_click');
	assert.equal(
		ZEABUR_ALTERNATIVE_PAGE_CONFIG.bottomCta.secondaryCta.href,
		'https://hzh.sealos.run/?openapp=system-workorder',
	);
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.bottomCta.secondaryCta.trackEvent, 'cta_click');

	assert.ok(ZEABUR_ALTERNATIVE_PAGE_CONFIG.comparison);
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.comparison.table.rows.length, 5);
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.checklist.items.length, 6);
	assert.equal(ZEABUR_ALTERNATIVE_PAGE_CONFIG.faq.items.length, 4);

	const jsonLd = buildZeaburAlternativeJsonLd();
	const graph = jsonLd['@graph'];
	const organization = graph.find((node: { '@type': string }) => node['@type'] === 'Organization');
	const webPage = graph.find((node: { '@type': string }) => node['@type'] === 'WebPage');
	const breadcrumb = graph.find((node: { '@type': string }) => node['@type'] === 'BreadcrumbList');
	const faqPage = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
	assert.ok(
		organization && 'logo' in organization && organization.logo === `${SITE_URL}/favicon/favicon-96x96.png`,
		'Organization JSON-LD must include canonical logo',
	);
	assert.ok(webPage && 'url' in webPage && webPage.url === ZEABUR_ALTERNATIVE_CANONICAL_URL);
	assert.ok(
		webPage &&
			'disambiguatingDescription' in webPage &&
			webPage.disambiguatingDescription === ZEABUR_ALTERNATIVE_PAGE_CONFIG.bottomCta.disclaimer,
		'WebPage JSON-LD must carry the third-party non-affiliation disclaimer',
	);
	assert.ok(JSON.stringify(jsonLd).includes('无隶属关系'), 'Serialized JSON-LD must include disclaimer');
	assert.ok(breadcrumb && 'itemListElement' in breadcrumb && breadcrumb.itemListElement?.length === 3);
	assert.ok(faqPage && 'mainEntity' in faqPage && faqPage.mainEntity?.length === 4);

	const zhMetadata = buildZeaburAlternativeMetadata(true);
	const nonZhMetadata = buildZeaburAlternativeMetadata(false);
	assert.deepEqual(zhMetadata.openGraph?.images, [DEFAULT_OG_IMAGE]);
	assert.equal(typeof zhMetadata.robots === 'object' && zhMetadata.robots !== null && zhMetadata.robots.index, true);
	assert.equal(
		typeof nonZhMetadata.robots === 'object' && nonZhMetadata.robots !== null && nonZhMetadata.robots.index,
		false,
	);

	const pageSource = await fs.readFile(path.join(import.meta.dirname, 'page.tsx'), 'utf8');
	assert.ok(pageSource.includes('serializeJsonLd(jsonLd)'));
	assert.ok(pageSource.includes("isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh'"));
	assert.ok(pageSource.includes('buildZeaburAlternativeMetadata(isIndexableLocale)'));
	assert.ok(/\{isZh\s*&&\s*\([\s\S]*application\/ld\+json/.test(pageSource));
});
