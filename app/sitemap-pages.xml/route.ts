import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { source } from '@/libs/docs/source';
import { routing } from '@/libs/i18n/routing';
import { SITE_URL } from '@/libs/seo/site';
import {
	buildSitemapEntries,
	buildXmlSitemapResponse,
	computeLatestLastModified,
	renderSitemapUrlsetXml,
	STATIC_SITEMAP_CACHE_CONTROL,
} from '@/libs/seo/sitemap';

export const dynamic = 'force-static';

function buildStaticSitemapPayload() {
	const entries = buildSitemapEntries({
		siteUrl: SITE_URL,
		defaultLocale: routing.defaultLocale,
		locales: routing.locales,
		docsPages: routing.locales.flatMap((locale) => source.getPages(locale)),
		blogPosts: [],
		appStoreTemplates: routing.locales.flatMap((locale) => {
			const prefix = locale === routing.defaultLocale ? '' : `/${locale}`;
			return getAppStoreTemplates(locale).map((template) => ({
				...template,
				url: `${prefix}/products/app-store/${template.slug}`,
			}));
		}),
	});
	const xml = renderSitemapUrlsetXml(entries);
	const lastModified = computeLatestLastModified(entries.map((entry) => entry.lastModified));
	return { xml, lastModified };
}

export function GET() {
	const { xml, lastModified } = buildStaticSitemapPayload();
	return buildXmlSitemapResponse({
		xml,
		method: 'GET',
		cacheControl: STATIC_SITEMAP_CACHE_CONTROL,
		lastModified,
	});
}

export function HEAD() {
	const { xml, lastModified } = buildStaticSitemapPayload();
	return buildXmlSitemapResponse({
		xml,
		method: 'HEAD',
		cacheControl: STATIC_SITEMAP_CACHE_CONTROL,
		lastModified,
	});
}
