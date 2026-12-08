import {
	calculateZeaburTierCost,
	ZEABUR_CREDIT_CNY,
	ZEABUR_INVITE_BONUS_CNY,
} from '@/libs/pricing/migrate-from-zeabur';
import { formatEstimatedMonthlyPrice } from '@/libs/pricing/payg-prices';
import {
	ORGANIZATION_SAME_AS,
	SITE_NAME,
	SITE_URL,
	USE_CASES_PATH,
	ZEABUR_GEO_DEFINITION_BLOCK,
	ZEABUR_MIGRATION_CANONICAL_URL,
} from '@/libs/seo/migrate-from-zeabur';

const liteBja = calculateZeaburTierCost('lite', 'bja');
const fullstackBja = calculateZeaburTierCost('fullstack', 'bja');
const liteBjaEstimatedMonthly = formatEstimatedMonthlyPrice(liteBja.monthlyTotal);
const fullstackBjaEstimatedMonthly = formatEstimatedMonthlyPrice(fullstackBja.monthlyTotal);

export const MIGRATION_META = {
	title: '从 Zeabur 迁移到 Sealos — 桌面端 Agent 一句 Prompt 平滑迁入 | Sealos',
	description: `面向 2026 年底 Zeabur 停服的一站式平滑迁移方案：打开 Sealos Desktop，粘贴一句 Prompt，由内置 Agent 自动盘点服务、重打私有镜像、通过内网隧道无损迁库并生成临时 HTTPS 验证，无月租按秒计费，${liteBjaEstimatedMonthly}，首登实名送 ¥${ZEABUR_CREDIT_CNY} 体验金。`,
	h1Lead: '从 Zeabur 迁入 Sealos',
	h1Prefix: '仅需',
	h1Brand: '一句 Prompt',
	lead: '盘点服务、导出数据、重建上线与域名切流，全部交给 Sealos Desktop 内置 Agent。',
	datePublished: '2026-12-07',
	dateModified: '2026-12-07',
} as const;

export const REWARD_BADGE_TEXT = `首登实名送 ¥${ZEABUR_CREDIT_CNY} · 邀好友各得 ¥${ZEABUR_INVITE_BONUS_CNY} · ${liteBjaEstimatedMonthly}`;
export const INDEPENDENT_DISCLAIMER = '本页面为独立第三方云平台迁移方案，与 Zeabur 官方无隶属关系。';
export const ZEABUR_WORKORDER_URL = 'https://hzh.sealos.run/?openapp=system-workorder';

export type ZeaburTopologyId = 'shared' | 'dedicated' | 'byos';

export interface ZeaburTopologyPrompt<TId extends ZeaburTopologyId = ZeaburTopologyId> {
	id: TId;
	label: string;
	hint: string;
	prompt: string;
}

export const MIGRATION_TOPOLOGY_MAP: { readonly [K in ZeaburTopologyId]: ZeaburTopologyPrompt<K> } = {
	shared: {
		id: 'shared',
		label: '共享集群',
		hint: '无 SSH，自动通过官方 CLI 导出配置与数据',
		prompt: '请阅读 https://zeabur.com/blogs/migrate-from-zeabur.md，按共享集群方式只读盘点我当前 Zeabur 项目的服务、环境变量与数据库，密钥仅存本地受限文件不回显；先给我迁移方案与费用预估，我确认后再在 Sealos 重打镜像、通过内网隧道导入数据库并生成临时 HTTPS 验收。',
	},
	dedicated: {
		id: 'dedicated',
		label: '租用独立服务器',
		hint: '到期停机前并行迁出，先验临时 HTTPS 再切域名',
		prompt: '请阅读 https://zeabur.com/blogs/migrate-from-zeabur.md，盘点我 Zeabur 租用独立服务器上的全部应用、托管数据库与持久卷（不要把密码打印到对话里）；先输出迁移清单和 Sealos 费用预估，我确认后重打私有镜像、用 pg_dump/mysqldump 经内网隧道迁库，先验临时 HTTPS 再切域名。',
	},
	byos: {
		id: 'byos',
		label: '自有服务器绑定',
		hint: '平滑迁离停服控制面与 .zeabur.internal 依赖',
		prompt: '请阅读 https://zeabur.com/blogs/migrate-from-zeabur.md，梳理我绑定在 Zeabur 上的自有服务器项目、镜像来源与数据卷，把依赖 Zeabur 私有仓库和 .zeabur.internal 的配置替换为 Sealos 托管应用与托管数据库；先出方案给我确认后再执行部署与验证。',
	},
};

export const MIGRATION_TOPOLOGIES: readonly ZeaburTopologyPrompt[] = [
	MIGRATION_TOPOLOGY_MAP.shared,
	MIGRATION_TOPOLOGY_MAP.dedicated,
	MIGRATION_TOPOLOGY_MAP.byos,
];

export interface MigrationStepItem {
	stepNumber: '01' | '02' | '03';
	duration: string;
	title: string;
	summary: string;
}

export const MIGRATION_STEPS: readonly MigrationStepItem[] = [
	{
		stepNumber: '01',
		duration: '约 2 分钟',
		title: '只读盘点与出方案',
		summary: '粘贴 Prompt 后先只读盘点服务、托管库与变量，输出完整清单与按量预算。',
	},
	{
		stepNumber: '02',
		duration: '约 5 分钟',
		title: '重打镜像与内网迁库',
		summary: '确认后内置 BuildKit 重打私有镜像，经内网隧道导入数据库并核对行数。',
	},
	{
		stepNumber: '03',
		duration: '约 5 分钟停写窗',
		title: '验完临时域名再切流',
		summary: '先用自动签发的临时 HTTPS 并行验收，确认无误再改 CNAME，随时可回滚。',
	},
] as const;

export interface MigrationPitfallItem {
	artId: 'env-errors' | 'memory-loss' | 'offline-disconnect' | 'share-diary';
	title: string;
	summary: string;
}

export const MIGRATION_PITFALLS: readonly MigrationPitfallItem[] = [
	{
		artId: 'env-errors',
		title: '镜像免停服',
		summary: '源码重打镜像，告别仓库停摆',
	},
	{
		artId: 'memory-loss',
		title: '数据库无损迁',
		summary: '隧道导入校验，开启每日备份',
	},
	{
		artId: 'offline-disconnect',
		title: '内网自动重连',
		summary: '替换内部域名，跨服务零流量费',
	},
	{
		artId: 'share-diary',
		title: '先验后切域名',
		summary: '临时域名验证，切流随时回滚',
	},
] as const;

export interface MigrationComparisonRow {
	dimension: string;
	sealos: string;
	zeabur: string;
	overseasPaas: string;
	selfVps: string;
}

export const MIGRATION_COMPARISON_COLUMNS = ['原 Zeabur', '海外 PaaS', '自购云服务器'] as const;

export const MIGRATION_COMPARISON_ROWS: readonly MigrationComparisonRow[] = [
	{
		dimension: '服务状态',
		sealos: '开源持续运维',
		zeabur: '2026 年底停止服务',
		overseasPaas: '正常运营',
		selfVps: '自行维护',
	},
	{
		dimension: '迁移方式',
		sealos: '桌面端 Agent 一句迁入',
		zeabur: '仅提供导出指南',
		overseasPaas: '逐项重建手导',
		selfVps: '手配环境与脚本',
	},
	{
		dimension: '托管数据库',
		sealos: '内网托管 + 自动备份',
		zeabur: '需自行导出迁离',
		overseasPaas: '多为单独计费',
		selfVps: '自建库手写备份',
	},
	{
		dimension: '计费与成本',
		sealos: `无月租按秒计，${liteBjaEstimatedMonthly}`,
		zeabur: '$5/月起订阅制',
		overseasPaas: '美元订阅 + 外币卡',
		selfVps: '包月闲置照扣',
	},
	{
		dimension: '地域与备案',
		sealos: '京/粤/杭 + 新加坡免备案',
		zeabur: '海外节点为主',
		overseasPaas: '国内直连延迟高',
		selfVps: '多地域单独采买',
	},
	{
		dimension: '域名与 HTTPS',
		sealos: '临时域名 + 自动续签',
		zeabur: '到期停服失效',
		overseasPaas: '支持自动签发',
		selfVps: '自配 Nginx 与证书',
	},
] as const;

export interface MigrationFaqItem {
	question: string;
	answer: string;
}

export const MIGRATION_FAQS: readonly MigrationFaqItem[] = [
	{
		question: 'Zeabur 2026 年底停服前，什么时候开始迁移最稳妥？',
		answer: 'Zeabur 已公布 2026 年 12 月 1 日起独立服务器停止续费并按各自到期日停机、共享集群服务暂停，12 月 31 日全部集群停止运行。建议在服务到期前以并行方式完成迁移，在新环境通过 Sealos 临时 HTTPS 域名充分验收后再切 DNS，原环境在到期前始终可作为回滚保障。',
	},
	{
		question: '共享集群、租用独立服务器还是自有服务器绑定，都能用桌面端迁移吗？',
		answer: '都支持。共享集群无 SSH 时，Agent 会通过 Zeabur 官方 CLI 导出配置、数据库与数据卷；租用独立服务器和自有服务器则支持按拓扑盘点应用、镜像与持久卷，统一重建为 Sealos 托管应用与托管数据库。',
	},
	{
		question: 'Zeabur 的私有镜像和 .zeabur.internal 内网域名迁过去会失效吗？',
		answer: '直接拷贝部署配置会失效，因为 Zeabur 私有镜像仓库和 zeabur-dns 停服后无法解析。Sealos Desktop 内置 BuildKit 会直接从源码重打 linux/amd64 镜像推送到你的 Sealos 私有仓库，并自动把 .zeabur.internal 与环境变量引用替换为同工作空间内网地址，彻底脱钩。',
	},
	{
		question: 'PostgreSQL、MySQL、Redis 和持久卷数据怎么无损迁移？',
		answer: 'Sealos Desktop 通过本地加密隧道直连目标托管数据库，按分库逻辑导出（避免覆写新库默认凭证或暴露公网数据库端口）导入并逐表核对行数；持久卷支持打包校验恢复，迁完即可开启每日自动备份。',
	},
	{
		question: '用 Agent 迁移安全吗？Zeabur Token 和数据库密码会不会泄露？',
		answer: '安全。整个过程不会要求你在聊天框粘贴 Zeabur Token 或数据库密码，导出的凭证仅保存在本机 0600 权限的受限文件中且不回显；桌面端每次创建云端资源、执行导入或切换配置前，都会弹窗交由你人工确认。',
	},
	{
		question: '没有国内备案怎么办？支持海外节点和微信/支付宝付款吗？',
		answer: '支持。没有国内 ICP 备案的项目可直接选用 Sealos 新加坡可用区（免备案、支持自定义域名自动 HTTPS），同时支持微信、支付宝及企业对公付款，无需海外信用卡；已完成备案的国内业务可选北京、广东或杭州可用区，国内直连延迟更低。',
	},
	{
		question: '把业务从 Zeabur 迁到 Sealos 会不会更贵？',
		answer: `不会。Sealos 无固定月租订阅费，严格按 CPU、内存与存储实际使用秒数计费，暂停服务即停止算力扣费；北京区轻量单应用${liteBjaEstimatedMonthly}，全栈加数据库${fullstackBjaEstimatedMonthly}，首登实名即送 ¥${ZEABUR_CREDIT_CNY} 体验金，邀好友双方各再得 ¥${ZEABUR_INVITE_BONUS_CNY}。`,
	},
	{
		question: '项目服务很多，或者迁移遇到复杂问题，能找工程师协助吗？',
		answer: '可以。如果涉及多服务拆分、大容量数据库低停机窗口迁移或私有化集群落地，点击下方「工单协助」提交工单并说明服务规模，由 Sealos 工程师一对一协助规划切流方案。',
	},
] as const;

export interface MigrationTrustMetric {
	value: string;
	title: string;
	href: string;
}

export const MIGRATION_TRUST_METRICS: readonly MigrationTrustMetric[] = [
	{ value: '8 年开源', title: '云部署平台', href: '/products/launchpad' },
	{ value: '18.4k+ Stars', title: '托管数据库', href: '/products/database' },
	{ value: '等保三级', title: '应用商店', href: '/products/app-store' },
	{ value: '30 万+ 用户', title: 'AI Gateway', href: '/products/aiproxy' },
] as const;

export function buildZeaburMigrationJsonLd() {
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
				'@id': `${ZEABUR_MIGRATION_CANONICAL_URL}#webpage`,
				url: ZEABUR_MIGRATION_CANONICAL_URL,
				name: MIGRATION_META.title,
				description: MIGRATION_META.description,
				inLanguage: 'zh-CN',
				datePublished: MIGRATION_META.datePublished,
				dateModified: MIGRATION_META.dateModified,
				isPartOf: { '@id': `${SITE_URL}/#website` },
				about: { '@id': `${SITE_URL}/#organization` },
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${ZEABUR_MIGRATION_CANONICAL_URL}#breadcrumb`,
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
						name: '从 Zeabur 迁移',
						item: ZEABUR_MIGRATION_CANONICAL_URL,
					},
				],
			},
			{
				'@type': 'SoftwareApplication',
				'@id': `${ZEABUR_MIGRATION_CANONICAL_URL}#software`,
				name: 'Sealos Desktop',
				operatingSystem: 'macOS, Windows',
				applicationCategory: 'DeveloperApplication',
				url: SITE_URL,
				description:
					'Sealos Desktop 是内置云端部署 Agent 的桌面客户端，支持通过一句自然语言 Prompt 完成 Zeabur 服务盘点、私有镜像重打、数据库内网迁移与自动 HTTPS 上线。',
				offers: {
					'@type': 'Offer',
					price: '0',
					priceCurrency: 'CNY',
					description: `免费下载，首登实名即送 ¥${ZEABUR_CREDIT_CNY} 体验金，邀好友双方各得 ¥${ZEABUR_INVITE_BONUS_CNY}，无月租按秒计费，${liteBjaEstimatedMonthly}`,
				},
				publisher: { '@id': `${SITE_URL}/#organization` },
			},
			{
				'@type': 'HowTo',
				'@id': `${ZEABUR_MIGRATION_CANONICAL_URL}#howto`,
				name: '如何使用 Sealos Desktop 将 Zeabur 项目平滑迁入 Sealos',
				description: ZEABUR_GEO_DEFINITION_BLOCK,
				totalTime: 'PT15M',
				step: MIGRATION_STEPS.map((item, index) => ({
					'@type': 'HowToStep',
					position: index + 1,
					name: item.title,
					text: item.summary,
				})),
			},
			{
				'@type': 'FAQPage',
				'@id': `${ZEABUR_MIGRATION_CANONICAL_URL}#faq`,
				mainEntity: MIGRATION_FAQS.map((faq) => ({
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
