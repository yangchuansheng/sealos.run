import type { Metadata } from 'next';
import { appDownloadsEnabled } from '@/app/[locale]/(landing)/downloads/utils/download.config';
import { ArchitectureBoxIcon, FramedCheckIcon, MoreIcon, SealosBoxIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { VerticalDashedLine } from '@/libs/components/VerticalDashedLine';
import { Config } from '@/libs/config';
import { Link } from '@/libs/i18n/navigation';
import { buildStaticRouteBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { getDesktopDownloads } from '@/libs/utils/desktop-downloads';
import { FeaturesSectionWrapper } from '../(home)/components/FeaturesSectionWrapper';
import { ArchSection } from '../(home)/sections/ArchSection';
import { CTASection } from '../(home)/sections/CTASection';
import { ExamplesSection } from '../(home)/sections/ExamplesSection';
import { HeroSection } from '../(home)/sections/HeroSection';
import { OrgsSection } from '../(home)/sections/OrgsSection';
import { PrivateDeploySection } from '../(home)/sections/PrivateDeploySection';
import { SecuritySection } from '../(home)/sections/SecuritySection';

const PAGE_PATH = '/products';
export const revalidate = 300;
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
const TITLE = 'Sealos 产品全景 — 应用商店、数据库、DevBox 与 AI 网关';
const DESCRIPTION =
	'Sealos 是极低运维门槛的应用上线平台，提供应用商店、托管数据库、DevBox 云开发、对象存储与 AI Proxy，一键部署、免配置免运维、按量付费，帮你把产品稳定跑起来并陪它从 0 长到大。';

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: TITLE,
	description: DESCRIPTION,
	keywords: [
		'Sealos',
		'应用上线平台',
		'云原生',
		'Kubernetes',
		'应用部署',
		'云开发环境',
		'DevBox',
		'数据库托管',
		'对象存储',
		'AI Proxy',
		'Serverless',
		'私有云',
	],
	alternates: {
		canonical: PAGE_PATH,
		languages: {
			'zh-CN': PAGE_PATH,
			zh: PAGE_PATH,
		},
	},
	openGraph: {
		type: 'website',
		siteName: SITE_NAME,
		url: PAGE_URL,
		title: TITLE,
		description: DESCRIPTION,
		images: [DEFAULT_OG_IMAGE],
		locale: 'zh_CN',
	},
	twitter: {
		card: 'summary_large_image',
		site: '@Sealos_io',
		title: TITLE,
		description: DESCRIPTION,
		images: [DEFAULT_OG_IMAGE_URL],
	},
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			'max-image-preview': 'large',
			'max-snippet': -1,
			'max-video-preview': -1,
		},
	},
	other: buildStaticRouteBaiduDateUpdateMeta(PAGE_PATH),
};

const jsonLd = {
	'@context': 'https://schema.org',
	'@graph': [
		{
			'@type': 'SoftwareApplication',
			name: SITE_NAME,
			applicationCategory: 'DeveloperApplication',
			operatingSystem: 'Cloud',
			url: PAGE_URL,
			description: DESCRIPTION,
			offers: {
				'@type': 'Offer',
				price: '0',
				priceCurrency: 'CNY',
				description: '按量付费，免费开始',
			},
			publisher: { '@id': `${SITE_URL}/#organization` },
		},
		{
			'@type': 'BreadcrumbList',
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
					item: PAGE_URL,
				},
			],
		},
	],
};

export default async function ProductsPage() {
	const downloads = appDownloadsEnabled ? await getDesktopDownloads() : {};

	return (
		<div className='flex w-full flex-col'>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>
			<section>
				<HeroSection
					downloads={downloads}
					enabled={appDownloadsEnabled}
					webConsoleHref={Config.components.navbar.webConsoleLink}
					consoleTrackLabel='products_hero_console'
				/>
			</section>

			<section className='container mx-auto px-6 pt-7 pb-12 sm:pb-28'>
				<OrgsSection />
			</section>

			<section className='relative container mx-auto pr-6 pb-32 pl-16 sm:pl-24'>
				<VerticalDashedLine
					enableScrollAnimation
					mask={[['0rem', '1.75rem']]}
					className='w-6 [--icon-size:1.5rem] sm:w-12 sm:[--icon-scale-base:2]'
				>
					<Icon
						src={SealosBoxIcon}
						className='size-full'
					/>
				</VerticalDashedLine>

				<ExamplesSection />
			</section>

			<section className='relative container mx-auto h-340 pr-6 pb-28 pl-16 sm:h-300 sm:pl-32 lg:h-240 xl:h-188'>
				<FeaturesSectionWrapper />
			</section>

			<section className='relative container mx-auto pr-6 pb-28 pl-16 sm:pl-24'>
				<VerticalDashedLine
					enableScrollAnimation
					mask={[['0.3rem', '1.25rem']]}
					className='w-6 [--icon-size:1.5rem] sm:w-12 sm:[--icon-scale-base:2]'
				>
					<Icon
						src={ArchitectureBoxIcon}
						className='size-full'
					/>
				</VerticalDashedLine>

				<ArchSection />
			</section>

			<section className='relative container mx-auto pr-6 pb-28 pl-16 sm:pl-24'>
				<VerticalDashedLine
					enableScrollAnimation
					mask={[['0.275rem', '1.625rem']]}
					className='w-6 [--icon-size:1.5rem] sm:w-12 sm:[--icon-scale-base:2]'
				>
					<Icon
						src={FramedCheckIcon}
						className='size-full'
					/>
				</VerticalDashedLine>

				<SecuritySection />
			</section>

			<section className='relative container mx-auto pr-6 pb-16 pl-16 sm:pl-24'>
				<VerticalDashedLine
					enableScrollAnimation
					mask={[['0rem', '1.875rem']]}
					className='w-6 [--icon-size:1.5rem] sm:w-12 sm:[--icon-scale-base:2]'
				>
					<Icon
						src={MoreIcon}
						className='size-full'
					/>
				</VerticalDashedLine>

				<PrivateDeploySection />
			</section>

			<section className='container mx-auto px-6 pb-12'>
				<div className='border-border border-hairline rounded-xl border bg-zinc-50/70 px-6 py-5'>
					<h2 className='text-foreground text-sm font-semibold'>热门部署与对比指南</h2>
					<div className='mt-3 flex flex-wrap gap-x-6 gap-y-2.5 text-sm'>
						<Link
							href='/products/app-store/rustdesk'
							className='text-brand hover:underline'
						>
							RustDesk 远程桌面一键部署
						</Link>
						<Link
							href='/blog/rustdesk-self-host-server-port-key-acceptance'
							className='text-brand hover:underline'
						>
							RustDesk 端口与密钥验收指南
						</Link>
						<Link
							href='/compare/vercel'
							className='text-brand hover:underline'
						>
							Vercel 与 Sealos 对比
						</Link>
						<Link
							href='/use-cases/deepseek-harness'
							className='text-brand hover:underline'
						>
							DeepSeek 大肥鱼部署
						</Link>
						<Link
							href='/products/devbox'
							className='text-brand hover:underline'
						>
							DevBox 云开发环境
						</Link>
						<Link
							href='/products/aiproxy'
							className='text-brand hover:underline'
						>
							AI Proxy 模型网关
						</Link>
					</div>
				</div>
			</section>

			<section className='flex w-full flex-col items-center bg-zinc-100 py-12'>
				<div className='container mx-auto px-6'>
					<CTASection />
				</div>
			</section>
		</div>
	);
}
