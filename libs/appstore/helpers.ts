import type { AppStoreListItem, AppStoreTemplate, AppStoreTemplateCategory } from './types';

export const APPSTORE_JSONLD_ITEM_LIMIT = 50;
export const APPSTORE_PAGE_SIZE = 16;

const GITHUB_URL_PREFIX = 'https://github.com/';
const APPSTORE_ICON_PREFIX = '/appstore/icons/';

function escapeSentinel(value: string): string {
	return value.startsWith('~') || value.startsWith('=') || value.startsWith('!') ? `!${value}` : value;
}

function compressGithubUrl(value: string | undefined): string {
	if (!value) return '';
	if (value.startsWith(GITHUB_URL_PREFIX)) {
		return `~${value.slice(GITHUB_URL_PREFIX.length)}`;
	}
	return escapeSentinel(value);
}

function expandGithubUrl(value: string | undefined): string | undefined {
	if (!value) return undefined;
	if (value.startsWith('!')) return value.slice(1);
	if (value.startsWith('~')) return `${GITHUB_URL_PREFIX}${value.slice(1)}`;
	return value;
}

function compressThumbnail(value: string | undefined, slug: string): string {
	if (!value) return '';
	if (value.startsWith(APPSTORE_ICON_PREFIX)) {
		const rest = value.slice(APPSTORE_ICON_PREFIX.length);
		const slugPrefix = `${slug}.`;
		if (rest.startsWith(slugPrefix) && rest.length > slugPrefix.length && !rest.includes('/')) {
			return `=${rest.slice(slugPrefix.length)}`;
		}
		return `~${rest}`;
	}
	return escapeSentinel(value);
}

function expandThumbnail(value: string | undefined, slug: string): string | undefined {
	if (!value) return undefined;
	if (value.startsWith('!')) return value.slice(1);
	if (value.startsWith('=')) return `${APPSTORE_ICON_PREFIX}${slug}.${value.slice(1)}`;
	if (value.startsWith('~')) return `${APPSTORE_ICON_PREFIX}${value.slice(1)}`;
	return value;
}

export type AppStoreDirectoryRow = readonly [slug: string, title: string];

export type AppStoreListRow = readonly [
	slug: string,
	title: string,
	description: string,
	category: AppStoreTemplateCategory,
	github?: string,
	starsText?: string,
	versionText?: string,
	thumbnail?: string,
	originalTitle?: string,
];

export function packAppStoreDirectory(
	templates: readonly Pick<AppStoreTemplate, 'slug' | 'title'>[],
): AppStoreDirectoryRow[] {
	return templates.map((template) => [template.slug, template.title] as const);
}

export function toAppStoreListItem(template: AppStoreTemplate): AppStoreListItem {
	const item: AppStoreListItem = {
		slug: template.slug,
		title: template.title,
		description: template.description,
		category: template.category,
	};

	if (template.github) {
		item.github = template.github;
	}
	if (template.starsText) {
		item.starsText = template.starsText;
	}
	if (template.versionText) {
		item.versionText = template.versionText;
	}
	if (template.thumbnail) {
		item.thumbnail = template.thumbnail;
	}
	if (template.originalTitle) {
		item.originalTitle = template.originalTitle;
	}

	return item;
}

export function packAppStoreTemplates(templates: readonly AppStoreTemplate[]): AppStoreListRow[] {
	return templates.map((template) => {
		const row: (string | AppStoreTemplateCategory)[] = [
			template.slug,
			template.title,
			template.description,
			template.category,
			compressGithubUrl(template.github),
			template.starsText ?? '',
			template.versionText ?? '',
			compressThumbnail(template.thumbnail, template.slug),
			template.originalTitle ?? '',
		];
		while (row.length > 4 && row[row.length - 1] === '') {
			row.pop();
		}
		return row as unknown as AppStoreListRow;
	});
}

export function unpackAppStoreTemplates(rows: readonly AppStoreListRow[]): AppStoreListItem[] {
	return rows.map((row) => {
		const item: AppStoreListItem = {
			slug: row[0],
			title: row[1],
			description: row[2],
			category: row[3],
		};

		const github = expandGithubUrl(row[4]);
		if (github) {
			item.github = github;
		}
		if (row[5]) {
			item.starsText = row[5];
		}
		if (row[6]) {
			item.versionText = row[6];
		}
		const thumbnail = expandThumbnail(row[7], row[0]);
		if (thumbnail) {
			item.thumbnail = thumbnail;
		}
		if (row[8]) {
			item.originalTitle = row[8];
		}

		return item;
	});
}

export function buildAppStoreItemListJsonLd(
	templates: readonly Pick<AppStoreTemplate, 'slug' | 'title'>[],
	siteUrl: string,
	pagePath: string,
	limit: number = APPSTORE_JSONLD_ITEM_LIMIT,
) {
	const items = templates.slice(0, Math.max(0, limit));
	return {
		'@type': 'ItemList' as const,
		numberOfItems: items.length,
		itemListElement: items.map((template, index) => ({
			'@type': 'ListItem' as const,
			position: index + 1,
			name: template.title,
			url: `${siteUrl}${pagePath}/${template.slug}`,
		})),
	};
}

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
