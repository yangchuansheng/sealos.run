import type { Metadata } from 'next';
import { COMPARE_HUB_META, COMPARE_HUB_PATH, COMPARE_VERIFIED_DATE } from '../compare/constants.ts';
import { getCompareHubLastModified } from '../compare/hub.ts';
import { COMPARE_PAGES, getComparePagePath } from '../compare/registry.ts';
import type { ComparePageEntry } from '../compare/types.ts';
import { buildBaiduDateUpdateMeta } from './baidu.ts';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from './site.ts';

export const COMPARE_HUB_CANONICAL_URL = `${SITE_URL}${COMPARE_HUB_PATH}`;

export function buildCompareCanonicalUrl(slug: string): string {
	return `${SITE_URL}${getComparePagePath(slug)}`;
}

export function buildCompareHubMetadata(isIndexableLocale: boolean): Metadata {
	const dateUpdateMeta = buildBaiduDateUpdateMeta(getCompareHubLastModified(COMPARE_PAGES));
	return {
		metadataBase: new URL(SITE_URL),
		title: COMPARE_HUB_META.title,
		description: COMPARE_HUB_META.description,
		keywords: [...COMPARE_HUB_META.keywords],
		alternates: {
			canonical: COMPARE_HUB_PATH,
			languages: {
				'zh-CN': COMPARE_HUB_PATH,
				zh: COMPARE_HUB_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: COMPARE_HUB_CANONICAL_URL,
			title: COMPARE_HUB_META.title,
			description: COMPARE_HUB_META.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: COMPARE_HUB_META.title,
			description: COMPARE_HUB_META.description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
			googleBot: {
				index: isIndexableLocale,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export function buildCompareDetailMetadata(entry: ComparePageEntry, isIndexableLocale: boolean): Metadata {
	const pathname = getComparePagePath(entry.slug);
	const canonicalUrl = buildCompareCanonicalUrl(entry.slug);
	const dateUpdateMeta = buildBaiduDateUpdateMeta(entry.lastModified);

	return {
		metadataBase: new URL(SITE_URL),
		title: entry.seo.title,
		description: entry.seo.description,
		keywords: [...entry.seo.keywords],
		alternates: {
			canonical: pathname,
			languages: {
				'zh-CN': pathname,
				zh: pathname,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: canonicalUrl,
			title: entry.seo.title,
			description: entry.seo.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: entry.seo.title,
			description: entry.seo.description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
			googleBot: {
				index: isIndexableLocale,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export function buildCompareHubJsonLd(entries: readonly ComparePageEntry[]) {
	const itemListId = `${COMPARE_HUB_CANONICAL_URL}#itemlist`;
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'CollectionPage',
				'@id': `${COMPARE_HUB_CANONICAL_URL}#collection`,
				url: COMPARE_HUB_CANONICAL_URL,
				name: COMPARE_HUB_META.title,
				description: COMPARE_HUB_META.description,
				inLanguage: 'zh-CN',
				datePublished: COMPARE_VERIFIED_DATE,
				dateModified: getCompareHubLastModified(entries),
				isPartOf: { '@id': `${SITE_URL}/#website` },
				mainEntity: { '@id': itemListId },
			},
			{
				'@type': 'ItemList',
				'@id': itemListId,
				name: 'Sealos 云部署平台对比列表',
				numberOfItems: entries.length,
				itemListElement: entries.map((entry, index) => ({
					'@type': 'ListItem',
					position: index + 1,
					name: entry.card.title,
					description: entry.card.summary,
					url: buildCompareCanonicalUrl(entry.slug),
				})),
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${COMPARE_HUB_CANONICAL_URL}#breadcrumb`,
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: SITE_URL,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: '平台对比',
						item: COMPARE_HUB_CANONICAL_URL,
					},
				],
			},
		],
	};
}

export function buildCompareDetailJsonLd(entry: ComparePageEntry) {
	const canonicalUrl = buildCompareCanonicalUrl(entry.slug);
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebPage',
				'@id': `${canonicalUrl}#webpage`,
				url: canonicalUrl,
				name: entry.seo.title,
				description: entry.seo.description,
				inLanguage: 'zh-CN',
				datePublished: entry.verifiedDate,
				dateModified: entry.lastModified,
				isPartOf: { '@id': `${SITE_URL}/#website` },
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${canonicalUrl}#breadcrumb`,
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: SITE_URL,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: '平台对比',
						item: COMPARE_HUB_CANONICAL_URL,
					},
					{
						'@type': 'ListItem',
						position: 3,
						name: entry.card.title,
						item: canonicalUrl,
					},
				],
			},
			{
				'@type': 'FAQPage',
				'@id': `${canonicalUrl}#faq`,
				mainEntity: entry.faqs.map((faq) => ({
					'@type': 'Question',
					name: faq.question,
					acceptedAnswer: {
						'@type': 'Answer',
						text: faq.answer,
					},
				})),
			},
		],
	};
}
