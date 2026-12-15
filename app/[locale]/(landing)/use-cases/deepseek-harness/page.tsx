import type { Metadata } from 'next';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { HUB_CANONICAL_URL, HUB_PATH, SITE_NAME, SITE_URL } from '@/libs/seo/deepseek-harness';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, serializeJsonLd } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { DafeiyuInteractiveHub } from './components/DafeiyuInteractiveHub';
import { CostAndComparisonSection } from './sections/CostAndComparisonSection';
import { FaqAndCtaSection } from './sections/FaqAndCtaSection';
import { HeroSection } from './sections/HeroSection';
import { PainPointsSection } from './sections/PainPointsSection';
import { buildDeepseekHarnessJsonLd, HUB_META } from './utils/cluster.config';
import { buildShareCopyPayload } from './utils/invite';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';
	const dateUpdateMeta = buildBaiduDateUpdateMeta(HUB_META.dateModified);

	return {
		metadataBase: new URL(SITE_URL),
		title: HUB_META.title,
		description: HUB_META.description,
		alternates: {
			canonical: HUB_PATH,
			languages: {
				'zh-CN': HUB_PATH,
				zh: HUB_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: HUB_CANONICAL_URL,
			title: HUB_META.title,
			description: HUB_META.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: HUB_META.title,
			description: HUB_META.description,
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

export default async function DeepseekHarnessPage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, downloads] = await Promise.all([
		params,
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);
	const isZh = getPrimaryLocale(locale) === 'zh';
	const shareCopyPayload = buildShareCopyPayload(undefined);
	const jsonLd = buildDeepseekHarnessJsonLd();

	return (
		<div className='bg-background flex w-full flex-col'>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>
			)}

			<HeroSection
				inviteHandoffHref={null}
				shareCopyPayload={shareCopyPayload}
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
			/>

			<DafeiyuInteractiveHub />

			<PainPointsSection />

			<CostAndComparisonSection />

			<FaqAndCtaSection
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
			/>
		</div>
	);
}
