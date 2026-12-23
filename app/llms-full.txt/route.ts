import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { getAllPosts } from '@/libs/blog/utils';
import { source } from '@/libs/docs/source';
import { buildLlmsTxt } from '@/libs/seo/llms';

export const dynamic = 'force-dynamic';

export async function GET() {
	try {
		const posts = await getAllPosts('zh');
		const appStoreCount = getAppStoreTemplates('zh').length;
		const docs = source.getPages('zh').map((page) => ({
			title: page.data.title,
			url: page.url,
			description: page.data.description,
		}));
		const body = buildLlmsTxt({
			appStoreCount,
			recentPosts: posts.map((post) => ({
				title: post.title,
				url: post.url,
				description: post.description,
				date: post.date,
			})),
			docs,
			includeAllPosts: true,
		});

		return new Response(body, {
			status: 200,
			headers: {
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400',
			},
		});
	} catch (error) {
		console.error('[llms-full.txt] failed to build dynamic llms-full.txt from blog storage', error);
		return new Response('Service Unavailable', {
			status: 503,
			headers: {
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'no-store',
			},
		});
	}
}
