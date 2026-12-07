import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { getAllPosts } from '@/libs/blog/utils';
import { buildLlmsTxt } from '@/libs/seo/llms';

export const dynamic = 'force-dynamic';

export async function GET() {
	try {
		const posts = await getAllPosts('zh');
		const appStoreCount = getAppStoreTemplates('zh').length;
		const body = buildLlmsTxt({
			appStoreCount,
			recentPosts: posts.map((post) => ({
				title: post.title,
				url: post.url,
				description: post.description,
				date: post.date,
			})),
		});

		return new Response(body, {
			status: 200,
			headers: {
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'public, max-age=600, s-maxage=600, stale-while-revalidate=3600',
			},
		});
	} catch (error) {
		console.error('[llms.txt] failed to build dynamic llms.txt from blog storage', error);
		return new Response('Service Unavailable', {
			status: 503,
			headers: {
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'no-store',
			},
		});
	}
}
