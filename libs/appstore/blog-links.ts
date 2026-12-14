import { isCircuitBrokenTemplateSlug } from '../utils/console-links.ts';
import type { AppStoreTemplate } from './types.ts';

export interface BlogPostLinkCandidate {
	slug: string;
	title: string;
	description: string;
	date: string;
	url: string;
	category?: string;
	tags?: readonly string[];
}

export type AppStoreTemplateLinkCandidate = Pick<
	AppStoreTemplate,
	'slug' | 'templateName' | 'title' | 'description' | 'category' | 'starsText' | 'starsCount' | 'thumbnail'
>;

/**
 * Common English/Chinese words that happen to be App Store template slugs (e.g. `wechat` is the
 * Linux WeChat GUI container, not WeChat MiniProgram backend). Exclude them from automatic
 * slug/title word matching to prevent false-positive internal links.
 */
export const AMBIGUOUS_AUTO_MATCH_SLUGS: ReadonlySet<string> = new Set([
	'actual',
	'cap',
	'chrome',
	'firefox',
	'glance',
	'homepage',
	'ladder',
	'maybe',
	'nexus',
	'outline',
	'payload',
	'plane',
	'pulse',
	'registry',
	'temporal',
	'trip',
	'twenty',
	'webos',
	'wechat',
]);

/**
 * Curated high-precision aliases for App Store templates whose established Sealos tutorial
 * terminology uses a Chinese name or short acronym distinct from the raw slug/title.
 */
const TEMPLATE_BLOG_ALIASES: Readonly<Record<string, readonly string[]>> = {
	astrbot: ['大肥鱼'],
	'deepseek-harness': ['大肥鱼', 'dsh'],
	'full-stack-fastapi': ['fastapi'],
};

const ASCII_TOKEN_PATTERN = /^[a-z0-9][a-z0-9 ._-]*$/u;

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

function matchesToken(haystack: string, token: string): boolean {
	const normalizedToken = token.trim().toLowerCase();
	if (!normalizedToken) {
		return false;
	}
	if (ASCII_TOKEN_PATTERN.test(normalizedToken)) {
		const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(normalizedToken)}(?![a-z0-9])`, 'iu');
		return pattern.test(haystack);
	}
	return haystack.toLowerCase().includes(normalizedToken);
}

const LIVE_BLOG_URL_PATTERN = /^\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$/u;

function getCanonicalTemplateTokens(template: Pick<AppStoreTemplateLinkCandidate, 'slug' | 'title'>): string[] {
	const slug = template.slug.trim().toLowerCase();
	if (!slug) {
		return [];
	}

	const tokens = new Set<string>();
	if (slug.length >= 3 && !AMBIGUOUS_AUTO_MATCH_SLUGS.has(slug)) {
		tokens.add(slug);
	}

	const normalizedTitle = template.title.trim().toLowerCase();
	if (normalizedTitle.length >= 3 && !AMBIGUOUS_AUTO_MATCH_SLUGS.has(normalizedTitle)) {
		tokens.add(normalizedTitle);
	}

	return [...tokens];
}

function getTemplateAliases(slug: string): readonly string[] {
	return TEMPLATE_BLOG_ALIASES[slug.trim().toLowerCase()] ?? [];
}

function isLiveBlogUrl(url: string): boolean {
	return LIVE_BLOG_URL_PATTERN.test(url.trim());
}

/**
 * Score how strongly a real App Store template and a real published blog post correspond.
 * Returns 0 when there is no direct match so callers never emit generic or placeholder fallback links.
 */
export function scoreTemplateBlogMatch(
	template: Pick<AppStoreTemplateLinkCandidate, 'slug' | 'title'>,
	post: Pick<BlogPostLinkCandidate, 'slug' | 'title' | 'tags'>,
): number {
	const slug = template.slug.trim().toLowerCase();
	if (!slug) {
		return 0;
	}

	const postSlug = post.slug.trim().toLowerCase();
	const postTitle = post.title.trim();
	const normalizedTags = (post.tags ?? []).map((tag) => tag.trim().toLowerCase()).filter(Boolean);
	const tokens = getCanonicalTemplateTokens(template);
	const aliases = getTemplateAliases(slug);

	let score = 0;

	if (normalizedTags.includes(`appstore:${slug}`)) {
		score += 120;
	}

	for (const token of tokens) {
		if (matchesToken(postSlug, token)) {
			score = Math.max(score, 100);
		}
		if (matchesToken(postTitle, token)) {
			score += 60;
		}
		if (normalizedTags.includes(token)) {
			score += 45;
		}
	}

	for (const alias of aliases) {
		const normalizedAlias = alias.trim().toLowerCase();
		if (matchesToken(postSlug, normalizedAlias) || matchesToken(postTitle, normalizedAlias)) {
			score += 30;
		} else if (normalizedTags.includes(normalizedAlias)) {
			score += 20;
		}
	}

	return score;
}

/**
 * Find real published blog tutorials matching an App Store template.
 * Only draws from the caller-supplied live `livePosts` catalog and returns `[]` when nothing matches.
 */
export function getRelatedBlogPostsForTemplate<T extends BlogPostLinkCandidate>(
	template: Pick<AppStoreTemplateLinkCandidate, 'slug' | 'templateName' | 'title'>,
	livePosts: readonly T[],
	limit: number = 4,
): T[] {
	if (limit <= 0 || livePosts.length === 0) {
		return [];
	}
	if (isCircuitBrokenTemplateSlug(template.slug) || isCircuitBrokenTemplateSlug(template.templateName)) {
		return [];
	}

	return livePosts
		.filter((post) => isLiveBlogUrl(post.url))
		.map((post) => ({
			post,
			score: scoreTemplateBlogMatch(template, post),
		}))
		.filter((entry) => entry.score > 0)
		.toSorted((left, right) => {
			if (right.score !== left.score) {
				return right.score - left.score;
			}
			const dateDiff = right.post.date.localeCompare(left.post.date);
			if (dateDiff !== 0) {
				return dateDiff;
			}
			return left.post.slug.localeCompare(right.post.slug);
		})
		.slice(0, limit)
		.map((entry) => entry.post);
}

/**
 * Find real App Store templates matching a published blog post (symmetric reverse direction).
 * Excludes circuit-broken templates and returns `[]` when no real template matches.
 */
export function getRelatedAppStoreTemplatesForBlogPost<T extends AppStoreTemplateLinkCandidate>(
	post: Pick<BlogPostLinkCandidate, 'slug' | 'title' | 'tags'>,
	allTemplates: readonly T[],
	limit: number = 3,
): T[] {
	if (limit <= 0 || allTemplates.length === 0) {
		return [];
	}

	return allTemplates
		.filter(
			(template) =>
				!isCircuitBrokenTemplateSlug(template.slug) && !isCircuitBrokenTemplateSlug(template.templateName),
		)
		.map((template) => ({
			template,
			score: scoreTemplateBlogMatch(template, post),
		}))
		.filter((entry) => entry.score > 0)
		.toSorted((left, right) => {
			if (right.score !== left.score) {
				return right.score - left.score;
			}
			const starDelta = (right.template.starsCount ?? -1) - (left.template.starsCount ?? -1);
			if (starDelta !== 0) {
				return starDelta;
			}
			return left.template.slug.localeCompare(right.template.slug);
		})
		.slice(0, limit)
		.map((entry) => entry.template);
}
