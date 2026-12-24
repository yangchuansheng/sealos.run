import type { TOCItemType } from 'fumadocs-core/toc';
import type { MDXContent } from 'mdx/types';
import type { APPSTORE_CATEGORIES, APPSTORE_TREND_RANKS } from './constants';

export type AppStoreCategory = (typeof APPSTORE_CATEGORIES)[number];
export type AppStoreTemplateCategory = Exclude<AppStoreCategory, 'all'>;
export type AppStoreTrendRank = (typeof APPSTORE_TREND_RANKS)[number];

export type AppStoreTemplateInput = {
	key: string;
	description: string;
	type: string;
	default?: string;
	required?: boolean;
	options?: string[];
};

export type AppStoreTemplate = {
	slug: string;
	templateName: string;
	title: string;
	originalTitle?: string;
	description: string;
	category: AppStoreTemplateCategory;
	github?: string;
	website?: string;
	youtube?: string;
	starsText?: string;
	starsCount?: number;
	forksText?: string;
	licenseText?: string;
	updatedAt?: string;
	versionText?: string;
	trendDeltaText?: string;
	thumbnail?: string;
	screenshot?: string;
	inputs: AppStoreTemplateInput[];
};

export type AppStoreListItem = Pick<
	AppStoreTemplate,
	| 'slug'
	| 'title'
	| 'originalTitle'
	| 'description'
	| 'category'
	| 'github'
	| 'starsText'
	| 'versionText'
	| 'thumbnail'
>;

export type AppStoreTemplateDetail = {
	template: AppStoreTemplate;
	body: MDXContent;
	toc: TOCItemType[];
};

export type AppStoreTrendItem = {
	slug: string;
	rank: AppStoreTrendRank;
	title: string;
	description: string;
	starsText?: string;
	trendDeltaText?: string;
	thumbnail?: string;
};
