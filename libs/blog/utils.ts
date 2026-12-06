import type { StaticImageData } from 'next/image';
import React from 'react';
import { Config } from '@/libs/config';
import { resolveLocale, routing } from '@/libs/i18n/routing';
import DefaultBlogCoverImage from '../../assets/default-blog-cover.svg';
import { defaultBlogCatalogReader } from './catalog';
import type { BlogPostSnapshot } from './schema';
import type { BlogCategory, BlogPost } from './types';

function getImageSrc(src: string | StaticImageData | undefined): string {
	if (!src) return '';
	if (typeof src === 'string') return src;
	return src.src;
}

const getAllPostsCached = React.cache(async (_locale: string): Promise<BlogPost[]> => {
	const categoryAliasMap = getCategoryAliasMap();
	const { catalog } = await defaultBlogCatalogReader.getCatalog();
	const defaultCover = getImageSrc(DefaultBlogCoverImage);

	return catalog.posts
		.map((item): BlogPost => {
			const normalizedUrl = item.url.startsWith('/') ? item.url : `/blog/${item.slug}`;
			return {
				title: item.title,
				description: item.description,
				date: item.date,
				author: item.author,
				category: item.category,
				categorySlug: item.categorySlug || resolveBlogCategorySlug(item.category, categoryAliasMap),
				tags: item.tags,
				readingTime: item.readingTime,
				views: item.views,
				thumbnail: item.thumbnail || defaultCover,
				featured: item.featured,
				url: normalizedUrl,
				slug: item.slug,
			};
		})
		.sort((a, b) => {
			const dateDiff = b.date.localeCompare(a.date);
			return dateDiff !== 0 ? dateDiff : a.slug.localeCompare(b.slug);
		});
});

/**
 * Get all published blog posts from S3 catalog.json.
 * Sorted by publication date (newest first).
 */
export async function getAllPosts(locale: string = routing.defaultLocale): Promise<BlogPost[]> {
	return getAllPostsCached(resolveLocale(locale));
}

/**
 * Get a single published blog post snapshot by slug.
 * Gates on current catalog.json membership so taken-down articles reliably return null (404),
 * while S3 outages throw BlogStorageUnavailableError instead of masquerading as 404.
 */
export const getPublishedPost = React.cache(async (slug: string): Promise<BlogPostSnapshot | null> => {
	const { catalog } = await defaultBlogCatalogReader.getCatalog();
	const catalogEntry = catalog.posts.find((item) => item.slug === slug);
	if (!catalogEntry) {
		return null;
	}
	const snapshot = await defaultBlogCatalogReader.getPost(slug);
	if (!snapshot) {
		return null;
	}
	return {
		...snapshot,
		views: catalogEntry.views,
	};
});

/**
 * Get hot posts sorted by view count (descending).
 */
export async function getHotPosts(locale: string = routing.defaultLocale, limit: number = 3): Promise<BlogPost[]> {
	const posts = await getAllPosts(resolveLocale(locale));
	return [...posts].sort((a, b) => b.views - a.views).slice(0, limit);
}

/**
 * Get featured posts.
 */
export async function getFeaturedPosts(locale: string = routing.defaultLocale, limit: number = 3): Promise<BlogPost[]> {
	const posts = await getAllPosts(resolveLocale(locale));
	return posts.filter((post) => post.featured).slice(0, limit);
}

/**
 * Get posts by category slug.
 */
export async function getPostsByCategory(
	category: string,
	locale: string = routing.defaultLocale,
): Promise<BlogPost[]> {
	const posts = await getAllPosts(resolveLocale(locale));
	return posts.filter((post) => post.categorySlug === category);
}

/**
 * Get all categories with post counts.
 */
export async function getAllCategories(locale: string = routing.defaultLocale): Promise<BlogCategory[]> {
	const resolvedLocale = resolveLocale(locale);
	const posts = await getAllPosts(resolvedLocale);
	const categoryCount = new Map<string, number>();

	for (const post of posts) {
		if (post.categorySlug) {
			categoryCount.set(post.categorySlug, (categoryCount.get(post.categorySlug) || 0) + 1);
		}
	}

	const configuredCategorySlugs = (Config.components.blog?.categories ?? []).map((item) => item.slug);
	const categorySlugs = mergeCategorySlugs(configuredCategorySlugs, Array.from(categoryCount.keys()), resolvedLocale);

	return categorySlugs.map((slug) => ({
		name: slug,
		slug,
		count: categoryCount.get(slug) || 0,
	}));
}

/**
 * Get posts by tag.
 */
export async function getPostsByTag(tag: string, locale: string = routing.defaultLocale): Promise<BlogPost[]> {
	const posts = await getAllPosts(resolveLocale(locale));
	return posts.filter((post) => post.tags.includes(tag));
}

/**
 * Get all unique tags from all posts.
 */
export async function getAllTags(locale: string = routing.defaultLocale): Promise<string[]> {
	const posts = await getAllPosts(resolveLocale(locale));
	const tags = new Set<string>();

	for (const post of posts) {
		for (const tag of post.tags) {
			tags.add(tag);
		}
	}

	return Array.from(tags).sort();
}

/**
 * Search posts by query string across title, description, and tags.
 */
export async function searchPosts(query: string, locale: string = routing.defaultLocale): Promise<BlogPost[]> {
	const posts = await getAllPosts(resolveLocale(locale));
	const lowerQuery = query.toLowerCase();

	return posts.filter(
		(post) =>
			post.title.toLowerCase().includes(lowerQuery) ||
			post.description.toLowerCase().includes(lowerQuery) ||
			post.tags.some((tag) => tag.toLowerCase().includes(lowerQuery)),
	);
}

function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/\s+/g, '-')
		.replace(/[^\w\-一-龥]+/g, '')
		.replace(/--+/g, '-')
		.replace(/^-+/, '')
		.replace(/-+$/, '');
}

/**
 * Calculate estimated reading time in minutes.
 */
export function calculateReadingTime(content: string, locale: string = routing.defaultLocale): number {
	const resolvedLocale = resolveLocale(locale);
	const segmenter = new Intl.Segmenter(resolvedLocale, { granularity: 'word' });
	const segments = Array.from(segmenter.segment(content));
	const wordCount = segments.filter((segment) => segment.isWordLike).length;

	return Math.max(1, Math.ceil(wordCount / 200));
}

export function resolveBlogCategorySlug(categoryName: string, aliasMap = getCategoryAliasMap()): string {
	if (!categoryName) {
		return '';
	}

	const categorySlug = slugify(categoryName);
	return aliasMap.get(categorySlug) ?? categorySlug;
}

function getCategoryAliasMap(): Map<string, string> {
	const categories = Config.components.blog?.categories ?? [];
	const entries = categories.flatMap((item) => item.aliases.map((alias) => [slugify(alias), item.slug] as const));

	return new Map(entries);
}

function mergeCategorySlugs(configured: string[], discovered: string[], locale: string): string[] {
	const configuredSet = new Set(configured);
	const rest = discovered.filter((slug) => !configuredSet.has(slug));
	const collator = new Intl.Collator(locale);

	return [...configured, ...rest.toSorted((left, right) => collator.compare(left, right))];
}
