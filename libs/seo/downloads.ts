import { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL } from './site.ts';

export { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL };

export const DOWNLOADS_PATH = '/downloads';
export const DOWNLOADS_CANONICAL_URL = `${SITE_URL}${DOWNLOADS_PATH}`;

export const DOWNLOADS_META = {
	title: '下载 Sealos — macOS 与 Windows 官方安装包',
	description:
		'下载 Sealos 官方安装包，支持 macOS（Apple 芯片 / Intel）与 Windows（64 位），提供最新正式版直链、SHA-512 校验值与常见问题，首次下载登录并完成实名即赠 ¥10 余额。',
	h1: '下载 Sealos',
	lead: '连接本地项目，一句话完成构建、配置与云端上线。',
} as const;

export interface DownloadFaqItem {
	question: string;
	answer: string;
}

export const DOWNLOADS_FAQS: readonly DownloadFaqItem[] = [
	{
		question: 'Mac 应该下载 Apple 芯片版还是 Intel 芯片版？',
		answer: '点击屏幕左上角苹果图标，选择「关于本机」查看芯片信息：M1 / M2 / M3 / M4 等 M 系列芯片请选择「Mac (Apple 芯片)」；Intel 处理器请选择「Mac (Intel 芯片)」。',
	},
	{
		question: '下载后如何核对安装包完整性？',
		answer: '本页版本列表中的「SHA-512 校验」提供与官方发布清单同步的 Base64 校验值。macOS 可执行 openssl dgst -sha512 -binary <安装包路径> | openssl base64 -A 核对；Windows 可运行 certutil -hashfile <安装包路径> SHA512 并将结果转为 Base64 核对。',
	},
	{
		question: '下载 Sealos 收费吗？¥10 余额如何领取？',
		answer: '下载和使用 Sealos 免费，云端资源按量计费、无固定月租。首次下载登录并完成实名认证后，系统会自动发放 ¥10 余额。',
	},
	{
		question: '目前支持 Linux 吗？',
		answer: '暂不支持，目前仅提供 macOS（Apple 芯片 / Intel）与 Windows（64 位）版本。',
	},
] as const;

export function buildDownloadsJsonLd(releaseInfo?: { version?: string; releaseDate?: string }) {
	const softwareApplication: Record<string, unknown> = {
		'@type': 'SoftwareApplication',
		'@id': `${DOWNLOADS_CANONICAL_URL}#software`,
		name: 'Sealos',
		applicationCategory: 'DeveloperApplication',
		operatingSystem: 'macOS (Apple Silicon, Intel), Windows 10, Windows 11',
		url: DOWNLOADS_CANONICAL_URL,
		downloadUrl: DOWNLOADS_CANONICAL_URL,
		releaseNotes: `${SITE_URL}/changelog`,
		description: DOWNLOADS_META.description,
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'CNY',
			description: '免费下载使用，云端资源按量计费，首次下载登录并完成实名即赠 ¥10 余额',
		},
		publisher: { '@id': `${SITE_URL}/#organization` },
	};

	if (releaseInfo?.version) {
		softwareApplication['softwareVersion'] = releaseInfo.version;
	}
	if (releaseInfo?.releaseDate) {
		softwareApplication['datePublished'] = releaseInfo.releaseDate;
	}

	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Organization',
				'@id': `${SITE_URL}/#organization`,
				name: SITE_NAME,
				url: SITE_URL,
				logo: `${SITE_URL}/favicon/favicon-96x96.png`,
				sameAs: [...ORGANIZATION_SAME_AS],
			},
			{
				'@type': 'WebPage',
				'@id': `${DOWNLOADS_CANONICAL_URL}#webpage`,
				url: DOWNLOADS_CANONICAL_URL,
				name: DOWNLOADS_META.title,
				description: DOWNLOADS_META.description,
				inLanguage: 'zh-CN',
				isPartOf: { '@id': `${SITE_URL}/#website` },
				mainEntity: { '@id': `${DOWNLOADS_CANONICAL_URL}#software` },
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: `${SITE_URL}/`,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: '下载 Sealos',
						item: DOWNLOADS_CANONICAL_URL,
					},
				],
			},
			softwareApplication,
			{
				'@type': 'FAQPage',
				mainEntity: DOWNLOADS_FAQS.map((faq) => ({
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
}
