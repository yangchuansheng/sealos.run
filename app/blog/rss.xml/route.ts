import { getAllPosts } from '@/libs/blog/utils';
import { buildBlogRssXml } from '@/libs/seo/rss';
import { SITE_URL } from '@/libs/seo/site';

export const dynamic = 'force-dynamic';

export async function GET() {
	try {
		const posts = await getAllPosts('zh');
		const xml = buildBlogRssXml({
			siteUrl: SITE_URL,
			posts: posts.map((post) => ({
				title: post.title,
				description: post.description,
				url: post.url,
				date: post.date,
				author: post.author,
				category: post.category,
			})),
		});

		return new Response(xml, {
			status: 200,
			headers: {
				'Content-Type': 'application/rss+xml; charset=utf-8',
				'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=600',
			},
		});
	} catch (error) {
		console.error('[blog/rss.xml] failed to build RSS feed from blog storage', error);
		return new Response('Service Unavailable', {
			status: 503,
			headers: {
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'no-store',
			},
		});
	}
}
