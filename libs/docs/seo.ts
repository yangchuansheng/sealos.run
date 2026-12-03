import type { Metadata } from 'next';
import { SITE_NAME, SITE_URL } from '../seo/site.ts';

export function buildDocsMetadata(input: {
	url: string;
	title: string;
	description?: string;
	locale: string;
}): Metadata {
	const canonicalPath = input.url.startsWith('/') ? input.url : `/${input.url}`;
	const description = input.description?.trim();
	const isIndexableLocale = input.locale.trim().toLowerCase().startsWith('zh');

	return {
		metadataBase: new URL(SITE_URL),
		title: input.title,
		...(description ? { description } : {}),
		alternates: {
			canonical: canonicalPath,
			languages: { zh: canonicalPath },
		},
		openGraph: {
			type: 'article',
			siteName: SITE_NAME,
			url: `${SITE_URL}${canonicalPath}`,
			title: input.title,
			...(description ? { description } : {}),
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary',
			site: '@Sealos_io',
			title: input.title,
			...(description ? { description } : {}),
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
		},
	};
}
