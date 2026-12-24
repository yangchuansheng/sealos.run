import type { Metadata } from 'next';
import type { StaticImageData } from 'next/image';
import { notFound } from 'next/navigation';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { DefaultBlogCoverImage } from '@/assets';
import { FramedCalendarIcon, FramedClockIcon, PersonIcon } from '@/assets/icons';
import { getRelatedAppStoreTemplatesForBlogPost } from '@/libs/appstore/blog-links';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { getBlogCategorySeoMeta } from '@/libs/blog/category-seo';
import { formatDate } from '@/libs/blog/date-utils';
import { getBlogFaqsMissingFromBody, getValidBlogFaqs } from '@/libs/blog/faq';
import { buildBlogCategoryPageHref } from '@/libs/blog/pagination';
import { buildBlogPostJsonLd, buildCanonicalBlogUrl } from '@/libs/blog/seo';
import type { BlogPost } from '@/libs/blog/types';
import { getPublishedPost, resolveBlogCategorySlug } from '@/libs/blog/utils';
import { DesktopConversionCta } from '@/libs/components/DesktopConversionCta';
import { H1DesktopStickyBar, H1InContentDownloadCard } from '@/libs/components/H1DownloadExperiment';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { getTranslations } from '@/libs/i18n/server';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { SPOKE_ARTICLES } from '@/libs/seo/deepseek-harness';
import { getGlobalBlogUrl } from '@/libs/seo/global-links';
import { computeH1MidBlockIndex, getH1BlogVariant } from '@/libs/seo/h1-experiment';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL, serializeJsonLd } from '@/libs/seo/site';
import { resolveBlogConversionTarget } from '@/libs/utils/console-links';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';
import { BlogMobileStickyBar, BlogTopActionBar, formatBlogConversionCopy } from './components/BlogConversionWidgets';
import { BlogFaqSection } from './components/BlogFaqSection';
import { BlogSidebar } from './components/BlogSidebar';
import { BlogViewTracker } from './components/BlogViewTracker';
import { DafeiyuClusterBanner } from './components/DafeiyuClusterBanner';
import { FeishuBlogRenderer } from './components/FeishuBlogRenderer';
import { TableOfContents } from './components/TableOfContents';
import { RelatedAppTemplatesSection } from './sections/RelatedAppTemplatesSection';

function getImageSrc(src: string | StaticImageData | undefined): string {
	if (!src) return '';
	if (typeof src === 'string') return src;
	return src.src;
}

export const revalidate = 30;
export const dynamicParams = true;

export function generateStaticParams() {
	return [];
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string; locale: string }>;
}): Promise<Metadata> {
	const { slug, locale } = await params;
	const post = await getPublishedPost(slug);
	if (!post) {
		return {
			robots: { index: false, follow: false },
		};
	}

	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';
	const normalizedUrl = `/blog/${post.slug}`;
	const canonicalUrl = buildCanonicalBlogUrl(normalizedUrl);
	const rawThumb = getImageSrc(post.thumbnail);
	const rasterThumb =
		rawThumb && !/\.svg(?:$|\?)/i.test(rawThumb)
			? rawThumb.startsWith('http')
				? rawThumb
				: `${SITE_URL}${rawThumb.startsWith('/') ? rawThumb : `/${rawThumb}`}`
			: undefined;
	const ogImages = rasterThumb ? [{ url: rasterThumb, alt: post.title || SITE_NAME }] : [DEFAULT_OG_IMAGE];
	const twitterImage = rasterThumb ?? DEFAULT_OG_IMAGE_URL;
	const dateUpdateMeta = buildBaiduDateUpdateMeta(post.date);
	const globalUrl = getGlobalBlogUrl(post.slug);

	return {
		metadataBase: new URL(SITE_URL),
		title: post.title,
		description: post.description,
		authors: post.author ? [{ name: post.author }] : undefined,
		alternates: {
			canonical: normalizedUrl,
			languages: {
				'zh-CN': normalizedUrl,
				zh: normalizedUrl,
				'x-default': globalUrl ?? normalizedUrl,
				...(globalUrl ? { en: globalUrl } : {}),
			},
		},
		openGraph: {
			siteName: SITE_NAME,
			url: canonicalUrl,
			title: post.title,
			description: post.description,
			type: 'article',
			publishedTime: post.date,
			images: ogImages,
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: post.title,
			description: post.description,
			images: [twitterImage],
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

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string; locale: string }> }) {
	const { slug, locale } = await params;
	const post = await getPublishedPost(slug);
	if (!post) {
		notFound();
	}

	const isDafeiyuSpoke = SPOKE_ARTICLES.some((article) => article.slug === post.slug);
	const t = await getTranslations({ locale });
	const normalizedUrl = `/blog/${post.slug}`;
	const currentPost: BlogPost = {
		title: post.title,
		description: post.description,
		date: post.date,
		author: post.author,
		category: post.category,
		categorySlug: post.categorySlug || resolveBlogCategorySlug(post.category),
		tags: post.tags,
		readingTime: post.readingTime,
		views: post.views,
		thumbnail: post.thumbnail || getImageSrc(DefaultBlogCoverImage),
		featured: post.featured,
		faqs: post.faqs,
		url: normalizedUrl,
		slug: post.slug,
	};
	const conversionTarget = resolveBlogConversionTarget({
		slug: currentPost.slug,
		title: currentPost.title,
		categorySlug: currentPost.categorySlug,
		tags: currentPost.tags,
		isDafeiyuSpoke,
	});
	const validFaqs = getValidBlogFaqs(currentPost.faqs);
	const missingFaqs = getBlogFaqsMissingFromBody(validFaqs, post.blocks);
	const templateDeeplink = conversionTarget.templateName
		? buildSealosTemplateDeeplink(conversionTarget.templateName)
		: null;
	const downloadsHref = buildDownloadsHrefForIntercept(currentPost.url, conversionTarget.templateName ?? null);
	const jsonLd = buildBlogPostJsonLd({
		title: currentPost.title,
		description: currentPost.description,
		url: currentPost.url,
		date: currentPost.date || undefined,
		author: currentPost.author || undefined,
		tags: currentPost.tags,
		faqs: validFaqs,
	});
	const isH1ExpB = getH1BlogVariant(currentPost.slug) === 'h1_exp_b';
	const h1Downloads = isH1ExpB && appDownloadsEnabled ? await getDesktopDownloads() : {};
	const h1MidIndex = isH1ExpB ? computeH1MidBlockIndex(post.blocks.length) : null;
	const h1Label = conversionTarget.templateLabel ?? '开源应用与后端服务';
	const relatedAppTemplates = getRelatedAppStoreTemplatesForBlogPost(currentPost, getAppStoreTemplates(locale), 3);

	return (
		<div className='flex min-h-screen justify-center'>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>
			<BlogViewTracker slug={currentPost.slug} />
			<div className='grid w-full grid-cols-1 px-4 pt-14 pb-28 sm:px-6 lg:max-w-7xl lg:grid-cols-[minmax(0,46rem)_18rem] lg:justify-center lg:gap-8 lg:pb-14 xl:max-w-[90rem] xl:grid-cols-[14rem_minmax(0,46rem)_18rem] xl:gap-8 2xl:max-w-[96rem] 2xl:grid-cols-[16rem_minmax(0,46rem)_19rem] 2xl:gap-10'>
				<div className='hidden xl:block'>
					<TableOfContents />
				</div>

				<article className='min-w-0'>
					<header className='mb-14 flex flex-col gap-6'>
						<h1 className='text-foreground text-3xl leading-none font-medium'>{post.title}</h1>

						<div className='flex flex-col gap-4'>
							<div className='text-foreground flex flex-wrap items-center gap-4 text-sm'>
								{!!post.author && (
									<div className='flex items-center gap-1'>
										<Icon
											src={PersonIcon}
											className='text-brand size-5'
										/>
										<span>{post.author}</span>
									</div>
								)}
								{!!post.date && (
									<div className='flex items-center gap-1'>
										<Icon
											src={FramedCalendarIcon}
											className='text-brand size-5'
										/>
										<span>{formatDate(post.date, locale)}</span>
									</div>
								)}
								{!!post.readingTime && (
									<div className='flex items-center gap-1'>
										<Icon
											src={FramedClockIcon}
											className='text-brand size-5'
										/>
										<span>
											{t('pages.blog.post.readingTime', {
												minutes: post.readingTime,
											})}
										</span>
									</div>
								)}
								{!!currentPost.categorySlug && (
									<Link
										href={buildBlogCategoryPageHref(currentPost.categorySlug)}
										className='border-border bg-secondary/40 text-foreground hover:border-brand hover:text-brand border px-2.5 py-0.5 text-xs transition-colors'
									>
										{getBlogCategorySeoMeta(currentPost.categorySlug).label}
									</Link>
								)}
							</div>

							{post.tags.length > 0 && (
								<div className='flex flex-wrap gap-2'>
									{post.tags.map((tag) => (
										<span
											key={tag}
											className='border-brand text-muted-foreground border border-dashed px-3 py-1 text-sm'
										>
											{tag}
										</span>
									))}
								</div>
							)}
						</div>
					</header>

					{isDafeiyuSpoke ? (
						<DafeiyuClusterBanner
							variant='top'
							currentSlug={currentPost.slug}
						/>
					) : (
						<BlogTopActionBar
							target={conversionTarget}
							sourcePath={currentPost.url}
						/>
					)}

					<div className='prose prose-zinc dark:prose-invert prose-headings:font-semibold prose-headings:text-foreground prose-p:text-muted-foreground prose-p:leading-6 prose-a:text-primary prose-strong:text-foreground max-w-none'>
						{h1MidIndex !== null ? (
							<>
								<FeishuBlogRenderer blocks={post.blocks.slice(0, h1MidIndex)} />
								<div className='not-prose'>
									<H1InContentDownloadCard
										label={h1Label}
										downloads={h1Downloads}
										downloadsHref={downloadsHref}
										templateSlug={conversionTarget.trackTemplateSlug}
										secondaryHref={downloadsHref}
										secondaryLabel='查看下载说明'
									/>
								</div>
								<FeishuBlogRenderer blocks={post.blocks.slice(h1MidIndex)} />
							</>
						) : (
							<FeishuBlogRenderer blocks={post.blocks} />
						)}
					</div>

					<RelatedAppTemplatesSection templates={relatedAppTemplates} />
					<BlogFaqSection faqs={missingFaqs} />

					{isDafeiyuSpoke ? (
						<DafeiyuClusterBanner
							variant='bottom'
							currentSlug={currentPost.slug}
						/>
					) : (
						<DesktopConversionCta
							ariaLabel='在 Sealos 上体验本文方案'
							className='mt-14'
							title={formatBlogConversionCopy(conversionTarget).headline}
							description={
								<>
									首次下载登录并完成实名，赠{' '}
									<strong className='text-foreground font-semibold'>¥10</strong>{' '}
									余额，按需付费、暂停不计费；下载 Sealos 即可一键部署模板。
								</>
							}
							templateSlug={conversionTarget.trackTemplateSlug}
							deeplinkHref={templateDeeplink}
							deeplinkButtonText={
								conversionTarget.templateLabel
									? `已安装？直接打开 ${conversionTarget.templateLabel} 部署页`
									: undefined
							}
							downloadsHref={downloadsHref}
							appStoreTrackLabel='blog_post_bottom_appstore'
							appStoreButtonText='浏览应用商店模板'
						/>
					)}
				</article>

				<div className='hidden lg:block'>
					<BlogSidebar
						currentPost={currentPost}
						locale={locale}
						conversionTarget={conversionTarget}
					/>
				</div>
			</div>
			<BlogMobileStickyBar
				target={conversionTarget}
				sourcePath={currentPost.url}
			/>
			{isH1ExpB && (
				<H1DesktopStickyBar
					label={h1Label}
					downloads={h1Downloads}
					downloadsHref={downloadsHref}
					templateSlug={conversionTarget.trackTemplateSlug}
				/>
			)}
		</div>
	);
}
