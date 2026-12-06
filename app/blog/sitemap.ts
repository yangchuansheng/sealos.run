import type { MetadataRoute } from 'next';
import { getAllPosts } from '@/libs/blog/utils';
import { routing } from '@/libs/i18n/routing';
import { SITE_URL } from '@/libs/seo/site';
import { buildBlogSitemapEntries } from '@/libs/seo/sitemap';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const blogPostsByLocale = await Promise.all(
		routing.locales.map(async (locale) => {
			const prefix = locale === routing.defaultLocale ? '' : `/${locale}`;
			const posts = await getAllPosts(locale);
			return posts.map((post) => {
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
	);

	return buildBlogSitemapEntries({
		siteUrl: SITE_URL,
		defaultLocale: routing.defaultLocale,
		locales: routing.locales,
		blogPosts: blogPostsByLocale.flat(),
	});
}
