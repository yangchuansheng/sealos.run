import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { DownloadContent } from '../downloads/sections/DownloadContent';
import { DafeiyuCampaignBanner } from './components/DafeiyuCampaignBanner';

const TITLE = '下载 Sealos Desktop — 让 Agent 负责上线与运维';
const DESCRIPTION =
	'Sealos Desktop 是专注业务上线与持续运维的专用 Agent。连接本地代码与云端资源，用自然语言完成部署、依赖创建与故障排查。';

const geist = Geist({ subsets: ['latin'], display: 'swap' });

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
		'云操作系统',
		'Kubernetes',
		'应用部署',
		'数据库托管',
		'AI Proxy',
	],
	alternates: {
		canonical: '/',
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
