import type { Metadata } from 'next';
import Image from 'next/image';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { Config } from '@/libs/config';
import { Link } from '@/libs/i18n/navigation';
import { getPrimaryLocale } from '@/libs/i18n/routing';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL, serializeJsonLd } from '@/libs/seo/site';
import { ReqBgImage } from './assets';
import { AppStoreSearchExperience } from './sections/AppStoreSearchExperience';
import { CTASection } from './sections/CTASection';
import { FAQSection, faqs } from './sections/FAQSection';
import { RequestSection } from './sections/RequestSection';
import { TrendsSection } from './sections/TrendsSection';

const PAGE_PATH = '/products/app-store';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	const isIndexableLocale = getPrimaryLocale(locale) === 'zh';
	const title = '应用商店 - 1000+ 开源项目模板一键部署 - Sealos';
	const description =
		'Sealos 应用商店收录 1000+ 开源项目模板，已部署超 10 万应用实例。无需配置 YAML，搜索项目名称即可像安装 App 一样一键部署数据库、AI、博客、开发工具等开源应用。';

	return {
		metadataBase: new URL(SITE_URL),
		title,
		description,
		alternates: {
			canonical: PAGE_PATH,
			languages: { zh: PAGE_PATH },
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
	};
}

export default async function AppStorePage({
	params,
	searchParams,
}: {
	params: Promise<{ locale: string }>;
	searchParams: Promise<{ q?: string | string[] }>;
}) {
	const [{ locale }, resolvedSearchParams] = await Promise.all([params, searchParams]);
	const rawQuery = Array.isArray(resolvedSearchParams.q) ? resolvedSearchParams.q[0] : resolvedSearchParams.q;
	const initialQuery = rawQuery?.trim() || undefined;
	const templates = getAppStoreTemplates(locale);
	const templateRequestFormConfig = Config.pages.appstore.templateRequestForm;
	const jsonLd = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'CollectionPage',
				'@id': `${SITE_URL}${PAGE_PATH}#webpage`,
				url: `${SITE_URL}${PAGE_PATH}`,
				name: 'Sealos 应用商店',
				description:
					'Sealos 应用商店收录 1000+ 开源项目模板，已部署超 10 万应用实例。无需配置 YAML，搜索项目名称即可像安装 App 一样一键部署数据库、AI、博客、开发工具等开源应用。',
				inLanguage: 'zh-CN',
				mainEntity: {
					'@type': 'ItemList',
					numberOfItems: templates.length,
					itemListElement: templates.map((template, index) => ({
						'@type': 'ListItem',
						position: index + 1,
						name: template.title,
						url: `${SITE_URL}${PAGE_PATH}/${template.slug}`,
					})),
				},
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
				templates={templates}
				initialQuery={initialQuery}
			/>

			<section className='container mx-auto px-6 py-16'>
				<TrendsSection locale={locale} />
			</section>

			<section className='relative w-full overflow-hidden py-16'>
				<div className='pointer-events-none absolute inset-x-0 bottom-0 -z-10 select-none'>
					<div className='mx-auto w-full max-w-360 min-w-200'>
						<Image
							src={ReqBgImage}
							alt=''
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

			<section className='container mx-auto px-6 pb-12'>
				<details className='border-border border-hairline rounded-xl bg-zinc-50 px-5 py-4'>
					<summary className='text-foreground cursor-pointer text-sm font-medium select-none'>
						全部应用目录（{templates.length}）
					</summary>
					<nav
						aria-label='全部应用模板索引'
						className='mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
					>
						{templates.map((template) => (
							<Link
								key={template.slug}
								href={`${PAGE_PATH}/${template.slug}`}
								className='text-muted-foreground hover:text-brand truncate text-xs transition-colors'
							>
								{template.title}
							</Link>
						))}
					</nav>
				</details>
			</section>

			<section className='flex w-full flex-col items-center bg-zinc-100 py-12'>
				<div className='container mx-auto px-6'>
					<CTASection />
				</div>
			</section>
		</div>
	);
}
