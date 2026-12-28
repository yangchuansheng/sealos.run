import type { Metadata } from 'next';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildStaticRouteBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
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
		title: `云服务器按量计费价格表：CPU 低至 ${lowestCpuPrice}/核·小时 + 在线算价器 - Sealos`,
		description: `0.5 核起按小时按量计费，CPU 低至 ${lowestCpuPrice}/核·小时（${lowestCpuRegion.label}）。暂停应用后计算费用通常会停止，保留的存储卷仍可能计费。在线计算器实时估算网站、数据库与 AI 应用账单，首次下载登录并完成实名，赠 ¥10 余额。`,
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
	const { locale } = await params;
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
				<HeroSection />
			</section>

			<section>
				<CalculatorSection />
			</section>

			<section className='container mx-auto px-6 pt-16'>
				<RegionPricingTableSection />
			</section>

			<section className='container mx-auto px-6 pt-10'>
				<div className='rounded-2xl border border-zinc-200/85 bg-white px-5 py-4 sm:px-6'>
					<p className='text-sm leading-relaxed text-zinc-600'>
						不确定按量托管是否适合你的项目？
						<Link
							href='/compare/lightweight-server'
							className='text-brand ml-1 font-medium underline-offset-4 hover:underline'
						>
							对照轻量服务器与按量付费的在线时长、整机控制权与总成本
						</Link>
						，或
						<Link
							href='/compare'
							className='text-brand ml-1 font-medium underline-offset-4 hover:underline'
						>
							进入完整平台对比中心
						</Link>
						。
					</p>
				</div>
			</section>

			<section className='container mx-auto px-6 py-16'>
				<FAQSection />
			</section>

			<section className='flex w-full flex-col items-center bg-zinc-100 py-12'>
				<div className='container mx-auto px-6'>
					<CTASection />
				</div>
			</section>
		</div>
	);
}
