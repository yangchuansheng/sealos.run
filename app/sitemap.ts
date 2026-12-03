import type { MetadataRoute } from 'next';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { getAllPosts } from '@/libs/blog/utils';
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
		blogPosts: routing.locales.flatMap((locale) => {
			const prefix = locale === routing.defaultLocale ? '' : `/${locale}`;
			return getAllPosts(locale).map((post) => {
				const normalized = post.url.startsWith('/') ? post.url : `/${post.url}`;
				return {
					...post,
					url:
						prefix && normalized !== `/${locale}` && !normalized.startsWith(`/${locale}/`)
							? `${prefix}${normalized}`
							: normalized,
				};
			});
		}),
		appStoreTemplates: routing.locales.flatMap((locale) => {
			const prefix = locale === routing.defaultLocale ? '' : `/${locale}`;
			return getAppStoreTemplates(locale).map((template) => ({
				...template,
				url: `${prefix}/products/app-store/${template.slug}`,
			}));
		}),
	});
}
