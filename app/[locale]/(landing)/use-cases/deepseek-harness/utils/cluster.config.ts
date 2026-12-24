import {
	ASTRBOT_BASIC_BJA_COST,
	ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY,
	calculateTierCost,
} from '@/libs/pricing/deepseek-harness';
import { formatEstimatedMonthlyPrice } from '@/libs/pricing/payg-prices';
import {
	GEO_DEFINITION_BLOCK,
	HUB_CANONICAL_URL,
	ORGANIZATION_SAME_AS,
	SITE_NAME,
	SITE_URL,
	USE_CASES_PATH,
} from '@/libs/seo/deepseek-harness';

const astrbotBasicBja = ASTRBOT_BASIC_BJA_COST;
const maibotBjaMonthly = formatEstimatedMonthlyPrice(calculateTierCost('maibot-companion', 'bja').monthlyTotal);
const dshBjaMonthly = formatEstimatedMonthlyPrice(calculateTierCost('dsh-standard', 'bja').monthlyTotal);

export const HUB_META = {
	title: `DeepSeek 大肥鱼云端部署：${ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY} 24 小时在线 - Sealos`,
	description: `关电脑也不掉线。用 Sealos 模板一键部署 AstrBot、DeepSeek Harness 或 MaiBot，内置 Agent 帮你接 QQ、装插件和排障；北京区${ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY}，首次下载登录并完成实名，赠 ¥10 余额（可免费养约 2 个月），邀好友完成首登实名双方各得 ¥5 邀请奖励。`,
	h1: '给你的大肥鱼一个 24 小时在线的云端小窝',
	lead: '面向 AstrBot、DeepSeek Harness（DSH）与 MaiBot 玩家的零运维云端部署方案——模板一键部署，内置 Agent 帮你接 QQ、装插件并实现 24 小时在线。',
	datePublished: '2026-11-19',
	dateModified: '2026-12-10',
} as const;

export const REWARD_BADGE_TEXT = `首次下载登录并完成实名，赠 ¥10 余额 · 邀好友各得 ¥5 邀请奖励 · ${ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY}`;
export const INVITE_ACTIVE_TEXT = '好友邀请已生效 · 首次下载登录并完成实名，赠 ¥10 余额，双方另各得 ¥5 邀请奖励';
export const HERO_LEAD = '电脑关机也在线，重启不失忆。模板一键部署，接 QQ、装插件交给 Agent。';
export const INDEPENDENT_DISCLAIMER = '本页面为开源社区生态云端部署方案，独立于 DeepSeek 官方。';
export const DEEPSEEK_HARNESS_DOWNLOADS_HREF = '/downloads?from=/use-cases/deepseek-harness';

export interface PainPointItem {
	id: 'env-errors' | 'offline-disconnect' | 'memory-loss' | 'share-diary';
	painTitle: string;
	metric: string;
}

export const PAIN_POINTS: readonly PainPointItem[] = [
	{
		id: 'env-errors',
		painTitle: '选模板点部署，告别配环境报错',
		metric: '3 分钟上线',
	},
	{
		id: 'offline-disconnect',
		painTitle: '合盖断电照常运行，不掉线',
		metric: '24 小时在线',
	},
	{
		id: 'memory-loss',
		painTitle: '默认持久卷，重启升级不丢记录',
		metric: '重启不失忆',
	},
	{
		id: 'share-diary',
		painTitle: '说中文让 Agent 接 QQ、装插件',
		metric: 'Agent 帮配置',
	},
] as const;

export interface DeployStepItem {
	stepNumber: string;
	duration: string;
	name: string;
	summary: string;
}

export const DEEPSEEK_HARNESS_STEPS: readonly DeployStepItem[] = [
	{
		stepNumber: '01',
		duration: '1 分钟',
		name: '在 Sealos 应用商店一键部署三大方案',
		summary: '打开 Sealos，点选 AstrBot、DeepSeek Harness 或 MaiBot 模板，点部署自动挂持久卷与公网 HTTPS。',
	},
	{
		stepNumber: '02',
		duration: '1 分钟',
		name: '服务就绪后打开公网 HTTPS 填入模型 Key',
		summary:
			'约 30 秒后服务状态显示就绪，打开公网 HTTPS 地址填入 Sealos AI 网关或 DeepSeek 官方 API Key 唤醒大肥鱼。',
	},
	{
		stepNumber: '03',
		duration: '2 分钟',
		name: '喊内置 Agent 帮你配通道、装插件或挂记忆库',
		summary: '在右侧对话框用中文让 Agent 配消息通道、装插件或挂 PostgreSQL，确认后自动生效。',
	},
] as const;

export interface AgentPromptCard {
	id: string;
	title: string;
	prompt: string;
}

export const AGENT_PROMPTS: readonly AgentPromptCard[] = [
	{
		id: 'qq-standard',
		title: '接入消息平台',
		prompt: '帮我配置当前 AstrBot 的消息平台插件，并加上 20 秒回复冷却与凌晨 0:00–7:00 夜间免打扰，先出方案给我确认。',
	},
	{
		id: 'long-memory',
		title: '长期记忆',
		prompt: '帮我给当前项目挂载一个轻量 PostgreSQL 数据库（0.5 核 1G、仅内网访问）并开启每日自动备份。',
	},
	{
		id: 'diary-deploy',
		title: '上线观察日记',
		prompt: '把我本地这个大肥鱼观察日记 HTML 文件夹直接部署上线，给我公网 HTTPS 链接。',
	},
] as const;

export interface ComparisonRow {
	dimension: string;
	localPc: string;
	oldAndroid: string;
	traditionalVps: string;
	sealos: string;
}

export const COMPARISON_ROWS: readonly ComparisonRow[] = [
	{
		dimension: '在线时长',
		localPc: '关机即断联',
		oldAndroid: '发热易杀后台',
		traditionalVps: '稳定',
		sealos: '24 小时常驻自愈',
	},
	{
		dimension: '部署方式',
		localPc: '手装环境与端口',
		oldAndroid: '折腾 Termux',
		traditionalVps: '配 SSH / Nginx',
		sealos: '模板一键 + Agent',
	},
	{
		dimension: '记忆防丢',
		localPc: '手动备份',
		oldAndroid: '易清缓存丢数据',
		traditionalVps: '自建数据库脚本',
		sealos: '默认持久卷自动备',
	},
	{
		dimension: '月成本',
		localPc: '预估电费 ¥15–¥30',
		oldAndroid: '电池损耗',
		traditionalVps: '预估 ¥30–¥60 包月',
		sealos: `${ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY} · 邀友近免费`,
	},
	{
		dimension: '公网分享',
		localPc: '需内网穿透',
		oldAndroid: '难以暴露公网',
		traditionalVps: '自买域名配 SSL',
		sealos: '自带免费 HTTPS',
	},
] as const;

export interface GeneralCapabilityItem {
	title: string;
	href: string;
	iconKey: 'launchpad' | 'database' | 'appstore' | 'aiproxy';
}

export const GENERAL_CAPABILITIES: readonly GeneralCapabilityItem[] = [
	{ title: '云部署平台', href: '/products/launchpad', iconKey: 'launchpad' },
	{ title: '托管数据库', href: '/products/database', iconKey: 'database' },
	{ title: '应用商店', href: '/products/app-store', iconKey: 'appstore' },
	{ title: 'AI Gateway', href: '/products/aiproxy', iconKey: 'aiproxy' },
] as const;

export const TRUST_ENDORSEMENTS = ['8 年开源', '18.4k+ Stars', '等保三级', '30 万+ 用户'] as const;

export interface FaqItem {
	question: string;
	answer: string;
}

export const DEEPSEEK_HARNESS_FAQS: readonly FaqItem[] = [
	{
		question: '电脑关机后，QQ 里的大肥鱼还能回复吗？',
		answer: '可以。项目跑在 Sealos 云端集群里，关电脑、宿舍断电都不影响 24 小时在线回复。',
	},
	{
		question: '真的不到 5 元就能养？学生怎么几乎免费玩？',
		answer: `北京区 AstrBot ${ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY}（HTTPS 域名 ¥0），MaiBot ${maibotBjaMonthly}，DSH ${dshBjaMonthly}。首次下载登录并完成实名，赠 ¥10 余额（免费跑约 ${astrbotBasicBja.creditCoverageDays} 天）；每邀 1 位同学完成首登实名，双方各得 ¥5 邀请奖励，拉几位朋友就能免费养一学期。`,
	},
	{
		question: '重启或更新版本会「失忆」吗？',
		answer: '不会。三个模板默认挂持久化磁盘保存人设和聊天记录，需要跨月长期记忆还能喊 Agent 一键挂 PostgreSQL。',
	},
	{
		question: 'AstrBot、DeepSeek Harness 和 MaiBot 怎么选？',
		answer: `新手首选 AstrBot（${ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY}，WebUI 和插件最全）；想玩原味工作台选 DeepSeek Harness（${dshBjaMonthly}）；喜欢多角色群聊陪伴选 MaiBot（${maibotBjaMonthly}）。`,
	},
	{
		question: '不懂 Docker 和 Linux 命令也能部署吗？',
		answer: '可以。模板点一下就跑，接 QQ、装插件、查报错直接发中文让内置 Agent 处理。',
	},
	{
		question: '需要自己准备 DeepSeek API Key 吗？',
		answer: '不一定。推荐直接在 Sealos 左侧「AI 网关」（Sealos AI）一键生成 API Key 接入 DeepSeek 等主流模型，统一按量计费更省心；也完全支持填入你自己的 DeepSeek 官方 API Key，独立结算。',
	},
	{
		question: '接个人 QQ 怎么避免触发风控？',
		answer: '推荐优先用 WebUI 或官方机器人；接个人 QQ 时让 Agent 配好 20 秒回复冷却与凌晨 0:00–7:00 免打扰即可。',
	},
	{
		question: '怎么获取专属邀请链接并拿双方各 ¥5 奖励？',
		answer: '打开并登录 Sealos，点击左下角头像，在弹出的菜单里选择「邀请好友」，即可复制你的专属邀请链接并查看邀请人数与奖励数据。好友通过链接注册并完成首登实名后，双方各得 ¥5 邀请奖励，邀请人数无上限。',
	},
] as const;

export function buildDeepseekHarnessJsonLd() {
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
				'@id': `${HUB_CANONICAL_URL}#webpage`,
				url: HUB_CANONICAL_URL,
				name: HUB_META.title,
				description: HUB_META.description,
				inLanguage: 'zh-CN',
				datePublished: HUB_META.datePublished,
				dateModified: HUB_META.dateModified,
				isPartOf: { '@id': `${SITE_URL}/#website` },
				about: { '@id': `${SITE_URL}/#organization` },
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${HUB_CANONICAL_URL}#breadcrumb`,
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
						name: 'DeepSeek Harness / 大肥鱼云端部署',
						item: HUB_CANONICAL_URL,
					},
				],
			},
			{
				'@type': 'SoftwareApplication',
				'@id': `${HUB_CANONICAL_URL}#software`,
				name: 'Sealos',
				operatingSystem: 'macOS, Windows',
				applicationCategory: 'DeveloperApplication',
				url: SITE_URL,
				description:
					'Sealos 是内置云端部署 Agent 的开发部署平台，支持模板一键部署 AstrBot / DeepSeek Harness / MaiBot 与 24 小时云端托管。',
				offers: {
					'@type': 'Offer',
					price: '0',
					priceCurrency: 'CNY',
					description:
						'免费下载，首次下载登录并完成实名，赠 ¥10 余额；邀请好友完成首登实名，双方各得 ¥5 邀请奖励',
				},
				publisher: { '@id': `${SITE_URL}/#organization` },
			},
			{
				'@type': 'HowTo',
				'@id': `${HUB_CANONICAL_URL}#howto`,
				name: '如何在 Sealos 云端部署 DeepSeek 大肥鱼（AstrBot / DeepSeek Harness / MaiBot）',
				description: GEO_DEFINITION_BLOCK,
				totalTime: 'PT5M',
				step: DEEPSEEK_HARNESS_STEPS.map((item, index) => ({
					'@type': 'HowToStep',
					position: index + 1,
					name: item.name,
					text: item.summary,
				})),
			},
			{
				'@type': 'FAQPage',
				'@id': `${HUB_CANONICAL_URL}#faq`,
				mainEntity: DEEPSEEK_HARNESS_FAQS.map((faq) => ({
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
