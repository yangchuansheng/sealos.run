import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { ChevronDownIcon } from '@/assets/icons';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { ReleaseNotesBody } from '@/libs/components/ReleaseNotesBody';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import {
	buildDownloadsJsonLd,
	DOWNLOADS_CANONICAL_URL,
	DOWNLOADS_FAQS,
	DOWNLOADS_META,
	DOWNLOADS_PATH,
	SITE_NAME,
	SITE_URL,
} from '@/libs/seo/downloads';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, serializeJsonLd } from '@/libs/seo/site';
import { isCircuitBrokenTemplateSlug } from '@/libs/utils/console-links';
import { type DesktopReleaseInfo, formatReleaseDateZh, getDesktopReleaseInfo } from '@/libs/utils/desktop-downloads';
import { cn } from '@/libs/utils/styling';
import faqStyles from '../use-cases/deepseek-harness/sections/FaqAccordion.module.css';
import { DownloadsPlatformCards } from './components/DownloadsPlatformCards';
import { HeroDemo } from './components/HeroDemo/HeroDemo';
import { appDownloadsEnabled } from './utils/download.config';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const [{ locale }, releaseInfo] = await Promise.all([
		params,
		appDownloadsEnabled
			? getDesktopReleaseInfo()
			: Promise.resolve<DesktopReleaseInfo>({ downloads: {}, assets: {} }),
	]);
	const isZh = getPrimaryLocale(locale) === 'zh';
	const dateUpdateMeta = buildBaiduDateUpdateMeta(releaseInfo.releaseDate);

	return {
		metadataBase: new URL(SITE_URL),
		title: {
			absolute: DOWNLOADS_META.title,
		},
		description: DOWNLOADS_META.description,
		alternates: {
			canonical: DOWNLOADS_CANONICAL_URL,
			languages: {
				'zh-CN': DOWNLOADS_CANONICAL_URL,
				'x-default': DOWNLOADS_CANONICAL_URL,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			locale: 'zh_CN',
			title: DOWNLOADS_META.title,
			description: DOWNLOADS_META.description,
			url: DOWNLOADS_CANONICAL_URL,
			images: [
				{
					url: DEFAULT_OG_IMAGE_URL,
					width: DEFAULT_OG_IMAGE.width,
					height: DEFAULT_OG_IMAGE.height,
					alt: DOWNLOADS_META.title,
				},
			],
		},
		twitter: {
			card: 'summary_large_image',
			title: DOWNLOADS_META.title,
			description: DOWNLOADS_META.description,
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
			'sealos-canonical-path': DOWNLOADS_PATH,
			...(dateUpdateMeta ?? {}),
		},
	};
}

export default async function DownloadsPage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, releaseInfo] = await Promise.all([
		params,
		appDownloadsEnabled
			? getDesktopReleaseInfo()
			: Promise.resolve<DesktopReleaseInfo>({ downloads: {}, assets: {} }),
	]);
	const isZh = getPrimaryLocale(locale) === 'zh';
	const formattedDate = formatReleaseDateZh(releaseInfo.releaseDate);
	const templateTitles: Record<string, string> = {};
	for (const item of getAppStoreTemplates(locale)) {
		if (isCircuitBrokenTemplateSlug(item.slug) || isCircuitBrokenTemplateSlug(item.templateName)) continue;
		templateTitles[item.slug.toLowerCase()] = item.title;
		templateTitles[item.templateName.toLowerCase()] = item.title;
	}
	const jsonLd = buildDownloadsJsonLd({
		version: releaseInfo.version,
		releaseDate: formattedDate,
	});

	return (
		<div className={cn(geist.className, 'w-full bg-[#fafafa] text-[#171717]')}>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>
			)}

			<DownloadsPlatformCards
				releaseInfo={releaseInfo}
				enabled={appDownloadsEnabled}
				h1={DOWNLOADS_META.h1}
				lead={DOWNLOADS_META.lead}
				preview={<HeroDemo />}
				templateTitles={templateTitles}
			/>

			{releaseInfo.releaseNotes && releaseInfo.releaseNotes.sections.length > 0 && (
				<section
					id='changelog'
					aria-labelledby='downloads-changelog-heading'
					className='mx-auto w-full max-w-[1164px] scroll-mt-20 px-5 pt-2 pb-12 sm:px-8 sm:pb-16'
				>
					<div className='grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12'>
						<div>
							<h2
								id='downloads-changelog-heading'
								className='text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#171717] sm:text-[26px]'
							>
								更新日志
							</h2>
							<div className='mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 tabular-nums'>
								{releaseInfo.version && (
									<Link
										href={`/changelog#v${releaseInfo.version}`}
										className='rounded-full bg-[#f5f8ff] px-2.5 py-0.5 font-medium text-[#005bff] ring-1 ring-[#005bff]/15 transition-colors ring-inset hover:bg-[#eaf1ff]'
									>
										v{releaseInfo.version}
									</Link>
								)}
								{formattedDate && <span className='font-mono text-zinc-400'>{formattedDate}</span>}
							</div>
							<Link
								href='/changelog'
								className='mt-4 inline-flex items-center gap-1 text-[13.5px] font-medium text-[#005bff] hover:underline'
							>
								<span>查看全部历史更新日志</span>
								<span aria-hidden='true'>→</span>
							</Link>
						</div>

						<div className='rounded-2xl border border-zinc-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-7'>
							<ReleaseNotesBody sections={releaseInfo.releaseNotes.sections} />
						</div>
					</div>
				</section>
			)}

			<section
				id='faq'
				aria-labelledby='downloads-faq-heading'
				className='mx-auto w-full max-w-[1164px] scroll-mt-20 px-5 pt-4 pb-14 sm:px-8 sm:pb-16'
			>
				<div className='grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12'>
					<div>
						<h2
							id='downloads-faq-heading'
							className='text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#171717] sm:text-[26px]'
						>
							常见问题
						</h2>
						<p className='mt-2 text-sm leading-relaxed text-zinc-500'>安装选型、完整性校验与计费说明</p>
					</div>

					<div className='divide-y divide-zinc-200/85 border-y border-zinc-200/85'>
						{DOWNLOADS_FAQS.map((faq, index) => (
							<details
								key={faq.question}
								className={cn(faqStyles['item'], 'group')}
							>
								<summary className='flex cursor-pointer list-none items-center justify-between gap-4 py-[18px] text-[15.5px] leading-snug font-medium text-[#171717] transition-colors hover:text-[#005bff] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#005bff] sm:text-[16px] [&::-webkit-details-marker]:hidden'>
									<span className='flex min-w-0 items-baseline gap-3.5 text-pretty'>
										<span className='shrink-0 font-mono text-xs font-medium text-zinc-400 tabular-nums transition-colors group-open:text-[#005bff]'>
											{String(index + 1).padStart(2, '0')}
										</span>
										<span>{faq.question}</span>
									</span>
									<Icon
										src={ChevronDownIcon}
										className='size-4 shrink-0 text-zinc-400 transition-all duration-200 group-hover:text-[#005bff] group-open:rotate-180 group-open:text-[#005bff]'
										aria-hidden
									/>
								</summary>
								<p className='m-0 max-w-[760px] pr-6 pb-5 pl-8 text-[14.5px] leading-[1.75] text-zinc-600'>
									{faq.answer}
								</p>
							</details>
						))}
					</div>
				</div>
			</section>
		</div>
	);
}
