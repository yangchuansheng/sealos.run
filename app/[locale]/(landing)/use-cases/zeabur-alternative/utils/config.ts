import type { Metadata } from 'next';
import {
	calculateZeaburTierCost,
	ZEABUR_CREDIT_CNY,
	ZEABUR_INVITE_BONUS_CNY,
} from '@/libs/pricing/migrate-from-zeabur';
import { formatCny } from '@/libs/pricing/payg-prices';
import {
	ORGANIZATION_SAME_AS,
	SITE_NAME,
	SITE_URL,
	USE_CASES_PATH,
	ZEABUR_ALTERNATIVE_CANONICAL_URL,
	ZEABUR_ALTERNATIVE_DISCLAIMER,
	ZEABUR_ALTERNATIVE_PATH,
} from '@/libs/seo/ad-use-cases';
import { buildBaiduDateUpdateMeta } from '@/libs/seo/baidu';
import { ZEABUR_MIGRATION_PATH } from '@/libs/seo/migrate-from-zeabur';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL } from '@/libs/seo/site';
import type { TopicPageConfig } from '../../_shared/types';

const LAUNCHPAD_CREATE_URL = 'https://cloud.sealos.run/?openapp=system-applaunchpad%3F%2Fapp%2Fedit%3F';
const WORKORDER_URL = 'https://hzh.sealos.run/?openapp=system-workorder';

const liteBja = calculateZeaburTierCost('lite', 'bja');
const fullstackBja = calculateZeaburTierCost('fullstack', 'bja');

const liteMonthly = formatCny(liteBja.monthlyTotal);

const fullstackMonthly = formatCny(fullstackBja.monthlyTotal);

export const ZEABUR_ALTERNATIVE_META = {
	title: '寻找 Zeabur 替代平台？按项目架构选型与试跑指南 | Sealos',
	description: `寻找 Zeabur 国内替代平台？按源码、Docker 镜像、数据库、免备案节点与按量计费逐项对照 Sealos 承接能力，北京区轻量应用预估 ${liteMonthly}/月起，首登实名送 ¥${ZEABUR_CREDIT_CNY} 体验金，先试跑一个代表项目再决定迁移。`,
	datePublished: '2026-12-07',
	dateModified: '2026-12-07',
} as const;

export const ZEABUR_ALTERNATIVE_PAGE_CONFIG: TopicPageConfig = {
	hero: {
		breadcrumbLabel: 'Zeabur 替代选型',
		eyebrow: 'ZEABUR 替代选型',
		h1Lead: '寻找 Zeabur 替代？',
		h1Accent: '从你的项目开始选',
		subtitle:
			'源码、容器镜像、数据库和域名分别怎么承接？先看 Sealos 的部署路径、免备案区域与按量费用，用一个代表项目试清楚再迁。',
		primaryCta: {
			label: '查看 Zeabur 一键迁移实操',
			href: ZEABUR_MIGRATION_PATH,
			trackEvent: 'cta_click',
			trackLabel: 'zeabur_alt_to_migration',
		},
		secondaryCta: {
			label: '立即部署一个试跑项目',
			href: LAUNCHPAD_CREATE_URL,
			external: true,
			trackEvent: 'cta_click',
			trackLabel: 'zeabur_alt_try_launchpad',
		},
		rewardBadge: `首登实名送 ¥${ZEABUR_CREDIT_CNY} · 邀好友各得 ¥${ZEABUR_INVITE_BONUS_CNY} · 轻量应用预估 ${liteMonthly}/月起（无固定月租）`,
		highlights: ['源码 / 镜像 / 模板全承接', '支持新加坡免备案', '微信 / 支付宝按秒计费'],
		architecture: {
			sourceLabel: '你的项目',
			sourceHint: '源码 / 镜像 / 模板',
			workspaceTitle: 'Sealos Cloud 工作空间',
			workspaceBadge: '国内 + 新加坡',
			nodes: [
				{
					step: '01',
					title: '源码 / 镜像',
					detail: '本地代码、Git 仓库、Docker 镜像直拉运行',
				},
				{
					step: '02',
					title: '数据库 / 存储',
					detail: '托管 PostgreSQL、MySQL、Redis 与持久卷',
				},
				{
					step: '03',
					title: '域名与运维',
					detail: '自动 HTTPS 证书、实时日志、Web 终端',
				},
			],
		},
	},
	highlights: {
		heading: '按你的真实项目结构，逐项判断能不能接住',
		subtitle: '不用被营销参数绕晕，先对照入口方式、依赖资源和试跑验证三个关键维度。',
		items: [
			{
				number: '01',
				title: '按手上的项目选入口',
				description:
					'有源码，直接确认构建方式与监听端口通过 Git 或 Sealos Desktop 部署；有可运行 Docker 镜像，核对拉取凭证和启动参数直拉上线；用现成开源软件，直接从应用商店一键模板启动。',
			},
			{
				number: '02',
				title: '把依赖、网络与运维放在一起看',
				description:
					'选型时把数据库、持久存储、自定义域名、日志和日常维护放在同一张清单里。Sealos 将应用及相关云资源放在同一工作空间内管理，支持北京、广东、杭州低延迟节点与新加坡免备案节点。',
			},
			{
				number: '03',
				title: '先用一个代表项目试清楚',
				description:
					'无需一次性全量停服切换，先挑一个核心服务试跑验证构建、数据库读写、文件上传与实际小时账单，心里有底再安排其余服务迁移。',
			},
		],
	},
	comparison: {
		id: 'comparison',
		heading: '把现有 Zeabur 项目能力逐项对照',
		subtitle: '横向对照 Sealos、海外 PaaS 与自购 VPS 在接入、数据库、节点备案与计费上的真实差异。',
		table: {
			dimensionHeader: '评估维度',
			caption: 'Sealos、海外 PaaS 与自购 VPS 替代 Zeabur 的能力横向对比',
			columns: [
				{ label: 'Sealos（国内 + 新加坡）', badge: '推荐', highlighted: true },
				{ label: '海外 PaaS（如 Railway / Render）' },
				{ label: '自购 VPS 手工运维' },
			],
			rows: [
				{
					dimension: '代码与镜像接入',
					cells: [
						'支持本地代码、Git 仓库、Docker 镜像与应用商店模板',
						'支持 Git 与 Docker，部分高级构建/私库能力按档位收费',
						'需自行维护 Dockerfile、反向代理与部署脚本',
					],
				},
				{
					dimension: '数据库与持久存储',
					cells: [
						'同工作空间一键托管 PG / MySQL / Redis 与持久卷，跨服务内网免流量费',
						'多需按实例单独计费或挂接第三方托管数据库',
						'需自行安装、备份、升级与配置磁盘挂载',
					],
				},
				{
					dimension: '节点与域名备案',
					cells: [
						'北京/广东/杭州低延迟可选；无备案项目可选新加坡免备案节点 + 自动 HTTPS',
						'节点多在欧美/新加坡，国内直连延迟与波动较高',
						'国内机房需自行备案与配证书，海外节点需处理线路',
					],
				},
				{
					dimension: '计费与付款方式',
					cells: [
						`无固定月租，按秒按量计费（轻量预估 ${liteMonthly}/月起），微信/支付宝充值，首登送 ¥${ZEABUR_CREDIT_CNY}`,
						'普遍需绑定外币信用卡，存在月费套餐或休眠限制',
						'需按月/按年包机，低负载也持续整机付费',
					],
				},
				{
					dimension: '平台运维控制面',
					cells: [
						'统一控制台 + 日志/终端/AI 辅助迁移，无需手写 K8s YAML',
						'托管体验好但受限于平台配额与区域',
						'自由度高但监控、SSL、故障排查全靠人工',
					],
				},
			],
		},
	},
	steps: {
		id: 'steps',
		heading: '三步完成替代平台选型与试跑',
		subtitle: '先验证单个代表项目，再按节奏迁移其余服务，避免仓促切流踩坑。',
		ariaLabel: '三步完成替代平台选型与试跑',
		steps: [
			{
				stepNumber: '01',
				title: '对照部署方式',
				summary: '把源码、镜像、模板和依赖列成清单，找到对应入口。',
			},
			{
				stepNumber: '02',
				title: '试跑代表项目',
				summary: '验证构建、访问、数据库、文件上传和后台任务。',
			},
			{
				stepNumber: '03',
				title: '核对账单再全量迁移',
				summary: '按实际小时账单估算持续成本，进入正式迁移。',
			},
		],
	},
	checklist: {
		title: '选型前 6 项确认清单',
		subtitle: '逐项勾选你的项目条件，确认无盲区后再启动全量迁移。',
		items: [
			'部署入口与现有项目匹配',
			'数据库和持久存储方案已选定',
			'目标区域与备案条件已确认',
			'域名、HTTPS 与回调可接入',
			'代表项目已试运行通过',
			'长期按量费用已核算清楚',
		],
	},
	pricing: {
		id: 'pricing',
		heading: '无月租按量计费，先领体验金试跑',
		subtitle: '以北京可用区 720 小时/月公开单价估算，支持随时暂停停止算力扣费。',
		creditBanner: `首登实名即送 ¥${ZEABUR_CREDIT_CNY} 永久有效体验金 · 邀好友双方各得 ¥${ZEABUR_INVITE_BONUS_CNY}`,
		cards: [
			{
				id: 'lite',
				badge: '轻量起步',
				title: liteBja.tier.shortLabel,
				specSummary: liteBja.tier.specChips.join(' · '),
				monthlyAmountCny: liteBja.monthlyTotal,
				dailyAmountCny: liteBja.dailyAverage,
				creditCoverageText: `¥${ZEABUR_CREDIT_CNY} 体验金约覆盖 ${liteBja.creditCoverageDays} 天`,
				highlighted: true,
				breakdown: [
					{ label: '算力与持久卷（720h/月）', value: `预估 ${liteMonthly}/月` },
					{ label: 'HTTPS 默认域名入口', value: '内置自动签发' },
					{ label: '实例暂停后算力费', value: '¥0.00（仅留存储）' },
				],
				note: '适合静态站点、Webhook、轻接口与个人工具；先跑一个代表项目即可看清真实小时扣费。',
			},
			{
				id: 'fullstack',
				badge: '全栈带库',
				title: fullstackBja.tier.shortLabel,
				specSummary: fullstackBja.tier.specChips.join(' · '),
				monthlyAmountCny: fullstackBja.monthlyTotal,
				dailyAmountCny: fullstackBja.dailyAverage,
				creditCoverageText: `¥${ZEABUR_CREDIT_CNY} 体验金约覆盖 ${fullstackBja.creditCoverageDays} 天`,
				breakdown: [
					{ label: '应用 + 托管数据库与持久卷', value: `预估 ${fullstackMonthly}/月` },
					{ label: 'HTTPS 入口与自动证书', value: '内置自动签发' },
					{ label: '同工作空间跨服务内网流量', value: '免费' },
				],
				note: '适合 Next.js / FastAPI / Go 全栈带 PostgreSQL 或 MySQL 项目，应用与数据库同空间托管。',
			},
		],
		footnote:
			'以上为北京可用区按 720 小时/月公开单价计算的预估价，不含额外公网出网流量；可切换新加坡、杭州、广东等可用区，最终以控制台实际账单为准。',
		links: [
			{
				label: '查看完整按量计费标准',
				href: '/pricing/payg',
				trackEvent: 'cta_click',
				trackLabel: 'zeabur_alt_pricing_payg',
			},
			{
				label: '打开多区域费用估算器',
				href: `${ZEABUR_MIGRATION_PATH}#cost-estimator`,
				trackEvent: 'cta_click',
				trackLabel: 'zeabur_alt_cost_estimator',
			},
		],
	},
	faq: {
		heading: '常见问题',
		subtitle: '关于项目承接方式、节点备案、数据库与下一步迁移安排的解答。',
		items: [
			{
				question: 'Sealos 怎样承接原来的 Zeabur 项目？',
				answer: '可从本地代码、Git 仓库、Docker 镜像或应用商店模板启动；也可直接打开 Sealos Desktop，用内置 Agent 盘点服务清单、重打镜像并迁库。',
			},
			{
				question: '选替代平台时最先看哪几项？',
				answer: '先看现有服务和数据库能否完整迁入、是否支持持久存储，再对照节点延迟/免备案条件、计费透明度和付款方式。',
			},
			{
				question: '国内没有备案的域名能部署吗？',
				answer: '可以。国内业务有备案选北京、广东或杭州低延迟节点；暂未备案或面向海外访问的项目可直接选新加坡节点，自动签发 HTTPS 证书。',
			},
			{
				question: '确定选 Sealos 后，下一步怎么平滑迁移？',
				answer: '先用代表项目试跑验证，再进入「Zeabur 一键迁移指南」盘点服务与数据、校验备份、通过临时 HTTPS 验收后安排最终同步与域名切流。',
			},
		],
	},
	bottomCta: {
		headingPrefix: '首登实名送 ',
		headingHighlight: `¥${ZEABUR_CREDIT_CNY} 体验金`,
		headingSuffix: '，先试跑再迁移',
		disclaimer: ZEABUR_ALTERNATIVE_DISCLAIMER,
		primaryCta: {
			label: '进入迁移方案与下载',
			href: ZEABUR_MIGRATION_PATH,
			trackEvent: 'cta_click',
			trackLabel: 'zeabur_alt_bottom_migration',
		},
		secondaryCta: {
			label: '工单协助',
			href: WORKORDER_URL,
			external: true,
			trackEvent: 'cta_click',
			trackLabel: 'zeabur_alt_bottom_workorder',
		},
	},
};

export function buildZeaburAlternativeMetadata(isIndexableLocale: boolean): Metadata {
	const dateUpdateMeta = buildBaiduDateUpdateMeta(ZEABUR_ALTERNATIVE_META.dateModified);
	return {
		metadataBase: new URL(SITE_URL),
		title: ZEABUR_ALTERNATIVE_META.title,
		description: ZEABUR_ALTERNATIVE_META.description,
		alternates: {
			canonical: ZEABUR_ALTERNATIVE_PATH,
			languages: {
				'zh-CN': ZEABUR_ALTERNATIVE_PATH,
				zh: ZEABUR_ALTERNATIVE_PATH,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: ZEABUR_ALTERNATIVE_CANONICAL_URL,
			title: ZEABUR_ALTERNATIVE_META.title,
			description: ZEABUR_ALTERNATIVE_META.description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title: ZEABUR_ALTERNATIVE_META.title,
			description: ZEABUR_ALTERNATIVE_META.description,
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
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export function buildZeaburAlternativeJsonLd() {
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
				'@id': `${ZEABUR_ALTERNATIVE_CANONICAL_URL}#webpage`,
				url: ZEABUR_ALTERNATIVE_CANONICAL_URL,
				name: ZEABUR_ALTERNATIVE_META.title,
				description: ZEABUR_ALTERNATIVE_META.description,
				disambiguatingDescription: ZEABUR_ALTERNATIVE_DISCLAIMER,
				inLanguage: 'zh-CN',
				datePublished: ZEABUR_ALTERNATIVE_META.datePublished,
				dateModified: ZEABUR_ALTERNATIVE_META.dateModified,
				isPartOf: { '@id': `${SITE_URL}/#website` },
				about: { '@id': `${SITE_URL}/#organization` },
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${ZEABUR_ALTERNATIVE_CANONICAL_URL}#breadcrumb`,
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
						name: '使用场景',
						item: `${SITE_URL}${USE_CASES_PATH}`,
					},
					{
						'@type': 'ListItem',
						position: 3,
						name: 'Zeabur 替代选型',
						item: ZEABUR_ALTERNATIVE_CANONICAL_URL,
					},
				],
			},
			{
				'@type': 'FAQPage',
				'@id': `${ZEABUR_ALTERNATIVE_CANONICAL_URL}#faq`,
				mainEntity: ZEABUR_ALTERNATIVE_PAGE_CONFIG.faq.items.map((faq) => ({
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
