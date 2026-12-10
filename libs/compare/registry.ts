import { COMPARE_VERCEL_ENTRY } from './data/vercel.ts';
import { COMPARE_VERCEL_VS_RAILWAY_ENTRY } from './data/vercel-vs-railway.ts';
import { COMPARE_ZEABUR_ENTRY } from './data/zeabur.ts';
import type { ComparePageEntry, CompareSectionGroup } from './types.ts';

/**
 * Single source of truth registry for all published `/compare/[slug]` pages.
 * Adding a new 1v1 comparison, third-party head-to-head, or annual roundup only requires
 * registering its entry here — hub grids, static params, sitemap, and llms.txt stay in sync.
 */
export const COMPARE_PAGES: readonly ComparePageEntry[] = [
	COMPARE_ZEABUR_ENTRY,
	COMPARE_VERCEL_ENTRY,
	COMPARE_VERCEL_VS_RAILWAY_ENTRY,
] as const;

const COMPARE_PAGES_BY_SLUG = new Map<string, ComparePageEntry>(COMPARE_PAGES.map((entry) => [entry.slug, entry]));

export function getComparePageBySlug(slug: string): ComparePageEntry | undefined {
	return COMPARE_PAGES_BY_SLUG.get(slug);
}

export function getComparePagesByGroup(group: CompareSectionGroup): readonly ComparePageEntry[] {
	return COMPARE_PAGES.filter((entry) => entry.group === group);
}

export function getRelatedComparePages(slug: string): readonly ComparePageEntry[] {
	const current = getComparePageBySlug(slug);
	if (!current) {
		return [];
	}
	const resolved: ComparePageEntry[] = [];
	for (const relatedSlug of current.relatedSlugs) {
		const candidate = getComparePageBySlug(relatedSlug);
		if (candidate && candidate.slug !== slug) {
			resolved.push(candidate);
		}
	}
	return resolved;
}

export function getComparePagePath(slug: string): string {
	return `/compare/${slug}`;
}
