import type { MetadataRoute } from 'next';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { source } from '@/libs/docs/source';
import { routing } from '@/libs/i18n/routing';
import { SITE_URL } from '@/libs/seo/site';
import { buildSitemapEntries } from '@/libs/seo/sitemap';

export default function sitemap(): MetadataRoute.Sitemap {
	return buildSitemapEntries({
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
}
