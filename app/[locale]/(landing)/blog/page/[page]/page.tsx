import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { buildBlogPageHref, getBlogTotalPages, parseBlogPageParam } from '@/libs/blog/pagination';
import { getAllPosts } from '@/libs/blog/utils';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import CategoriesAndListSection from '../../sections/CategoriesAndListSection';
import CTABannerSection from '../../sections/CTABannerSection';
import HeroSection from '../../sections/HeroSection';

export const revalidate = 30;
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
	const parsedPage = parseBlogPageParam(rawPage);
	if (parsedPage === null || parsedPage === 1) {
		return {
			robots: { index: false, follow: false },
		};
	}

	const posts = await getAllPosts(locale);
	const totalPages = getBlogTotalPages(posts.length);
	if (parsedPage > totalPages) {
		return {
			robots: { index: false, follow: false },
		};
	}

	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';
	const pagePath = buildBlogPageHref(parsedPage);
	const title = `Sealos 博客（第 ${parsedPage} 页）- 云原生与 AI 实践 - Sealos`;
	const description =
		'Sealos 博客分享云原生、Kubernetes、AI 应用、数据库、运维实践与产品更新，帮助开发者和团队更高效地完成开发、部署与交付。';
	const dateUpdateMeta = buildBaiduDateUpdateMeta(posts[0]?.date);

	return {
		metadataBase: new URL(SITE_URL),
		title,
		description,
		alternates: {
			canonical: pagePath,
			languages: {
				'zh-CN': pagePath,
				zh: pagePath,
				'x-default': pagePath,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: `${SITE_URL}${pagePath}`,
			title,
			description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title,
			description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
			googleBot: {
				index: isIndexableLocale,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export default async function BlogPaginatedPage({ params }: { params: Promise<{ locale: string; page: string }> }) {
	const { locale, page: rawPage } = await params;
	const parsedPage = parseBlogPageParam(rawPage);
	if (parsedPage === null) {
		notFound();
	}
	if (parsedPage === 1) {
		permanentRedirect('/blog');
	}

	const posts = await getAllPosts(locale);
	const totalPages = getBlogTotalPages(posts.length);
	if (parsedPage > totalPages) {
		notFound();
	}

	const pagePath = buildBlogPageHref(parsedPage);
	const jsonLd = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'CollectionPage',
				'@id': `${SITE_URL}${pagePath}#webpage`,
				url: `${SITE_URL}${pagePath}`,
				name: `Sealos 博客（第 ${parsedPage} 页）`,
				description:
					'Sealos 博客分享云原生、Kubernetes、AI 应用、数据库、运维实践与产品更新，帮助开发者和团队更高效地完成开发、部署与交付。',
				inLanguage: 'zh-CN',
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${SITE_URL}${pagePath}#breadcrumb`,
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: SITE_URL,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: '博客',
						item: `${SITE_URL}/blog`,
					},
					{
						'@type': 'ListItem',
						position: 3,
						name: `第 ${parsedPage} 页`,
						item: `${SITE_URL}${pagePath}`,
					},
				],
			},
		],
	};

	return (
		<div className='min-h-screen'>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>
			<HeroSection
				locale={locale}
				isRoot={false}
				page={parsedPage}
			/>
			<CategoriesAndListSection
				locale={locale}
				currentPage={parsedPage}
			/>
			<CTABannerSection />
		</div>
	);
}
