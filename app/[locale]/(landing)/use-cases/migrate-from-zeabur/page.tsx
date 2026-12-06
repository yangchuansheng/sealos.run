import type { Metadata } from 'next';
import {
	buildInviteHandoffHref,
	parseValidInviteCode,
} from '@/app/[locale]/(landing)/use-cases/deepseek-harness/utils/invite';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import {
	SITE_NAME,
	SITE_URL,
	ZEABUR_MIGRATION_CANONICAL_URL,
	ZEABUR_MIGRATION_PATH,
} from '@/libs/seo/migrate-from-zeabur';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, serializeJsonLd } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { CostEstimatorClient } from './components/CostEstimatorClient';
import { PromptGuideSection } from './components/PromptGuideSection';
import { ComparisonSection } from './sections/ComparisonSection';
import { FaqAndCtaSection } from './sections/FaqAndCtaSection';
import { HeroSection } from './sections/HeroSection';
import { PitfallsSection } from './sections/PitfallsSection';
import {
	buildZeaburMigrationJsonLd,
	MIGRATION_META,
	MIGRATION_STEPS,
	MIGRATION_TOPOLOGIES,
} from './utils/migration.config';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';

	return {
		metadataBase: new URL(SITE_URL),
		title: MIGRATION_META.title,
		description: MIGRATION_META.description,
		alternates: {
			canonical: ZEABUR_MIGRATION_PATH,
			languages: {
				zh: ZEABUR_MIGRATION_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: ZEABUR_MIGRATION_CANONICAL_URL,
			title: MIGRATION_META.title,
			description: MIGRATION_META.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: MIGRATION_META.title,
			description: MIGRATION_META.description,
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

export default async function MigrateFromZeaburPage({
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
	const jsonLd = buildZeaburMigrationJsonLd();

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
				downloads={downloads}
				inviteHandoffHref={inviteHandoffHref}
			/>

			<PromptGuideSection
				topologies={MIGRATION_TOPOLOGIES}
				steps={MIGRATION_STEPS}
			/>

			<PitfallsSection />

			<CostEstimatorClient />

			<ComparisonSection />

			<FaqAndCtaSection />
		</div>
	);
}
