import { buildChangelogPageHref } from '../changelog/pagination.ts';
import { DOWNLOADS_CANONICAL_URL } from './downloads.ts';
import { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL } from './site.ts';

export { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL };

export const CHANGELOG_PATH = '/changelog';
export const CHANGELOG_CANONICAL_URL = `${SITE_URL}${CHANGELOG_PATH}`;

export const CHANGELOG_META = {
	title: 'Sealos 更新日志 — 历史版本与功能发布记录',
	description:
		'查看 Sealos 全部正式版本更新日志，完整记录智能体能力、应用模板、托管数据库、AI 网关、计费提醒与问题修复的演进历程。',
	h1: '更新日志',
	lead: 'Sealos 全部正式版本的功能更新、体验改进与修复记录。',
} as const;

export interface ChangelogJsonLdReleaseItem {
	version: string;
	tag: string;
	publishedAt?: string;
}

export function buildChangelogPageTitle(page: number): string {
	return page <= 1 ? CHANGELOG_META.title : `Sealos 更新日志（第 ${page} 页） — 历史版本与功能发布记录`;
}

export function buildChangelogCanonicalUrl(page = 1): string {
	return `${SITE_URL}${buildChangelogPageHref(page)}`;
}

export function buildChangelogJsonLd(input?: {
	releases?: readonly ChangelogJsonLdReleaseItem[];
	latestRelease?: ChangelogJsonLdReleaseItem;
	page?: number;
}) {
	const page = input?.page && input.page > 1 ? input.page : 1;
	const releases = input?.releases ?? [];
	const latest = input?.latestRelease ?? releases[0];
	const pageCanonicalUrl = buildChangelogCanonicalUrl(page);
	const pageTitle = buildChangelogPageTitle(page);

	const softwareApplication: Record<string, unknown> = {
		'@type': 'SoftwareApplication',
		'@id': `${DOWNLOADS_CANONICAL_URL}#software`,
		name: 'Sealos',
		applicationCategory: 'DeveloperApplication',
		operatingSystem: 'macOS (Apple Silicon, Intel), Windows 10, Windows 11',
		url: DOWNLOADS_CANONICAL_URL,
		downloadUrl: DOWNLOADS_CANONICAL_URL,
		releaseNotes: CHANGELOG_CANONICAL_URL,
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'CNY',
			description: '免费下载使用，云端资源按量计费，首次下载登录并完成实名即赠 ¥10 余额',
		},
		publisher: { '@id': `${SITE_URL}/#organization` },
	};

	if (latest?.version) {
		softwareApplication['softwareVersion'] = latest.version;
	}
	if (latest?.publishedAt) {
		softwareApplication['datePublished'] = latest.publishedAt;
	}

	const collectionPage: Record<string, unknown> = {
		'@type': 'CollectionPage',
		'@id': `${pageCanonicalUrl}#webpage`,
		url: pageCanonicalUrl,
		name: pageTitle,
		description: CHANGELOG_META.description,
		inLanguage: 'zh-CN',
		isPartOf: { '@id': `${SITE_URL}/#website` },
		about: { '@id': `${DOWNLOADS_CANONICAL_URL}#software` },
	};

	if (latest?.publishedAt) {
		collectionPage['dateModified'] = latest.publishedAt;
	}

	const breadcrumbs: Array<Record<string, unknown>> = [
		{
			'@type': 'ListItem',
			position: 1,
			name: '首页',
			item: `${SITE_URL}/`,
		},
		{
			'@type': 'ListItem',
			position: 2,
			name: '下载 Sealos',
			item: DOWNLOADS_CANONICAL_URL,
		},
		{
			'@type': 'ListItem',
			position: 3,
			name: '更新日志',
			item: CHANGELOG_CANONICAL_URL,
		},
	];

	if (page > 1) {
		breadcrumbs.push({
			'@type': 'ListItem',
			position: 4,
			name: `第 ${page} 页`,
			item: pageCanonicalUrl,
		});
	}

	const graph: Record<string, unknown>[] = [
		{
			'@type': 'Organization',
			'@id': `${SITE_URL}/#organization`,
			name: SITE_NAME,
			url: SITE_URL,
			logo: `${SITE_URL}/favicon/favicon-96x96.png`,
			sameAs: [...ORGANIZATION_SAME_AS],
		},
		collectionPage,
		{
			'@type': 'BreadcrumbList',
			itemListElement: breadcrumbs,
		},
		softwareApplication,
	];

	if (releases.length > 0) {
		graph.push({
			'@type': 'ItemList',
			'@id': `${pageCanonicalUrl}#releases`,
			name: page > 1 ? `Sealos 正式版本更新记录（第 ${page} 页）` : 'Sealos 正式版本更新记录',
			numberOfItems: releases.length,
			itemListOrder: 'https://schema.org/ItemListOrderDescending',
			itemListElement: releases.map((release, index) => ({
				'@type': 'ListItem',
				position: index + 1,
				name: `Sealos ${release.tag}`,
				url: `${pageCanonicalUrl}#${release.tag}`,
			})),
		});
	}

	return {
		'@context': 'https://schema.org',
		'@graph': graph,
	};
}
