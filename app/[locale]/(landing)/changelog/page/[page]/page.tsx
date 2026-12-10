import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import {
	buildChangelogPageHref,
	getChangelogTotalPages,
	parseChangelogPageParam,
	sliceChangelogReleasesForPage,
} from '@/libs/changelog/pagination';
import { getChangelogReleases } from '@/libs/changelog/releases';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import {
	buildChangelogCanonicalUrl,
	buildChangelogJsonLd,
	buildChangelogPageTitle,
	CHANGELOG_META,
	SITE_NAME,
	SITE_URL,
} from '@/libs/seo/changelog';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL } from '@/libs/seo/site';
import { ChangelogPageView } from '../../components/ChangelogPageView';

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
	return [];
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string; page: string }>;
}): Promise<Metadata> {
	const { locale, page: rawPage } = await params;
	const parsedPage = parseChangelogPageParam(rawPage);
	if (parsedPage === null || parsedPage === 1) {
		return {
			robots: { index: false, follow: false },
		};
	}

	const releases = await getChangelogReleases();
	const totalPages = getChangelogTotalPages(releases.length);
	if (parsedPage > totalPages) {
		return {
			robots: { index: false, follow: false },
		};
	}

	const isZh = getPrimaryLocale(locale) === 'zh';
	const pagePath = buildChangelogPageHref(parsedPage);
	const canonicalUrl = buildChangelogCanonicalUrl(parsedPage);
	const title = buildChangelogPageTitle(parsedPage);
	const dateUpdateMeta = buildBaiduDateUpdateMeta(releases[0]?.publishedAt);

	return {
		metadataBase: new URL(SITE_URL),
		title: {
			absolute: title,
		},
		description: CHANGELOG_META.description,
		alternates: {
			canonical: canonicalUrl,
			languages: {
				'zh-CN': canonicalUrl,
				'x-default': canonicalUrl,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			locale: 'zh_CN',
			title,
			description: CHANGELOG_META.description,
			url: canonicalUrl,
			images: [
				{
					url: DEFAULT_OG_IMAGE_URL,
					width: DEFAULT_OG_IMAGE.width,
					height: DEFAULT_OG_IMAGE.height,
					alt: title,
				},
			],
		},
		twitter: {
			card: 'summary_large_image',
			title,
			description: CHANGELOG_META.description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isZh,
			follow: true,
			googleBot: {
				index: isZh,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		other: {
			'sealos-canonical-path': pagePath,
			...(dateUpdateMeta ?? {}),
		},
	};
}

export default async function ChangelogPaginatedPage({
	params,
}: {
	params: Promise<{ locale: string; page: string }>;
}) {
	const { locale, page: rawPage } = await params;
	const parsedPage = parseChangelogPageParam(rawPage);
	if (parsedPage === null) {
		notFound();
	}
	if (parsedPage === 1) {
		permanentRedirect('/changelog');
	}

	const releases = await getChangelogReleases();
	const totalPages = getChangelogTotalPages(releases.length);
	if (parsedPage > totalPages) {
		notFound();
	}

	const isZh = getPrimaryLocale(locale) === 'zh';
	const pageReleases = sliceChangelogReleasesForPage(releases, parsedPage);
	const jsonLd = buildChangelogJsonLd({
		releases: pageReleases,
		latestRelease: releases[0],
		page: parsedPage,
	});

	return (
		<ChangelogPageView
			releases={releases}
			currentPage={parsedPage}
			totalPages={totalPages}
			isZh={isZh}
			jsonLd={jsonLd}
		/>
	);
}
