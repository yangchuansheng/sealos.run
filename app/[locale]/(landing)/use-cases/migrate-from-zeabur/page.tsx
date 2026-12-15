import type { Metadata } from 'next';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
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

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';
	const dateUpdateMeta = buildBaiduDateUpdateMeta(MIGRATION_META.dateModified);

	return {
		metadataBase: new URL(SITE_URL),
		title: MIGRATION_META.title,
		description: MIGRATION_META.description,
		alternates: {
			canonical: ZEABUR_MIGRATION_PATH,
			languages: {
				'zh-CN': ZEABUR_MIGRATION_PATH,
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
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export default async function MigrateFromZeaburPage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, downloads] = await Promise.all([
		params,
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);
	const isZh = getPrimaryLocale(locale) === 'zh';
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
				inviteHandoffHref={null}
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
			/>

			<PromptGuideSection
				topologies={MIGRATION_TOPOLOGIES}
				steps={MIGRATION_STEPS}
			/>

			<PitfallsSection />

			<CostEstimatorClient />

			<ComparisonSection />

			<section className='mx-auto w-full max-w-[1100px] px-6 pb-16'>
				<div className='rounded-2xl border border-zinc-200/85 bg-white px-5 py-5 sm:px-6'>
					<h2 className='text-lg font-semibold text-[#171717]'>迁移实操与平台裁决的分工</h2>
					<p className='mt-2 text-sm leading-relaxed text-zinc-600'>
						本页专注「已经决定迁出后怎么操作」。如果你还在比较全托管 Sealos 与自建 Zeabur OSS，先
						<Link
							href='/compare/zeabur'
							className='text-brand mx-1 font-medium underline-offset-4 hover:underline'
						>
							查看 Sealos vs Zeabur 的逐项裁决与真实账单
						</Link>
						，再回到本页按拓扑执行迁移。
					</p>
				</div>
			</section>

			<FaqAndCtaSection
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
			/>
		</div>
	);
}
