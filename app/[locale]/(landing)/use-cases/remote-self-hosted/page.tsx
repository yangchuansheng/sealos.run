import type { Metadata } from 'next';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { getPrimaryLocale, isRoutingLocale } from '@/libs/i18n/routing';
import { serializeJsonLd } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { TopicBottomCtaSection } from '../_shared/TopicBottomCtaSection';
import { TopicChecklistClient } from '../_shared/TopicChecklistClient';
import { TopicFaqSection } from '../_shared/TopicFaqSection';
import { TopicHeroSection } from '../_shared/TopicHeroSection';
import { TopicHighlightsSection } from '../_shared/TopicHighlightsSection';
import { TopicPricingSection } from '../_shared/TopicPricingSection';
import { TopicStepsSection } from '../_shared/TopicStepsSection';
import {
	buildRemoteSelfHostedJsonLd,
	buildRemoteSelfHostedMetadata,
	REMOTE_SELF_HOSTED_PAGE_CONFIG,
} from './utils/config';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	return buildRemoteSelfHostedMetadata(isIndexableLocale);
}

export default async function RemoteSelfHostedPage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, downloads] = await Promise.all([
		params,
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);
	const isZh = isRoutingLocale(locale) && getPrimaryLocale(locale) === 'zh';
	const jsonLd = buildRemoteSelfHostedJsonLd();
	const config = REMOTE_SELF_HOSTED_PAGE_CONFIG;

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
				templateSlug='rustdesk'
			/>

			<TopicHighlightsSection config={config.highlights} />

			<TopicStepsSection
				config={config.steps}
				surface='muted'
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

			<TopicBottomCtaSection
				config={config.bottomCta}
				downloads={downloads}
				downloadsEnabled={appDownloadsEnabled}
				templateSlug='rustdesk'
			/>
		</div>
	);
}
