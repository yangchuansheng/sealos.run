import type { BlogCatalogItem } from './schema.ts';
import type { PublicBlogPost } from './types.ts';

/**
 * Convert a catalog item into the display-ready `PublicBlogPost` shape consumed by the
 * /blog list cards. URL normalization and field mapping intentionally mirror
 * `getAllPosts` in `libs/blog/utils.ts` (thumbnail stays optional: the card view
 * applies the default cover fallback client-side).
 */
export function toPublicBlogPost(item: BlogCatalogItem): PublicBlogPost {
	const url = item.url.startsWith('/') ? item.url : `/blog/${item.slug}`;
	return {
		slug: item.slug,
		title: item.title,
		description: item.description,
		date: item.date,
		author: item.author,
		category: item.category,
		categorySlug: item.categorySlug,
		tags: item.tags,
		readingTime: item.readingTime,
		...(item.thumbnail ? { thumbnail: item.thumbnail } : {}),
		featured: item.featured,
		url,
	};
}

/**
 * Project raw search hits (keyed by the catalog URL embedded in the search index)
 * onto display-ready `PublicBlogPost` objects in hit order. Hits without a catalog
 * match are logged and dropped (fail-visible): no fabricated data, no silent fallback.
 */
export function projectBlogSearchResults(
	hits: ReadonlyArray<{ url: string }>,
	catalogPosts: readonly BlogCatalogItem[],
): PublicBlogPost[] {
	const postsByUrl = new Map<string, PublicBlogPost>();
	for (const item of catalogPosts) {
		const url = item.url.startsWith('/') ? item.url : `/blog/${item.slug}`;
		postsByUrl.set(url, toPublicBlogPost(item));
	}

	const results: PublicBlogPost[] = [];
	for (const hit of hits) {
		const post = postsByUrl.get(hit.url);
		if (!post) {
			console.error('[blog] search hit missing from catalog, dropping:', hit.url);
			continue;
		}
		results.push(post);
	}
	return results;
}
