import type { Metadata } from 'next';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale, isRoutingLocale } from '@/libs/i18n/routing';
import { serializeJsonLd } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { TopicBottomCtaSection } from '../_shared/TopicBottomCtaSection';
import { TopicChecklistClient } from '../_shared/TopicChecklistClient';
import { TopicComparisonSection } from '../_shared/TopicComparisonSection';
import { TopicFaqSection } from '../_shared/TopicFaqSection';
import { TopicHeroSection } from '../_shared/TopicHeroSection';
import { TopicHighlightsSection } from '../_shared/TopicHighlightsSection';
import { TopicPricingSection } from '../_shared/TopicPricingSection';
import { TopicStepsSection } from '../_shared/TopicStepsSection';
import {
	buildZeaburAlternativeJsonLd,
	buildZeaburAlternativeMetadata,
	ZEABUR_ALTERNATIVE_PAGE_CONFIG,
} from './utils/config';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	return buildZeaburAlternativeMetadata(isIndexableLocale);
}

export default async function ZeaburAlternativePage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, downloads] = await Promise.all([
		params,
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);
	const isZh = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	const jsonLd = buildZeaburAlternativeJsonLd();
	const config = ZEABUR_ALTERNATIVE_PAGE_CONFIG;

	return (
		<div className='bg-background flex w-full flex-col'>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>
			)}

			<TopicHeroSection
				config={config.hero}
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
			/>

			<TopicHighlightsSection config={config.highlights} />

			{config.comparison && <TopicComparisonSection config={config.comparison} />}

			<TopicStepsSection
				config={config.steps}
				surface='white'
			/>

			<TopicChecklistClient
				title={config.checklist.title}
				subtitle={config.checklist.subtitle}
				items={config.checklist.items}
			/>

			<TopicPricingSection
				config={config.pricing}
				surface='muted'
			/>

			<section className='container mx-auto px-6 pb-16'>
				<div className='rounded-2xl border border-zinc-200/85 bg-white px-5 py-5 sm:px-6'>
					<h2 className='text-lg font-semibold text-[#171717]'>替代入口与选型裁决的分工</h2>
					<p className='mt-2 text-sm leading-relaxed text-zinc-600'>
						本页回答「Zeabur 停服后有哪些替代方向」；如果你要逐项比较 Sealos 与 Zeabur OSS
						的停服状态、Agent、数据库与真实账单，
						<Link
							href='/compare/zeabur'
							className='text-brand mx-1 font-medium underline-offset-4 hover:underline'
						>
							查看 Sealos vs Zeabur 选型裁决
						</Link>
						。确定方向后，再进入迁移实操页完成镜像重建、迁库与切流。
					</p>
				</div>
			</section>

			<TopicFaqSection
				config={config.faq}
				surface='white'
			/>

			<TopicBottomCtaSection
				config={config.bottomCta}
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
			/>
		</div>
	);
}
