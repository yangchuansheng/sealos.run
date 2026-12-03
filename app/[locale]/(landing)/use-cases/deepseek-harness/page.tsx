import type { Metadata } from 'next';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { HUB_CANONICAL_URL, HUB_PATH, SITE_NAME, SITE_URL } from '@/libs/seo/deepseek-harness';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { DafeiyuInteractiveHub } from './components/DafeiyuInteractiveHub';
import { CostAndComparisonSection } from './sections/CostAndComparisonSection';
import { FaqAndCtaSection } from './sections/FaqAndCtaSection';
import { HeroSection } from './sections/HeroSection';
import { PainPointsSection } from './sections/PainPointsSection';
import { buildDeepseekHarnessJsonLd, HUB_META } from './utils/cluster.config';
import { buildInviteHandoffHref, buildShareCopyPayload, parseValidInviteCode } from './utils/invite';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';

	return {
		metadataBase: new URL(SITE_URL),
		title: HUB_META.title,
		description: HUB_META.description,
		alternates: {
			canonical: HUB_PATH,
			languages: {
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
	};
}

export default async function DeepseekHarnessPage({
	params,
	searchParams,
}: {
	params: Promise<{ locale: string }>;
	searchParams: Promise<{ invite?: string | string[] }>;
}) {
	const [{ locale }, resolvedSearchParams, downloads] = await Promise.all([
		params,
		searchParams,
		getDesktopDownloads(),
	]);
	const isZh = getPrimaryLocale(locale) === 'zh';
	const validInviteCode = parseValidInviteCode(resolvedSearchParams.invite);
	const inviteHandoffHref = buildInviteHandoffHref(validInviteCode ?? undefined);
	const shareCopyPayload = buildShareCopyPayload(validInviteCode ?? undefined);
	const jsonLd = buildDeepseekHarnessJsonLd();

	return (
		<div className='bg-background flex w-full flex-col'>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
					dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
				/>
			)}

			<HeroSection
				downloads={downloads}
				inviteHandoffHref={inviteHandoffHref}
				shareCopyPayload={shareCopyPayload}
			/>

			<DafeiyuInteractiveHub />

			<PainPointsSection />

			<CostAndComparisonSection />

			<FaqAndCtaSection />
		</div>
	);
}
