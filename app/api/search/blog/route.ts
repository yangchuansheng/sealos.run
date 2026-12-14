import type { NextRequest } from 'next/server';
import { BlogStorageUnavailableError, defaultBlogCatalogReader } from '@/libs/blog/catalog';
import { createVersionedBlogSearchIndex } from '@/libs/blog/search-index';
import { projectBlogSearchResults } from '@/libs/blog/search-projection';
import { getPrimaryLocale } from '@/libs/i18n/routing';

export const dynamic = 'force-dynamic';

const blogSearchIndex = createVersionedBlogSearchIndex({
	loadCatalog: async () => {
		const { catalog, version } = await defaultBlogCatalogReader.getCatalog();
		return {
			version,
			posts: catalog.posts.map((post) => ({
				slug: post.slug,
				title: post.title,
				description: post.description,
				url: post.url,
				category: post.category,
				categorySlug: post.categorySlug,
				tags: post.tags,
			})),
		};
	},
});

export async function GET(request: NextRequest) {
	const searchParams = request.nextUrl.searchParams;
	const query = searchParams.get('q');
	const locale = getPrimaryLocale(searchParams.get('locale'));
	const category = searchParams.get('category');
	const debug = searchParams.get('debug');

	try {
		if (debug === 'true' && process.env['NODE_ENV'] !== 'production') {
			const snapshot = await blogSearchIndex.debugSnapshot();
			return Response.json({
				debug: true,
				locale,
				version: snapshot.version,
				total: snapshot.posts.length,
				pages: snapshot.posts.map((post) => ({
					url: post.url,
					title: post.title,
					locale,
				})),
			});
		}

		if (!query || query.trim() === '') {
			return Response.json({ result: [] });
		}

		const result = await blogSearchIndex.search({
			query,
			locale,
			category,
		});

		// Same 30s-cached catalog reader as the index builder above, so hits project
		// onto display-ready PublicBlogPost objects with identical field shape.
		const { catalog } = await defaultBlogCatalogReader.getCatalog();
		return Response.json({ result: projectBlogSearchResults(result, catalog.posts) });
	} catch (error) {
		console.error('[blog] search error:', error);
		const status = error instanceof BlogStorageUnavailableError ? 503 : 500;
		return Response.json({ result: [], error: status === 503 ? 'unavailable' : 'Search failed' }, { status });
	}
}
