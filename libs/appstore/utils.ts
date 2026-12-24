import 'server-only';

import React from 'react';
import { getGitHubRepositoryStatsForTemplate } from '@/libs/github-metadata/utils';
import { resolveLocale, routing } from '@/libs/i18n/routing';
import { APPSTORE_CATEGORIES, APPSTORE_TREND_RANKS } from './constants';
import { normalizeTemplateSlug, stripAppstoreDirectoryPrefix } from './helpers';
import { appstore } from './source';
import type {
	AppStoreCategory,
	AppStoreTemplate,
	AppStoreTemplateCategory,
	AppStoreTemplateDetail,
	AppStoreTrendItem,
	AppStoreTrendRank,
} from './types';

type AppStorePage = ReturnType<typeof appstore.getPages>[number];
type AppStorePageData = AppStorePage['data'];

function isAppStoreCategory(value: string): value is AppStoreCategory {
	return (APPSTORE_CATEGORIES as readonly string[]).includes(value);
}

function isAppStoreTrendRank(value: number): value is AppStoreTrendRank {
	return (APPSTORE_TREND_RANKS as readonly number[]).includes(value);
}

function getRequiredTemplateCategory(data: AppStorePageData, slug: string): AppStoreTemplateCategory {
	const raw = data.category?.trim();
	if (!raw || !isAppStoreCategory(raw) || raw === 'all') {
		throw new Error(`Invalid template category "${raw ?? ''}" for template: ${slug}`);
	}

	return raw;
}

function isLocaleMatch(page: AppStorePage, locale: string): boolean {
	const pageLocale = resolveLocale(page.locale);
	return pageLocale === locale;
}

function normalizeUrl(page: AppStorePage, locale: string): string {
	return page.url.replace(new RegExp(`^/${locale}`), '');
}

function safeSlug(page: AppStorePage, locale: string): string {
	const normalized = normalizeUrl(page, locale);
	return normalized.replace(/^\/products\/app-store\/?/, '').replace(/^\/+/, '');
}

function mergeTemplateGithubMetadata(template: AppStoreTemplate): AppStoreTemplate {
	const githubStats = getGitHubRepositoryStatsForTemplate(template);
	if (!githubStats) {
		return template;
	}

	return {
		...template,
		github: githubStats.htmlUrl,
		starsText: githubStats.starsText || template.starsText,
		starsCount: githubStats.starsCount,
		forksText: githubStats.forksText,
		licenseText: githubStats.licenseText,
		updatedAt: githubStats.updatedAt ?? template.updatedAt,
	};
}

function mapAppStoreTemplatePage(page: AppStorePage, locale: string): AppStoreTemplate {
	const data = page.data;
	const slug = stripAppstoreDirectoryPrefix(safeSlug(page, locale), 'templates');
	const title = data.title ?? '';
	const description = data.description ?? '';
	const category = getRequiredTemplateCategory(data, slug);

	return mergeTemplateGithubMetadata({
		slug,
		templateName: data.templateName,
		title,
		originalTitle: data.originalTitle,
		description,
		category,
		github: data.github,
		website: data.website,
		youtube: data.youtube,
		starsText: data.starsText,
		updatedAt: data.updatedAt,
		versionText: data.versionText,
		trendDeltaText: data.trendDeltaText,
		thumbnail: data.thumbnail,
		screenshot: data.screenshot,
		inputs: data.inputs ?? [],
	});
}

export function getAppStoreTemplates(locale: string = routing.defaultLocale): AppStoreTemplate[] {
	return getAppStoreTemplatesCached(resolveLocale(locale));
}

const getAppStoreTemplatesCached = React.cache((locale: string): AppStoreTemplate[] => {
	const localeCollator = new Intl.Collator(locale);
	const pages = appstore
		.getPages(locale)
		.filter((p) => isLocaleMatch(p, locale))
		.filter((p) => p.slugs[0] === 'templates');

	return pages
		.map((p) => mapAppStoreTemplatePage(p, locale))
		.sort(
			(left, right) =>
				(right.starsCount ?? -1) - (left.starsCount ?? -1) || localeCollator.compare(left.title, right.title),
		);
});

export function getAppStoreTemplateDetail(
	slug: string,
	locale: string = routing.defaultLocale,
): AppStoreTemplateDetail | null {
	return getAppStoreTemplateDetailCached(normalizeTemplateSlug(slug), resolveLocale(locale));
}

const getAppStoreTemplateDetailCached = React.cache(
	(normalizedSlug: string, locale: string): AppStoreTemplateDetail | null => {
		const page = appstore
			.getPages(locale)
			.filter((p) => isLocaleMatch(p, locale))
			.filter((p) => p.slugs[0] === 'templates')
			.find(
				(p) =>
					normalizeTemplateSlug(stripAppstoreDirectoryPrefix(safeSlug(p, locale), 'templates')) ===
					normalizedSlug,
			);

		if (!page) {
			return null;
		}

		return {
			template: mapAppStoreTemplatePage(page, locale),
			body: page.data.body,
			toc: page.data.toc,
		};
	},
);

export function getAppStoreTrends(locale: string = routing.defaultLocale): AppStoreTrendItem[] {
	return getAppStoreTrendsCached(resolveLocale(locale));
}

const getAppStoreTrendsCached = React.cache((locale: string): AppStoreTrendItem[] => {
	const pages = appstore
		.getPages(locale)
		.filter((p) => isLocaleMatch(p, locale))
		.filter((p) => p.slugs[0] === 'trends');

	const mapped = pages.map((p) => {
		const data = p.data;
		const title = data.title ?? '';
		const description = data.description ?? '';

		const fileLike = p.slugs[p.slugs.length - 1] || '';
		const m = fileLike.match(/^(\d{2})/);
		const n = m ? Number(m[1]) : NaN;
		const rankFromFilename = isAppStoreTrendRank(n) ? n : undefined;

		const rank = (data.rank ?? rankFromFilename ?? 1) as AppStoreTrendRank;
		const githubStats = getGitHubRepositoryStatsForTemplate({ github: data.github });

		return {
			slug: stripAppstoreDirectoryPrefix(safeSlug(p, locale), 'trends'),
			title,
			description,
			rank,
			starsText: githubStats?.starsText || data.starsText,
			trendDeltaText: data.trendDeltaText,
			thumbnail: data.thumbnail,
		};
	});

	return mapped.sort((a, b) => a.rank - b.rank);
});

export { APPSTORE_CATEGORIES };
