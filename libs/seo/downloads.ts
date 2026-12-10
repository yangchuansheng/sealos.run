import { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL } from './site.ts';

export { ORGANIZATION_SAME_AS, SITE_NAME, SITE_URL };

export const DOWNLOADS_PATH = '/downloads';
export const DOWNLOADS_CANONICAL_URL = `${SITE_URL}${DOWNLOADS_PATH}`;

export const DOWNLOADS_META = {
	title: 'Sealos Desktop 下载 — macOS 与 Windows 官方客户端安装包',
	description:
		'下载 Sealos Desktop 官方桌面客户端，提供 macOS（Apple Silicon / Intel）与 Windows（64 位）最新正式版直链、SHA-512 校验值、安装步骤与常见问题，首次登录实名即赠 ¥10 体验金。',
	h1: '下载 Sealos Desktop',
	lead: '提供 macOS（Apple 芯片 / Intel）与 Windows 64 位官方安装包。安装后直接连接本地项目，用自然语言完成构建、依赖配置与云端上线。',
} as const;

export interface DownloadFaqItem {
	question: string;
	answer: string;
}

export const DOWNLOADS_FAQS: readonly DownloadFaqItem[] = [
	{
		question: 'Mac 应该下载 Apple 芯片版还是 Intel 芯片版？',
		answer: '点击 Mac 屏幕左上角苹果图标，选择「关于本机」查看「芯片」或「处理器」字段：显示 Apple M1 / M2 / M3 / M4 等 M 系列芯片请选择「macOS（Apple 芯片）」；显示 Intel Core 处理器请选择「macOS（Intel 芯片）」。',
	},
	{
		question: '下载后如何核对安装包完整性？',
		answer: '每个平台安装包卡片均提供与官方发布清单同步的 Base64 格式 SHA-512 校验值。下载完成后，macOS 可在终端执行 openssl dgst -sha512 -binary <安装包路径> | openssl base64 -A 直接得到同格式 Base64 校验值；Windows 可运行 certutil -hashfile <安装包路径> SHA512 并将输出的十六进制哈希转为 Base64 核对，确认文件完整无损。',
	},
	{
		question: 'macOS 打开提示无法验证，或 Windows 弹出安全提醒怎么办？',
		answer: '请确认安装包来自本页官方直链并核对校验值。若 macOS 首次启动拦截，可在「系统设置 → 隐私与安全性」中点击「仍要打开」；若 Windows SmartScreen 弹出提醒，点击「更多信息」后选择「仍要运行」即可继续安装。',
	},
	{
		question: 'Linux 用户目前可以使用 Sealos 吗？',
		answer: '当前暂未提供 Linux 桌面端安装包。Linux 用户可直接通过浏览器访问 Sealos 网页端控制台（cloud.sealos.run）使用应用商店、托管数据库、DevBox 与对象存储等全部云端能力，也可在终端安装使用 sealos CLI。',
	},
	{
		question: 'Sealos Desktop 收费吗？¥10 首登体验金如何领取？',
		answer: 'Sealos Desktop 客户端本身免费下载使用，云端计算与存储资源严格按量计费、无固定月租。新用户首次下载登录 Sealos Desktop 并完成实名认证后，系统会自动发放 ¥10 永久有效体验金，可直接抵扣线上资源消耗。',
	},
	{
		question: '桌面端与网页端控制台有什么区别？数据互通吗？',
		answer: '两者共用同一 Sealos 账号、工作空间与云端资源，数据实时互通。桌面端额外支持直接读取你电脑里的本地代码目录，并由内置 Agent 协助构建、配置依赖与排障；网页端无需安装，打开浏览器即可随时管理云端应用。',
	},
] as const;

export function buildDownloadsJsonLd(releaseInfo?: { version?: string; releaseDate?: string }) {
	const softwareApplication: Record<string, unknown> = {
		'@type': 'SoftwareApplication',
		'@id': `${DOWNLOADS_CANONICAL_URL}#software`,
		name: 'Sealos Desktop',
		applicationCategory: 'DeveloperApplication',
		operatingSystem: 'macOS (Apple Silicon, Intel), Windows 10, Windows 11',
		url: DOWNLOADS_CANONICAL_URL,
		downloadUrl: DOWNLOADS_CANONICAL_URL,
		description: DOWNLOADS_META.description,
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'CNY',
			description: '客户端免费下载，云端资源按量计费，首次登录实名赠 ¥10 体验金',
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
						name: 'Sealos Desktop 下载',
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
