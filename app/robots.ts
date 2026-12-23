import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/libs/seo/site';

const AI_SEARCH_USER_AGENTS = [
	'OAI-SearchBot',
	'ChatGPT-User',
	'PerplexityBot',
	'Perplexity-User',
	'ClaudeBot',
	'Claude-SearchBot',
	'Claude-User',
	'GPTBot',
	'Google-Extended',
	'Applebot-Extended',
	'Bytespider',
	'Baiduspider',
];

export default function robots(): MetadataRoute.Robots {
	return {
		rules: [
			{
				userAgent: '*',
				allow: '/',
				disallow: ['/api/'],
			},
			{
				userAgent: AI_SEARCH_USER_AGENTS,
				allow: '/',
				disallow: ['/api/'],
			},
		],
		sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/blog/sitemap.xml`],
		host: SITE_URL,
	};
}
