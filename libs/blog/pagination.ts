export const BLOG_LIST_PAGE_SIZE = 12;

export function getBlogTotalPages(totalPosts: number, pageSize = BLOG_LIST_PAGE_SIZE): number {
	if (!Number.isFinite(totalPosts) || totalPosts <= 0) {
		return 1;
	}
	return Math.max(1, Math.ceil(totalPosts / pageSize));
}

/**
 * Parse a route segment into a strictly positive canonical integer page number.
 * Rejects leading zeros (`02`), decimals (`1.5`), signs, and non-numeric strings.
 */
export function parseBlogPageParam(raw: string): number | null {
	if (!/^[1-9]\d*$/.test(raw)) {
		return null;
	}
	const parsed = Number(raw);
	return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

export function sliceBlogPostsForPage<T>(posts: readonly T[], page: number, pageSize = BLOG_LIST_PAGE_SIZE): T[] {
	const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
	const start = (safePage - 1) * pageSize;
	return posts.slice(start, start + pageSize);
}

export function buildBlogPageHref(page: number): string {
	return page <= 1 ? '/blog' : `/blog/page/${page}`;
}

export function buildBlogCategoryPageHref(categorySlug: string, page = 1): string {
	const encoded = encodeURIComponent(categorySlug);
	return page <= 1 ? `/blog/category/${encoded}` : `/blog/category/${encoded}/page/${page}`;
}

export type PaginationToken = number | 'ellipsis-start' | 'ellipsis-end';

export function buildPaginationTokens(currentPage: number, totalPages: number): PaginationToken[] {
	if (totalPages <= 1) {
		return [1];
	}
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, index) => index + 1);
	}

	const tokens: PaginationToken[] = [1];
	const windowStart = Math.max(2, currentPage - 1);
	const windowEnd = Math.min(totalPages - 1, currentPage + 1);

	if (windowStart > 2) {
		tokens.push('ellipsis-start');
	}
	for (let page = windowStart; page <= windowEnd; page += 1) {
		tokens.push(page);
	}
	if (windowEnd < totalPages - 1) {
		tokens.push('ellipsis-end');
	}
	tokens.push(totalPages);

	return tokens;
}
