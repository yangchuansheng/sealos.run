import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/libs/seo/site';

export default function robots(): MetadataRoute.Robots {
	return {
		rules: {
			userAgent: '*',
			allow: '/',
			disallow: ['/api/'],
		},
		sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/blog/sitemap.xml`, `${SITE_URL}/showcase/sitemap.xml`],
		host: SITE_URL,
	};
}
