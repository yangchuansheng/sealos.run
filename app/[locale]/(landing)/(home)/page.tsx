import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { getAppStoreTemplates } from '@/libs/appstore/utils';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SEALOS_GLOBAL_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import { getStaticRouteLastModified } from '@/libs/seo/sitemap';
import { DownloadContent } from '../downloads/sections/DownloadContent';
import { DafeiyuCampaignBanner } from './components/DafeiyuCampaignBanner';

const APP_STORE_TEMPLATE_COUNT = getAppStoreTemplates('zh').length;
const TITLE = 'Sealos — AI Agent 云端部署、应用商店与按量付费云服务';
const DESCRIPTION = `Sealos 是面向开发者的 AI 原生云平台，提供内置云端部署 Agent、${APP_STORE_TEMPLATE_COUNT} 款开源应用模板、托管数据库与按量付费云托管，首次下载登录并完成实名，赠 ¥10 余额。`;
const HOME_CANONICAL_URL = `${SITE_URL}/`;
const GLOBAL_HOME_URL = `${SEALOS_GLOBAL_URL}/`;

const geist = Geist({ subsets: ['latin'], display: 'swap' });

export const revalidate = 300;

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: TITLE,
	description: DESCRIPTION,
	keywords: ['Sealos', 'Sealos Agent', 'AI 代码上线', '云端部署', 'Kubernetes', '应用部署', '数据库托管', 'AI Proxy'],
	// Root canonical, hreflang, and og:url tags are rendered directly in HomePage below so React 19
	// hoists them into <head> with exact trailing slashes (`https://sealos.cn/` and `https://sealos.io/`),
	// bypassing Next.js Metadata API's `resolve-url` stripping of `/` on root URLs.
	openGraph: {
		type: 'website',
		siteName: SITE_NAME,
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
	other: buildBaiduDateUpdateMeta(getStaticRouteLastModified('/')),
};

const jsonLd = {
	'@context': 'https://schema.org',
	'@graph': [
		{
			'@type': 'Organization',
			'@id': `${SITE_URL}/#organization`,
			name: SITE_NAME,
			url: HOME_CANONICAL_URL,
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
			url: HOME_CANONICAL_URL,
			name: TITLE,
			description: DESCRIPTION,
			inLanguage: 'zh-CN',
			publisher: { '@id': `${SITE_URL}/#organization` },
		},
		{
			'@type': 'SoftwareApplication',
			name: 'Sealos',
			applicationCategory: 'DeveloperApplication',
			operatingSystem: 'macOS, Windows',
			url: HOME_CANONICAL_URL,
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
			<link
				rel='canonical'
				href={HOME_CANONICAL_URL}
			/>
			<meta
				property='og:url'
				content={HOME_CANONICAL_URL}
			/>
			<link
				rel='alternate'
				hrefLang='zh-CN'
				href={HOME_CANONICAL_URL}
			/>
			<link
				rel='alternate'
				hrefLang='zh'
				href={HOME_CANONICAL_URL}
			/>
			<link
				rel='alternate'
				hrefLang='en'
				href={GLOBAL_HOME_URL}
			/>
			<link
				rel='alternate'
				hrefLang='x-default'
				href={GLOBAL_HOME_URL}
			/>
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
