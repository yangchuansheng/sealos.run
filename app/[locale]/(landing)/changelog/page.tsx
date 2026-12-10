import type { Metadata } from 'next';
import { getChangelogTotalPages, sliceChangelogReleasesForPage } from '@/libs/changelog/pagination';
import { getChangelogReleases } from '@/libs/changelog/releases';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import {
	buildChangelogJsonLd,
	CHANGELOG_CANONICAL_URL,
	CHANGELOG_META,
	CHANGELOG_PATH,
	SITE_NAME,
	SITE_URL,
} from '@/libs/seo/changelog';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL } from '@/libs/seo/site';
import { ChangelogPageView } from './components/ChangelogPageView';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const [{ locale }, releases] = await Promise.all([params, getChangelogReleases()]);
	const isZh = getPrimaryLocale(locale) === 'zh';
	const dateUpdateMeta = buildBaiduDateUpdateMeta(releases[0]?.publishedAt);

	return {
		metadataBase: new URL(SITE_URL),
		title: {
			absolute: CHANGELOG_META.title,
		},
		description: CHANGELOG_META.description,
		alternates: {
			canonical: CHANGELOG_CANONICAL_URL,
			languages: {
				'zh-CN': CHANGELOG_CANONICAL_URL,
				'x-default': CHANGELOG_CANONICAL_URL,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			locale: 'zh_CN',
			title: CHANGELOG_META.title,
			description: CHANGELOG_META.description,
			url: CHANGELOG_CANONICAL_URL,
			images: [
				{
					url: DEFAULT_OG_IMAGE_URL,
					width: DEFAULT_OG_IMAGE.width,
					height: DEFAULT_OG_IMAGE.height,
					alt: CHANGELOG_META.title,
				},
			],
		},
		twitter: {
			card: 'summary_large_image',
			title: CHANGELOG_META.title,
			description: CHANGELOG_META.description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isZh,
			follow: isZh,
			googleBot: {
				index: isZh,
				follow: isZh,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		other: {
			'sealos-canonical-path': CHANGELOG_PATH,
			...(dateUpdateMeta ?? {}),
		},
	};
}

export default async function ChangelogPage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, releases] = await Promise.all([params, getChangelogReleases()]);
	const isZh = getPrimaryLocale(locale) === 'zh';
	const totalPages = getChangelogTotalPages(releases.length);
	const pageReleases = sliceChangelogReleasesForPage(releases, 1);
	const jsonLd = buildChangelogJsonLd({
		releases: pageReleases,
		latestRelease: releases[0],
		page: 1,
	});

	return (
		<ChangelogPageView
			releases={releases}
			currentPage={1}
			totalPages={totalPages}
			isZh={isZh}
			jsonLd={jsonLd}
		/>
	);
}
