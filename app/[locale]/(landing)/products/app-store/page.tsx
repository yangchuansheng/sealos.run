import type { Metadata } from 'next';
import {
	APPSTORE_PAGE_SIZE,
	buildAppStoreItemListJsonLd,
	packAppStoreDirectory,
	packAppStoreTemplates,
} from '@/libs/appstore/helpers';
import { getAppStoreTemplates, getAppStoreTrends } from '@/libs/appstore/utils';
import { Config } from '@/libs/config';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { buildStaticRouteBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import {
	DEFAULT_OG_IMAGE,
	DEFAULT_OG_IMAGE_URL,
	SEALOS_GLOBAL_URL,
	SITE_NAME,
	SITE_URL,
	serializeJsonLd,
} from '@/libs/seo/site';
import { ReqBgImage } from './assets';
import { AppStoreSearchExperience } from './sections/AppStoreSearchExperience';
import { CTASection } from './sections/CTASection';
import { FAQSection } from './sections/FAQSection';
import { RequestSection } from './sections/RequestSection';
import { TrendsSection } from './sections/TrendsSection';
import { faqs } from './utils/faqs';

const PAGE_PATH = '/products/app-store';

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';
	const templateCount = getAppStoreTemplates(locale).length;
	const title = `开源应用商店：${templateCount} 款 Docker 项目模板免配一键部署 - Sealos`;
	const description = `收录 ${templateCount} 款开源项目模板，已部署超 10 万应用实例。免写 YAML 一键上线 AI、数据库、博客、网盘与开发工具，自动配 HTTPS，首次下载登录并完成实名，赠 ¥10 余额。`;

	return {
		metadataBase: new URL(SITE_URL),
		title,
		description,
		alternates: {
			canonical: PAGE_PATH,
			languages: {
				'zh-CN': PAGE_PATH,
				zh: PAGE_PATH,
				en: `${SEALOS_GLOBAL_URL}${PAGE_PATH}/`,
				'x-default': `${SEALOS_GLOBAL_URL}${PAGE_PATH}/`,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: `${SITE_URL}${PAGE_PATH}`,
			title,
			description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title,
			description,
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

export default async function AppStorePage({ params }: { params: Promise<{ locale: string }> }) {
	const { locale } = await params;
	const templates = getAppStoreTemplates(locale);
	const trends = getAppStoreTrends(locale).slice(0, 5);
	const initialPackedTemplates = packAppStoreTemplates(templates.slice(0, APPSTORE_PAGE_SIZE));
	const directoryEntries = packAppStoreDirectory(templates);
	const templateRequestFormConfig = Config.pages.appstore.templateRequestForm;
	const jsonLd = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'CollectionPage',
				'@id': `${SITE_URL}${PAGE_PATH}#webpage`,
				url: `${SITE_URL}${PAGE_PATH}`,
				name: 'Sealos 应用商店',
				description: `Sealos 应用商店收录 ${templates.length} 款开源项目模板，已部署超 10 万应用实例。无需配置 YAML，搜索项目名称即可像安装 App 一样一键部署数据库、AI、博客、开发工具等开源应用。`,
				inLanguage: 'zh-CN',
				mainEntity: buildAppStoreItemListJsonLd(templates, SITE_URL, PAGE_PATH),
			},
			{
				'@type': 'SoftwareApplication',
				'@id': `${SITE_URL}${PAGE_PATH}#software`,
				name: 'Sealos App Store',
				applicationCategory: 'DeveloperApplication',
				operatingSystem: 'Cloud',
				url: `${SITE_URL}${PAGE_PATH}`,
				description: '提供开源项目模板一键部署能力的应用商店，适合快速安装数据库、AI、博客和开发工具等应用。',
				offers: {
					'@type': 'Offer',
					price: '0',
					priceCurrency: 'CNY',
					description: '注册即可开始使用',
				},
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${SITE_URL}${PAGE_PATH}#breadcrumb`,
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: SITE_URL,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: '产品',
						item: `${SITE_URL}/products`,
					},
					{
						'@type': 'ListItem',
						position: 3,
						name: '应用商店',
						item: `${SITE_URL}${PAGE_PATH}`,
					},
				],
			},
			{
				'@type': 'FAQPage',
				'@id': `${SITE_URL}${PAGE_PATH}#faq`,
				mainEntity: faqs.map((faq) => ({
					'@type': 'Question',
					name: faq.question,
					acceptedAnswer: {
						'@type': 'Answer',
						text: faq.answer,
					},
				})),
			},
		],
	};

	return (
		<div className='flex w-full flex-col'>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>
			<AppStoreSearchExperience
				initialPackedTemplates={initialPackedTemplates}
				directoryEntries={directoryEntries}
				locale={locale}
			>
				<section className='container mx-auto px-6 py-16'>
					<TrendsSection trends={trends} />
				</section>

				<section className='relative w-full overflow-hidden py-16'>
					<div className='pointer-events-none absolute inset-x-0 bottom-0 -z-10 select-none'>
						<div className='mx-auto w-full max-w-360 min-w-200'>
							<img
								src={ReqBgImage.src}
								alt=''
								width={ReqBgImage.width}
								height={ReqBgImage.height}
								loading='lazy'
								decoding='async'
								className='h-auto w-full'
							/>
						</div>
					</div>
					<div className='container mx-auto px-6'>
						<RequestSection templateRequestFormConfig={templateRequestFormConfig} />
					</div>
				</section>

				<section className='container mx-auto px-6 py-16'>
					<FAQSection />
				</section>
			</AppStoreSearchExperience>

			<section className='flex w-full flex-col items-center bg-zinc-100 py-12'>
				<div className='container mx-auto px-6'>
					<CTASection />
				</div>
			</section>
		</div>
	);
}
