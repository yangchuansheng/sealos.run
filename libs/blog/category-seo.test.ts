import assert from 'node:assert/strict';
import test from 'node:test';
import {
	BLOG_CATEGORY_SEO_META,
	buildBlogCategoryJsonLd,
	buildBlogCategoryMetadata,
	getBlogCategorySeoMeta,
} from './category-seo.ts';
import { BLOG_CATEGORIES } from './schema.ts';

test('BLOG_CATEGORY_SEO_META covers every configured blog category with distinct SEO titles and descriptions', () => {
	const seenTitles = new Set<string>();
	const seenDescriptions = new Set<string>();

	for (const category of BLOG_CATEGORIES) {
		const meta = BLOG_CATEGORY_SEO_META[category.slug];
		assert.ok(meta, `missing SEO metadata for blog category "${category.slug}"`);
		assert.ok(meta.title.length >= 25 && meta.title.length <= 50, `title length out of range for ${category.slug}`);
		assert.ok(
			meta.description.length >= 65 && meta.description.length <= 130,
			`description length out of range for ${category.slug}`,
		);
		assert.equal(seenTitles.has(meta.title), false, `duplicate title for ${category.slug}`);
		assert.equal(seenDescriptions.has(meta.description), false, `duplicate description for ${category.slug}`);
		seenTitles.add(meta.title);
		seenDescriptions.add(meta.description);
	}

	const unknown = getBlogCategorySeoMeta('custom-topic');
	assert.equal(unknown.label, 'custom-topic');
	assert.ok(unknown.title.includes('custom-topic'));
});

test('buildBlogCategoryMetadata indexes populated zh categories, noindexes empty/en categories, and sets paginated canonicals', () => {
	const activeMeta = buildBlogCategoryMetadata({
		categorySlug: 'ai-agent',
		postCount: 6,
		page: 1,
		locale: 'zh',
	});
	assert.equal(activeMeta.alternates?.canonical, '/blog/category/ai-agent');
	assert.deepEqual(activeMeta.alternates?.languages, {
		'zh-CN': '/blog/category/ai-agent',
		zh: '/blog/category/ai-agent',
		'x-default': '/blog/category/ai-agent',
	});
	assert.equal(typeof activeMeta.robots === 'object' && activeMeta.robots?.index, true);

	const page2Meta = buildBlogCategoryMetadata({
		categorySlug: 'devops',
		postCount: 16,
		page: 2,
		locale: 'zh',
	});
	assert.equal(page2Meta.alternates?.canonical, '/blog/category/devops/page/2');
	assert.deepEqual(page2Meta.alternates?.languages, {
		'zh-CN': '/blog/category/devops/page/2',
		zh: '/blog/category/devops/page/2',
		'x-default': '/blog/category/devops/page/2',
	});
	assert.ok(String(page2Meta.title).includes('第 2 页'));
	assert.equal(typeof page2Meta.robots === 'object' && page2Meta.robots?.index, true);

	const emptyMeta = buildBlogCategoryMetadata({
		categorySlug: 'security',
		postCount: 0,
		page: 1,
		locale: 'zh',
	});
	assert.equal(typeof emptyMeta.robots === 'object' && emptyMeta.robots?.index, false);

	const enMeta = buildBlogCategoryMetadata({
		categorySlug: 'ai-agent',
		postCount: 6,
		page: 1,
		locale: 'en',
	});
	assert.equal(typeof enMeta.robots === 'object' && enMeta.robots?.index, false);
});

test('buildBlogCategoryJsonLd emits CollectionPage and BreadcrumbList for root and paginated category pages', () => {
	const page1 = buildBlogCategoryJsonLd({ categorySlug: 'devops', page: 1 })['@graph'] as Array<
		Record<string, unknown>
	>;
	assert.deepEqual(
		page1.map((node) => node['@type']),
		['CollectionPage', 'BreadcrumbList'],
	);
	assert.equal((page1[1]?.['itemListElement'] as Array<unknown>).length, 3);

	const page2 = buildBlogCategoryJsonLd({ categorySlug: 'devops', page: 2 })['@graph'] as Array<
		Record<string, unknown>
	>;
	const crumbs = page2[1]?.['itemListElement'] as Array<Record<string, unknown>>;
	assert.equal(crumbs.length, 4);
	assert.equal(crumbs[3]?.['name'], '第 2 页');
	assert.equal(crumbs[3]?.['item'], 'https://sealos.cn/blog/category/devops/page/2');
});
