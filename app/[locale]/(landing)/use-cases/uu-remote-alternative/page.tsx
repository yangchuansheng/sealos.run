import type { Metadata } from 'next';
import { getPrimaryLocale, isRoutingLocale } from '@/libs/i18n/routing';
import { serializeJsonLd } from '@/libs/seo/site';
import { TopicBottomCtaSection } from '../_shared/TopicBottomCtaSection';
import { TopicChecklistClient } from '../_shared/TopicChecklistClient';
import { TopicComparisonSection } from '../_shared/TopicComparisonSection';
import { TopicFaqSection } from '../_shared/TopicFaqSection';
import { TopicHeroSection } from '../_shared/TopicHeroSection';
import { TopicHighlightsSection } from '../_shared/TopicHighlightsSection';
import { TopicPricingSection } from '../_shared/TopicPricingSection';
import { TopicStepsSection } from '../_shared/TopicStepsSection';
import {
	buildUuRemoteAlternativeJsonLd,
	buildUuRemoteAlternativeMetadata,
	UU_REMOTE_ALTERNATIVE_PAGE_CONFIG,
} from './utils/config';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	return buildUuRemoteAlternativeMetadata(isIndexableLocale);
}

export default async function UuRemoteAlternativePage({ params }: { params: Promise<{ locale: string }> }) {
	const { locale } = await params;
	const isZh = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	const jsonLd = buildUuRemoteAlternativeJsonLd();
	const config = UU_REMOTE_ALTERNATIVE_PAGE_CONFIG;

	return (
		<div className='bg-background flex w-full flex-col'>
			{isZh && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>
			)}

			<TopicHeroSection config={config.hero} />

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

			<TopicFaqSection
				config={config.faq}
				surface='white'
			/>

			<TopicBottomCtaSection config={config.bottomCta} />
		</div>
	);
}
