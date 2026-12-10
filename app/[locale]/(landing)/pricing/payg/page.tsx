import type { Metadata } from 'next';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildStaticRouteBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { appDownloadsEnabled } from '../../downloads/utils/download.config';
import { CalculatorSection } from './sections/CalculatorSection';
import { CTASection } from './sections/CTASection';
import { FAQSection } from './sections/FAQSection';
import { HeroSection } from './sections/HeroSection';
import { RegionPricingTableSection } from './sections/RegionPricingTableSection';
import { formatUnitPriceCny, getLowestCpuRegionMeta } from './utils/payg.config';
import { paygFaqs } from './utils/payg.faq';

const PAGE_PATH = '/pricing/payg';

export const revalidate = 300;

const lowestCpuRegion = getLowestCpuRegionMeta();
const lowestCpuPrice = formatUnitPriceCny(lowestCpuRegion.prices.cpuCoreHour);

const metadataByLocale = {
	zh: {
		title: '低成本云服务器，0.5 核起按小时计费 - 应用部署成本计算器 - Sealos',
		description: `Sealos 按量计费云服务器，CPU 低至 ${lowestCpuPrice}/核·小时（${lowestCpuRegion.label}），0.5 核轻量配置即可起步，暂停不计费。在线计算器实时估算官网、SaaS、数据库与 AI 应用的部署成本，首登 Sealos Desktop 实名即领 ¥10 永久有效体验金。`,
		locale: 'zh_CN',
	},
} as const;

const faqJsonLd = {
	'@context': 'https://schema.org',
	'@type': 'FAQPage',
	mainEntity: paygFaqs.map((faq) => ({
		'@type': 'Question',
		name: faq.question,
		acceptedAnswer: {
			'@type': 'Answer',
			text: faq.answer,
		},
	})),
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const actualLocale = getPrimaryLocale(locale);
	const isIndexableLocale = actualLocale === 'zh';
	const canonicalPath = PAGE_PATH;
	const metadata = metadataByLocale.zh;

	return {
		metadataBase: new URL(SITE_URL),
		title: metadata.title,
		description: metadata.description,
		alternates: {
			canonical: canonicalPath,
			languages: {
				'zh-CN': PAGE_PATH,
				zh: PAGE_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: `${SITE_URL}${PAGE_PATH}`,
			title: metadata.title,
			description: metadata.description,
			images: [DEFAULT_OG_IMAGE],
			locale: metadata.locale,
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: metadata.title,
			description: metadata.description,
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
		other: buildStaticRouteBaiduDateUpdateMeta(PAGE_PATH),
	};
}

export default async function PaygPricingPage({ params }: { params: Promise<{ locale: string }> }) {
	const [{ locale }, downloads] = await Promise.all([
		params,
		appDownloadsEnabled ? getDesktopDownloads() : Promise.resolve({}),
	]);
	const actualLocale = getPrimaryLocale(locale);
	const shouldRenderSeoLocaleNotice = actualLocale !== 'zh';

	return (
		<div className='flex w-full flex-col'>
			{!shouldRenderSeoLocaleNotice && (
				<script
					type='application/ld+json'
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
					dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
				/>
			)}
			{shouldRenderSeoLocaleNotice && (
				<div className='sr-only'>
					This page currently uses the Chinese pricing content and canonical SEO version.
				</div>
			)}
			<section className='container mx-auto px-6 pt-16 pb-6'>
				<HeroSection
					downloads={downloads}
					downloadsEnabled={appDownloadsEnabled}
				/>
			</section>

			<section>
				<CalculatorSection
					downloads={downloads}
					downloadsEnabled={appDownloadsEnabled}
				/>
			</section>

			<section className='container mx-auto px-6 pt-16'>
				<RegionPricingTableSection />
			</section>

			<section className='container mx-auto px-6 py-16'>
				<FAQSection />
			</section>

			<section className='flex w-full flex-col items-center bg-zinc-100 py-12'>
				<div className='container mx-auto px-6'>
					<CTASection
						downloads={downloads}
						downloadsEnabled={appDownloadsEnabled}
					/>
				</div>
			</section>
		</div>
	);
}
