import assert from 'node:assert/strict';
import test from 'node:test';
import {
	BLOG_LIST_PAGE_SIZE,
	buildBlogCategoryPageHref,
	buildBlogPageHref,
	buildPaginationTokens,
	getBlogTotalPages,
	parseBlogPageParam,
	sliceBlogPostsForPage,
} from './pagination.ts';

test('parseBlogPageParam accepts canonical positive integers and rejects malformed segments', () => {
	assert.equal(parseBlogPageParam('1'), 1);
	assert.equal(parseBlogPageParam('2'), 2);
	assert.equal(parseBlogPageParam('15'), 15);
	assert.equal(parseBlogPageParam('0'), null);
	assert.equal(parseBlogPageParam('-1'), null);
	assert.equal(parseBlogPageParam('02'), null);
	assert.equal(parseBlogPageParam('1.5'), null);
	assert.equal(parseBlogPageParam('2a'), null);
	assert.equal(parseBlogPageParam(''), null);
});

test('getBlogTotalPages and sliceBlogPostsForPage paginate full post lists without truncating at 6', () => {
	const posts = Array.from({ length: 15 }, (_, index) => ({ slug: `post-${index + 1}` }));
	assert.equal(BLOG_LIST_PAGE_SIZE, 12);
	assert.equal(getBlogTotalPages(0), 1);
	assert.equal(getBlogTotalPages(12), 1);
	assert.equal(getBlogTotalPages(15), 2);
	assert.equal(getBlogTotalPages(25), 3);

	const page1 = sliceBlogPostsForPage(posts, 1);
	const page2 = sliceBlogPostsForPage(posts, 2);
	assert.equal(page1.length, 12);
	assert.equal(page1[0]?.slug, 'post-1');
	assert.equal(page1[11]?.slug, 'post-12');
	assert.equal(page2.length, 3);
	assert.equal(page2[0]?.slug, 'post-13');
	assert.equal(page2[2]?.slug, 'post-15');
});

test('buildBlogPageHref maps page 1 to /blog and page >= 2 to /blog/page/[page]', () => {
	assert.equal(buildBlogPageHref(1), '/blog');
	assert.equal(buildBlogPageHref(2), '/blog/page/2');
	assert.equal(buildBlogPageHref(4), '/blog/page/4');
});

test('buildBlogCategoryPageHref maps page 1 to /blog/category/[slug] and page >= 2 to /blog/category/[slug]/page/[page]', () => {
	assert.equal(buildBlogCategoryPageHref('ai-agent'), '/blog/category/ai-agent');
	assert.equal(buildBlogCategoryPageHref('ai-agent', 1), '/blog/category/ai-agent');
	assert.equal(buildBlogCategoryPageHref('devops', 2), '/blog/category/devops/page/2');
	assert.equal(buildBlogCategoryPageHref('devops', 3), '/blog/category/devops/page/3');
});

test('buildPaginationTokens renders compact windows with ellipses for larger page counts', () => {
	assert.deepEqual(buildPaginationTokens(1, 2), [1, 2]);
	assert.deepEqual(buildPaginationTokens(3, 7), [1, 2, 3, 4, 5, 6, 7]);
	assert.deepEqual(buildPaginationTokens(1, 10), [1, 2, 'ellipsis-end', 10]);
	assert.deepEqual(buildPaginationTokens(5, 10), [1, 'ellipsis-start', 4, 5, 6, 'ellipsis-end', 10]);
	assert.deepEqual(buildPaginationTokens(10, 10), [1, 'ellipsis-start', 9, 10]);
});
