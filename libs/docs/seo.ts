import type { Metadata } from 'next';
import { buildBaiduDateUpdateMeta } from '../seo/baidu.ts';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '../seo/site.ts';
import { getGlobalDocsUrl } from './global-links.ts';

export interface DocsBreadcrumbItem {
	name: string;
	url: string;
}

export function formatDocsTitle(rawTitle: string): string {
	const title = rawTitle.trim();
	if (!title) {
		return `${SITE_NAME} 文档`;
	}
	const hasBrand = /sealos/i.test(title);
	const hasDocs = title.includes('文档');
	if (hasBrand && hasDocs) {
		return title;
	}
	if (hasBrand) {
		return `${title} - 文档`;
	}
	if (hasDocs) {
		return `${title} - ${SITE_NAME}`;
	}
	return `${title} - ${SITE_NAME} 文档`;
}

export function buildDocsMetadata(input: {
	url: string;
	title: string;
	description?: string;
	locale: string;
	lastModified?: Date | string;
}): Metadata {
	const canonicalPath = input.url.startsWith('/') ? input.url : `/${input.url}`;
	const globalDocsUrl = getGlobalDocsUrl(canonicalPath);
	const description = input.description?.trim();
	const isIndexableLocale = input.locale.trim().toLowerCase().startsWith('zh');
	const formattedTitle = formatDocsTitle(input.title);
	const dateUpdateMeta = buildBaiduDateUpdateMeta(input.lastModified);

	return {
		metadataBase: new URL(SITE_URL),
		title: formattedTitle,
		...(description ? { description } : {}),
		alternates: {
			canonical: canonicalPath,
			languages: {
				'zh-CN': canonicalPath,
				zh: canonicalPath,
				...(globalDocsUrl ? { en: globalDocsUrl, 'x-default': globalDocsUrl } : {}),
			},
		},
		openGraph: {
			type: 'article',
			siteName: SITE_NAME,
			url: `${SITE_URL}${canonicalPath}`,
			title: formattedTitle,
			...(description ? { description } : {}),
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: formattedTitle,
			...(description ? { description } : {}),
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
		},
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export function buildDocsJsonLd(input: {
	url: string;
	title: string;
	description?: string;
	breadcrumbs?: DocsBreadcrumbItem[];
}) {
	const canonicalPath = input.url.startsWith('/') ? input.url : `/${input.url}`;
	const canonicalUrl = `${SITE_URL}${canonicalPath}`;
	const description = input.description?.trim();
	const headline = input.title.trim() || '文档中心';
	const crumbs: DocsBreadcrumbItem[] = [{ name: '首页', url: SITE_URL }];

	if (canonicalPath !== '/docs') {
		crumbs.push({ name: '文档中心', url: `${SITE_URL}/docs` });
	}

	for (const crumb of input.breadcrumbs ?? []) {
		const crumbUrl = crumb.url.startsWith('http')
			? crumb.url
			: `${SITE_URL}${crumb.url.startsWith('/') ? crumb.url : `/${crumb.url}`}`;
		if (crumbUrl !== canonicalUrl && !crumbs.some((existing) => existing.url === crumbUrl)) {
			crumbs.push({ name: crumb.name, url: crumbUrl });
		}
	}

	if (!crumbs.some((existing) => existing.url === canonicalUrl)) {
		crumbs.push({ name: headline, url: canonicalUrl });
	}

	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'TechArticle',
				headline,
				url: canonicalUrl,
				inLanguage: 'zh-CN',
				...(description ? { description } : {}),
				image: DEFAULT_OG_IMAGE_URL,
				isPartOf: {
					'@type': 'WebSite',
					name: SITE_NAME,
					url: SITE_URL,
				},
				publisher: {
					'@type': 'Organization',
					name: SITE_NAME,
					url: SITE_URL,
				},
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: crumbs.map((crumb, index) => ({
					'@type': 'ListItem',
					position: index + 1,
					name: crumb.name,
					item: crumb.url,
				})),
			},
		],
	};
}
