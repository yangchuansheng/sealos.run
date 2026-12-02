import type { AppStoreTemplate } from './types';

export function normalizeTemplateSlug(slug: string): string {
	return slug.trim().toLowerCase();
}

export function isCanonicalSlug(slug: string): boolean {
	return slug === normalizeTemplateSlug(slug);
}

export function stripAppstoreDirectoryPrefix(slug: string, prefix: 'templates' | 'trends'): string {
	const cleaned = slug.replace(/^\/+/, '');
	const dirPrefix = `${prefix}/`;
	return cleaned.startsWith(dirPrefix) ? cleaned.slice(dirPrefix.length) : cleaned;
}

export function buildTemplateDeployUrl(urlTemplate: string, templateName: string): string {
	return urlTemplate.replace('<template_name>', encodeURIComponent(templateName));
}

export function getRelatedAppStoreTemplates(
	templates: readonly AppStoreTemplate[],
	current: Pick<AppStoreTemplate, 'slug' | 'category'>,
	limit: number = 4,
): AppStoreTemplate[] {
	if (limit <= 0) {
		return [];
	}

	return templates
		.filter((item) => item.slug !== current.slug)
		.toSorted((left, right) => {
			const leftSameCategory = left.category === current.category ? 1 : 0;
			const rightSameCategory = right.category === current.category ? 1 : 0;
			if (leftSameCategory !== rightSameCategory) {
				return rightSameCategory - leftSameCategory;
			}
			const starDelta = (right.starsCount ?? -1) - (left.starsCount ?? -1);
			if (starDelta !== 0) {
				return starDelta;
			}
			return left.title.localeCompare(right.title, 'zh-CN');
		})
		.slice(0, limit);
}
