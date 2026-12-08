import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SEALOS_GLOBAL_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { DownloadContent } from '../downloads/sections/DownloadContent';
import { DafeiyuCampaignBanner } from './components/DafeiyuCampaignBanner';

const TITLE = 'Sealos — AI Agent 云端部署、应用商店与按量付费云服务';
const DESCRIPTION =
	'Sealos 是面向开发者的 AI 原生云平台，提供 Sealos Desktop 桌面端 Agent、网页端控制台、300+ 开源应用模板、托管数据库与按量付费云托管，首登实名即领 ¥10 体验金。';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export const revalidate = 300;

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: TITLE,
	description: DESCRIPTION,
	keywords: [
		'Sealos',
		'Sealos Desktop',
		'Sealos Agent',
		'AI 代码上线',
		'云端部署',
		'Kubernetes',
		'应用部署',
		'数据库托管',
		'AI Proxy',
	],
	alternates: {
		canonical: '/',
		languages: {
			'zh-CN': '/',
			zh: '/',
			en: `${SEALOS_GLOBAL_URL}/`,
			'x-default': `${SEALOS_GLOBAL_URL}/`,
		},
	},
	openGraph: {
		type: 'website',
		siteName: SITE_NAME,
		url: SITE_URL,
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
};

const jsonLd = {
	'@context': 'https://schema.org',
	'@graph': [
		{
			'@type': 'Organization',
			'@id': `${SITE_URL}/#organization`,
			name: SITE_NAME,
			url: SITE_URL,
			logo: `${SITE_URL}/favicon/favicon-96x96.png`,
			description: DESCRIPTION,
			sameAs: [
				'https://github.com/labring/sealos',
				'https://x.com/Sealos_io',
				'https://discord.gg/wdUn538zVP',
				'https://www.youtube.com/@sealos_io',
			],
		},
		{
			'@type': 'WebSite',
			'@id': `${SITE_URL}/#website`,
			url: SITE_URL,
			name: TITLE,
			description: DESCRIPTION,
			inLanguage: 'zh-CN',
			publisher: { '@id': `${SITE_URL}/#organization` },
		},
		{
			'@type': 'SoftwareApplication',
			name: 'Sealos Desktop',
			applicationCategory: 'DeveloperApplication',
			operatingSystem: 'macOS, Windows',
			url: SITE_URL,
			description: DESCRIPTION,
			offers: {
				'@type': 'Offer',
				price: '0',
				priceCurrency: 'CNY',
				description: '免费下载，按量付费，免费开始',
			},
			publisher: { '@id': `${SITE_URL}/#organization` },
		},
	],
};

export default async function HomePage() {
	return (
		<>
			<DafeiyuCampaignBanner />
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data requires raw HTML injection
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>
			<div className={geist.className}>
				<DownloadContent />
			</div>
		</>
	);
}
