import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { formatCny } from '../../../../../libs/pricing/migrate-from-zeabur.ts';
import { calculateRemoteDesktopCost, getNetworkPricePerGiB } from '../../../../../libs/pricing/remote-desktop.ts';
import { REMOTE_SELF_HOSTED_CANONICAL_URL } from '../../../../../libs/seo/ad-use-cases.ts';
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

test('remote-self-hosted derives prices from SSOT without hardcoded literals and satisfies SEO, disclaimer, and tracking contracts', async () => {
	const {
		REMOTE_SELF_HOSTED_META,
		REMOTE_SELF_HOSTED_PAGE_CONFIG,
		buildRemoteSelfHostedJsonLd,
		buildRemoteSelfHostedMetadata,
	} = await import('./utils/config.ts');

	const rustdeskBja = calculateRemoteDesktopCost('rustdesk-relay', 'bja');
	const rustdeskPrice = formatCny(rustdeskBja.monthlyTotal);
	const trafficPrice = formatCny(getNetworkPricePerGiB('bja'));

	assert.ok(REMOTE_SELF_HOSTED_META.description.includes(`预估 ${rustdeskPrice}/月起`));
	assert.ok(REMOTE_SELF_HOSTED_PAGE_CONFIG.hero.rewardBadge.includes(`预估 ${rustdeskPrice}/月起`));
	assert.ok(
		REMOTE_SELF_HOSTED_PAGE_CONFIG.pricing.cards.some((card) => card.monthlyPrice === `${rustdeskPrice}/月起`),
		'pricing card must show computed rustdesk monthly price with /月起 suffix',
	);
	assert.ok(
		REMOTE_SELF_HOSTED_PAGE_CONFIG.pricing.cards.every((card) =>
			card.breakdown.every((row) => !row.value.includes('/月') || row.value.includes('预估')),
		),
		'monthly pricing breakdown items must explicitly mark estimated prices',
	);
	assert.ok(
		REMOTE_SELF_HOSTED_PAGE_CONFIG.pricing.footnote?.includes('预估'),
		'pricing footnote must clarify estimated billing',
	);
	assert.ok(
		REMOTE_SELF_HOSTED_PAGE_CONFIG.pricing.trafficNote?.includes(trafficPrice),
		'pricing trafficNote must show computed GiB traffic rate',
	);

	const configSource = await fs.readFile(path.join(import.meta.dirname, 'utils/config.ts'), 'utf8');
	for (const forbiddenLiteral of [
		'20.93',
		'22.26',
		'37.28',
		'20.16',
		'30.24',
		'0.77',
		'2.10',
		'7.04',
		'0.70',
		'0.74',
		'1.24',
		'0.80',
		'北京区',
		'北京可用区',
		'4 端口',
		'4 个公网',
		'6 端口',
		'6 个公网',
		'4 个分配端口',
		'1Gi 持久卷',
		'256Mi 持久卷',
		'一键升级',
	]) {
		assert.equal(
			configSource.includes(forbiddenLiteral),
			false,
			`remote-self-hosted config.ts must not contain hardcoded or unverified literal: ${forbiddenLiteral}`,
		);
	}
	assert.ok(
		REMOTE_SELF_HOSTED_PAGE_CONFIG.pricing.footnote?.includes(rustdeskBja.preset.storageLabel),
		'pricing footnote must interpolate rustdesk storage label from preset',
	);
	assert.equal(
		REMOTE_SELF_HOSTED_PAGE_CONFIG.pricing.footnote?.includes('1Gi 持久卷'),
		false,
		'pricing footnote must not claim stale 1Gi storage for RustDesk',
	);
	for (const internalJargon of [
		'广告落地页',
		'观察阶段',
		'文案替换表',
		'兜底',
		'NodePort',
		'StatefulSet',
		'limits',
		'Pod ',
		'（bja）',
	]) {
		assert.equal(configSource.includes(internalJargon), false, `must not leak internal term: ${internalJargon}`);
		assert.equal(
			JSON.stringify(REMOTE_SELF_HOSTED_PAGE_CONFIG).includes(internalJargon),
			false,
			`rendered copy must not leak internal term: ${internalJargon}`,
		);
	}

	const expectedTemplateUrl = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk';
	assert.ok(REMOTE_SELF_HOSTED_PAGE_CONFIG.bottomCta.disclaimer.includes('与 RustDesk 官方无隶属关系'));
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.hero.primaryCta.href, expectedTemplateUrl);
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.hero.primaryCta.trackEvent, 'template_click');
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.hero.primaryCta.templateSlug, 'rustdesk');
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.hero.secondaryCta.href, '/products/app-store/rustdesk');
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.hero.secondaryCta.trackEvent, 'cta_click');
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.bottomCta.primaryCta.href, expectedTemplateUrl);
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.bottomCta.primaryCta.trackEvent, 'template_click');
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.bottomCta.primaryCta.templateSlug, 'rustdesk');
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.bottomCta.secondaryCta.href, '/use-cases/uu-remote-alternative');
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.bottomCta.secondaryCta.trackEvent, 'cta_click');

	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.checklist.items.length, 6);
	assert.equal(REMOTE_SELF_HOSTED_PAGE_CONFIG.faq.items.length, 4);

	const jsonLd = buildRemoteSelfHostedJsonLd();
	const graph = jsonLd['@graph'];
	const organization = graph.find((node: { '@type': string }) => node['@type'] === 'Organization');
	const webPage = graph.find((node: { '@type': string }) => node['@type'] === 'WebPage');
	const breadcrumb = graph.find((node: { '@type': string }) => node['@type'] === 'BreadcrumbList');
	const faqPage = graph.find((node: { '@type': string }) => node['@type'] === 'FAQPage');
	assert.ok(
		organization && 'logo' in organization && organization.logo === `${SITE_URL}/favicon/favicon-96x96.png`,
		'Organization JSON-LD must include canonical logo',
	);
	assert.ok(webPage && 'url' in webPage && webPage.url === REMOTE_SELF_HOSTED_CANONICAL_URL);
	assert.ok(
		webPage &&
			'disambiguatingDescription' in webPage &&
			webPage.disambiguatingDescription === REMOTE_SELF_HOSTED_PAGE_CONFIG.bottomCta.disclaimer,
		'WebPage JSON-LD must carry the third-party non-affiliation disclaimer',
	);
	assert.ok(JSON.stringify(jsonLd).includes('无隶属关系'), 'Serialized JSON-LD must include disclaimer');
	assert.ok(breadcrumb && 'itemListElement' in breadcrumb && breadcrumb.itemListElement?.length === 3);
	assert.ok(faqPage && 'mainEntity' in faqPage && faqPage.mainEntity?.length === 4);

	const zhMetadata = buildRemoteSelfHostedMetadata(true);
	const nonZhMetadata = buildRemoteSelfHostedMetadata(false);
	assert.deepEqual(zhMetadata.openGraph?.images, [DEFAULT_OG_IMAGE]);
	assert.equal(typeof zhMetadata.robots === 'object' && zhMetadata.robots !== null && zhMetadata.robots.index, true);
	assert.equal(
		typeof nonZhMetadata.robots === 'object' && nonZhMetadata.robots !== null && nonZhMetadata.robots.index,
		false,
	);

	const pageSource = await fs.readFile(path.join(import.meta.dirname, 'page.tsx'), 'utf8');
	assert.ok(pageSource.includes('serializeJsonLd(jsonLd)'));
	assert.ok(pageSource.includes("isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh'"));
	assert.ok(pageSource.includes('buildRemoteSelfHostedMetadata(isIndexableLocale)'));
	assert.ok(/\{isZh\s*&&\s*\([\s\S]*application\/ld\+json/.test(pageSource));
});
