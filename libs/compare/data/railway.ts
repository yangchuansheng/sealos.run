import { formatCny } from '../../pricing/payg-prices.ts';
import { SITE_URL } from '../../seo/site.ts';
import { COMPARE_WELCOME_CREDIT_CNY } from '../constants.ts';
import { calculateCompareSealosMonthlyCost, calculateRailwaySustainedMonthlyUsd } from '../pricing.ts';
import type { ComparePageEntry } from '../types.ts';

const liteBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 0.2,
	memoryGiB: 0.5,
	storageGiB: 1,
	ports: 1,
});

const fullstackBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 1,
	memoryGiB: 2,
	storageGiB: 10,
	ports: 1,
});

const fullstackSgp = calculateCompareSealosMonthlyCost({
	regionId: 'sgp',
	cpuCores: 1,
	memoryGiB: 2,
	storageGiB: 10,
	ports: 1,
});

const teamBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 2,
	memoryGiB: 4,
	storageGiB: 20,
	ports: 1,
});

const railwayLite = calculateRailwaySustainedMonthlyUsd({
	cpuCores: 0.2,
	memoryGiB: 0.5,
	storageGiB: 1,
});

const railwayFullstack = calculateRailwaySustainedMonthlyUsd({
	cpuCores: 1,
	memoryGiB: 2,
	storageGiB: 10,
});

const railwayTeam = calculateRailwaySustainedMonthlyUsd({
	cpuCores: 2,
	memoryGiB: 4,
	storageGiB: 20,
});

export const COMPARE_RAILWAY_ENTRY: ComparePageEntry = {
	slug: 'railway',
	kind: 'vs',
	group: 'overseas-paas',
	brands: ['sealos', 'railway'],
	columnLabels: { left: 'Sealos', right: 'Railway' },
	highlightColumn: 'left',
	seo: {
		title: 'Sealos vs Railway 对比（2026）：按分钟计费、容器与月账单 | Sealos',
		description: `Railway 按分钟计费、Git 自动探测与 Pro 无限席位是真实优势。逐项对照任意 Docker、托管数据库、4 个动态容器区域、28 个静态边缘位置与 Sealos 国内直连人民币按量账单（北京全栈含公网端口 ${fullstackBja.formattedMonthly}）。`,
		keywords: ['Sealos vs Railway', 'Railway 替代', 'Railway 国内部署', 'Railway 计费对比', '容器 PaaS 对比'],
	},
	card: {
		title: 'Sealos vs Railway',
		summary:
			'两者都支持任意 Docker 与常驻容器。Railway 强在 GitHub 零配置探测和 Pro 无限席位；Sealos 强在国内节点、人民币按量与同空间托管数据库。',
		verdict: { label: '按地区与用量取舍', tone: 'neutral' },
		priceHook: {
			label: '北京全栈月估参考',
			value: fullstackBja.formattedMonthly,
			detail: '应用与内网库合计 1C / 2Gi / 10Gi，含 1 个公网访问端口。',
			href: '/pricing/payg',
		},
	},
	hero: {
		eyebrow: '平台对比 · 容器 PaaS',
		h1: 'Sealos vs Railway：任意 Docker 容器，国内团队怎么选',
		lead: 'Railway 是优秀的容器 PaaS：GitHub 推送后可自动识别项目，运行时按分钟计费，Pro 提供无限工作空间席位。真正需要比较的是区域覆盖、支付开票、数据库拓扑与低负载月账单，而不是把「按量」误写成某一方的专属能力。',
	},
	verifiedDate: '2026-12-15',
	verifiedDateZh: '2026 年 12 月 15 日',
	lastModified: '2026-12-15T03:15:00Z',
	disclaimer:
		'本页为独立选型对比，与 Railway Corp. 无隶属关系。Railway 套餐、资源单价、区域与数据库说明均于 2026-12-15 核对官方文档；Sealos 账单按公开单价与 720 小时/月推导。',
	conclusions: {
		heading: '先说结论',
		subtitle: '先看用户与结算地点，再看开发习惯：两边都能跑常驻 Docker，但成本结构与运营边界不同。',
		left: {
			brandId: 'sealos',
			title: '更适合选 Sealos',
			recommended: true,
			badge: '国内团队优先',
			summary: '用户主要在中国大陆，或需要人民币结算、国内发票、低负载按量与国内可用区的团队。',
			points: [
				'需要北京、广东、杭州低延迟可用区，或新加坡免备案区域承载出海项目',
				'希望应用、PostgreSQL / MySQL / Redis 与持久卷在同一工作空间内网互通',
				'低流量与间歇任务较多，愿意通过暂停实例停止算力计费，而不是长期支付固定保底',
				'需要微信、支付宝、对公付款与国内增值税发票，不希望依赖国际信用卡',
			],
		},
		right: {
			brandId: 'railway',
			title: '更适合选 Railway',
			summary: '团队已在海外工作流中，重视 GitHub 自动探测、可视化服务画布与 Pro 无限席位。',
			points: [
				'大量 GitHub 项目希望推送后自动识别框架、构建与部署，减少初始配置',
				'团队需要 Pro 的无限工作空间席位，且能接受美元保底订阅与额度消耗',
				'服务集中在美西、美东、阿姆斯特丹或新加坡，对当地网络与生态更熟悉',
				'需要官方维护的 PostgreSQL、MySQL、Redis、MongoDB 模板与私有内网连接，同时省去自行维护服务器与数据库补丁的工作',
			],
		},
	},
	matrix: {
		heading: '9 个维度对比 Sealos 与 Railway',
		subtitle: '承认 Railway 的开发体验优势，也把按分钟计费、休眠、区域与支付边界讲清楚。',
		rows: [
			{
				dimension: 'GitHub 自动探测与首次部署',
				leftValue:
					'支持 Git、Docker 镜像、应用商店与 Agent 构建；复杂项目仍可能需要确认端口、依赖与 Dockerfile',
				rightValue: '从 GitHub 仓库自动识别主流框架与构建方式，服务画布和变量配置开箱即用',
				winner: 'right',
				winnerLabel: 'Railway 更优',
			},
			{
				dimension: '任意 Docker 与 7×24 常驻',
				leftValue: '支持任意 Dockerfile / OCI 镜像、持久卷、后台任务与不断线长连接',
				rightValue: '支持任意 Dockerfile 与 Hobby 及以上 always-on 常驻容器，卷存储最高 1 TB（Pro）',
				winner: 'tie',
				winnerLabel: '两者均可',
			},
			{
				dimension: '运行时计费方式',
				leftValue: 'CPU、内存、存储与公网端口按实际小时用量人民币计费；实例暂停后算力停止计费',
				rightValue: '运行时按分钟计费：$20/vCPU·月、$10/GB·月、$0.15/GB 卷；Hobby $5、Pro $20 均为保底而非封顶',
				winner: 'tie',
				winnerLabel: '模型不同',
			},
			{
				dimension: '免费额度与休眠边界',
				leftValue: `无永久 $0 套餐；首次下载登录并完成实名，赠 ¥${COMPARE_WELCOME_CREDIT_CNY} 余额，之后按量付费`,
				rightValue:
					'新账号有 30 天一次性 $5 Trial；永久 Free 含 $5/月额度，5–10 分钟无出站流量即休眠，自定义域名仅 Trial 可用',
				winner: 'right',
				winnerLabel: 'Railway 可免费试跑',
			},
			{
				dimension: '多人团队席位',
				leftValue: '不按团队成员收取固定席位费，按实际资源用量结算',
				rightValue: 'Pro $20/月保底含 $20 用量额度与无限工作空间席位',
				winner: 'right',
				winnerLabel: 'Railway 更明确',
			},
			{
				dimension: '托管数据库与内网拓扑',
				leftValue:
					'PostgreSQL、MySQL、Redis、MongoDB 作为同工作空间托管实例，内网不占公网端口且免流量费，支持定时备份',
				rightValue:
					'官方维护 PG / MySQL / Redis / MongoDB 模板与 HA 变体；Pro/Enterprise 新库默认定时备份，私有内网免出网费，但未公布 uptime SLA',
				winner: 'tie',
				winnerLabel: '各有边界',
			},
			{
				dimension: '部署区域与中国大陆访问',
				leftValue: '北京、广东、杭州国内直连可用区 + 新加坡免备案可用区',
				rightValue:
					'动态容器仅 us-west2、us-east4-eqdc4a、europe-west4-drams3a、asia-southeast1-eqsg3a 4 区；静态 Websites 另由 28 个全球边缘位置提供，均无中国大陆节点',
				winner: 'left',
				winnerLabel: 'Sealos 更贴近国内',
			},
			{
				dimension: '付款、结算与发票',
				leftValue: '人民币按量结算，支持微信、支付宝、对公付款与国内增值税发票',
				rightValue: '以美元订阅与用量结算，主要依赖国际信用卡，不提供国内增值税发票',
				winner: 'left',
				winnerLabel: 'Sealos 更贴合国内企业',
			},
			{
				dimension: '低负载成本与停机策略',
				leftValue: `低负载可暂停实例，仅保留必要的存储费用；0.2C/512Mi/1Gi/1 端口北京约 ${liteBja.formattedMonthly}`,
				rightValue: `即使低负载也需覆盖 $5 Hobby 或 $20 Pro 月保底；0.2C/512Mi/1Gi 满载约 ${railwayLite.formattedMonthly}`,
				winner: 'left',
				winnerLabel: 'Sealos 低负载更灵活',
			},
		],
	},
	billing: {
		heading: '典型场景月账单对照',
		subtitle: `按 2026-12-15 官方单价对照；Railway 列同时给出满载参考，实际运行时按分钟扣费。`,
		regionNote: `Sealos 账单均含 1 个公网访问端口（北京/广东 ¥0.007/个·小时 ≈ ¥5.04/月，新加坡 ¥0.0139/个·小时 ≈ ¥10.01/月），公网端口费不是 HTTPS 证书费；不含出网流量（${formatCny(liteBja.networkPerGiB)}/GiB），内网互访免流量费。`,
		footnote:
			'Railway Hobby $5 与 Pro $20 是每月最低消费，额度可抵 CPU、内存、卷与出网用量，超额另计；本表未把汇率折算当成实时价格。Sealos 数据库按应用与内网库合计资源估算，暂停后算力停止计费。',
		sealosRegionIds: ['bja', 'sgp'],
		rows: [
			{
				scenario: '个人轻量常驻服务',
				spec: '0.2 核 · 512Mi · 1Gi 卷 · 1 公网端口',
				leftCost: `北京 ${liteBja.formattedMonthly}`,
				leftDetail: `${liteBja.formattedBreakdown}，可暂停停止算力计费`,
				rightCost: 'Hobby $5/月起',
				rightDetail: `含 $5 用量额度，满载参考 ${railwayLite.formattedMonthly}，低负载仍付保底`,
				winner: 'left',
				winnerLabel: '低负载更省',
			},
			{
				scenario: '全栈 API + 托管数据库',
				spec: '应用 + 内网库合计 1 核 · 2Gi · 10Gi 卷 · 1 公网端口',
				leftCost: `北京 ${fullstackBja.formattedMonthly}`,
				leftDetail: `新加坡 ${fullstackSgp.formattedMonthly}；均含 1 个公网访问端口`,
				rightCost: `满载约 ${railwayFullstack.formattedMonthly}`,
				rightDetail: '按分钟计费（$20 CPU + $20 内存 + $1.50 卷），不含公网出网流量',
				winner: 'left',
				winnerLabel: '国内按量参考',
			},
			{
				scenario: '3 人团队常驻生产服务',
				spec: '应用 + 内网库合计 2 核 · 4Gi · 20Gi 卷 · 1 公网端口',
				leftCost: `北京 ${teamBja.formattedMonthly}`,
				leftDetail: `${teamBja.formattedBreakdown}，不按成员收席位费`,
				rightCost: `Pro $20/月起（满载 ${railwayTeam.formattedMonthly}）`,
				rightDetail: 'Pro 含 $20 额度与无限工作空间席位，运行时按实际用量计费',
				winner: 'tie',
				winnerLabel: '看区域与用量',
			},
		],
	},
	deepDives: {
		heading: '关键维度深入拆解',
		subtitle: '把自动部署、按分钟计费、数据库与网络四类常见误区拆开。',
		items: [
			{
				id: 'github-automation',
				dimension: '01 · 开发体验',
				headline: 'Railway 的 GitHub 自动探测确实更省事',
				summary: '如果团队项目高度同构且都在 GitHub 上，Railway 的首次部署摩擦更小。',
				leftTitle: 'Sealos 的入口与代价',
				leftBody:
					'Sealos 支持 Git、镜像、应用商店与 Agent，适合同时管理业务容器、数据库和云资源；但复杂多模块项目首次仍要确认构建方式、依赖与端口。',
				rightTitle: 'Railway 的自动化优势',
				rightBody:
					'Railway 能识别常见框架并生成构建与部署配置，可视化画布、变量和域名设置集中；官方还提供服务模板与 PR 隔离环境，适合快速验证新项目。',
			},
			{
				id: 'usage-billing',
				dimension: '02 · 按分钟与保底',
				headline: 'Railway 不是固定月租，Sealos 也不是唯一按量平台',
				summary: '两者都按资源用量计费，差别在最低消费、暂停策略与结算货币。',
				leftTitle: 'Sealos 低负载策略',
				leftBody:
					'CPU、内存、存储与端口按小时用量累计，实例暂停后算力停止计费；适合访问间歇、开发测试与可 Scheduled 的服务。',
				rightTitle: 'Railway 保底与分钟级计费',
				rightBody:
					'Railway 构建免费，运行时按分钟计费，但 Hobby 每月最低 $5、Pro 最低 $20。额度可抵用量，未用完不结转；持续低负载也会触及保底。',
			},
			{
				id: 'database-operations',
				dimension: '03 · 数据库与备份',
				headline: '都能托管数据库，但备份承诺与网络边界要分别核对',
				summary: '同平台数据库能减少跨云连接，不等于自动获得高可用 SLA。',
				leftTitle: 'Sealos 工作空间内网',
				leftBody:
					'托管数据库与业务容器在同一工作空间内网互通，不占公网端口且免流量费；可结合定时备份和持久卷策略保护数据。',
				rightTitle: 'Railway 模板与 SLA 边界',
				rightBody:
					'Railway 官方维护多种数据库模板与 HA 变体，Pro/Enterprise 新库默认开启定时备份；官方同时明确目前未公布 uptime SLA，强 SLA 项目需要额外评估。',
			},
			{
				id: 'regions-payments',
				dimension: '04 · 区域与结算',
				headline: '最近的 Railway 区域是新加坡，国内团队仍要面对跨境链路',
				summary: '区域列表、支付方式与发票能力会直接影响上线和采购流程。',
				leftTitle: 'Sealos 国内与新加坡',
				leftBody:
					'国内业务可选北京、广东、杭州，未备案或出海项目可选新加坡；人民币结算与国内开票减少采购摩擦。',
				rightTitle: 'Railway 四区与美元体系',
				rightBody:
					'Railway 动态容器只有美西、美东、阿姆斯特丹与新加坡四个部署区域，静态 Websites 另由 28 个全球边缘位置提供，均无中国大陆节点；美元信用卡结算不适合需要人民币对公与增值税发票的团队。',
			},
		],
	},
	contextualLink: {
		label: '想保留 Railway 的容器工作流，但需要国内节点？',
		description: '查看从 Railway 重建镜像、迁移数据库到临时域名验收的五步清单。',
		ctaLabel: '查看迁移清单',
		href: '#migration',
	},
	migration: {
		heading: '怎么从 Railway 平滑迁过来',
		subtitle: '保留 Dockerfile 与业务代码，重点处理数据库、卷、密钥和公网域名，不把旧平台内部地址带入新环境。',
		steps: [
			{
				title: '导出服务清单与运行规格',
				detail: '记录每个服务的 Dockerfile、启动命令、端口、健康检查、环境变量、卷与 Cron；确认实际 CPU、内存和出网用量。',
			},
			{
				title: '重建镜像与密钥',
				detail: '使用同一 Git 提交构建 linux/amd64 镜像；重新生成 Railway 变量与第三方密钥，私有镜像改为推送到 Sealos 私有仓库。',
			},
			{
				title: '迁移数据库与持久卷',
				detail: '对 PostgreSQL / MySQL 做逻辑导出导入并校验行数与序列；Redis 按持久化策略迁移；上传文件先同步到对象存储或持久卷。',
			},
			{
				title: '临时域名完成全链路验收',
				detail: '验证自定义域名 HTTPS、登录、支付回调、队列消费与日志告警，并记录首屏和 P95 延迟。',
			},
			{
				title: '切流、观察与回滚',
				detail: '先降低 DNS TTL，再切换主域名；Railway 保留为回滚后端，确认数据库回写方案后关闭旧服务，避免双写。',
			},
		],
		resourceLinks: [
			{
				label: 'Docker 镜像可视化部署',
				href: '/blog/launchpad-visual-docker-deploy-https-payg',
				note: '镜像、端口、HTTPS 与按量验收。',
			},
			{
				label: '应用与数据库月账单拆解',
				href: '/blog/multi-module-stack-payg-cost-breakdown-region',
				note: '按可用区核算合计资源与流量。',
			},
		],
	},
	templateSlugs: ['full-stack-fastapi', 'new-api', 'astrbot'],
	faqs: [
		{
			question: 'Railway 不是已经按分钟计费了吗，为什么还要比较 Sealos？',
			answer: 'Railway 确实按分钟计费，不应把它描述成固定包月。差异在于 Hobby $5 / Pro $20 是最低消费、四个海外区域、美元结算，以及 Free 计划休眠规则；Sealos 提供国内可用区、人民币按量与暂停停止算力计费，适合不同用户位置和采购流程。',
		},
		{
			question: 'Railway Hobby 的 $5 是封顶价吗？',
			answer: '不是。$5 是每月最低消费，其中包含 $5 用量额度，可抵 CPU、内存、卷与出网费用；实际消耗超出 $5 会继续按量计费，未用完额度不结转。',
		},
		{
			question: 'Railway Pro 的无限席位是否意味着无限资源？',
			answer: '不是。无限席位指工作空间成员协作不按席位线性加价，但 CPU、内存、卷、副本与出网仍按用量计费，并受套餐资源上限约束。',
		},
		{
			question: 'Railway 的数据库适合直接承载国内生产业务吗？',
			answer: '需要先验证网络与可用性要求。Railway 没有中国大陆节点，数据库也未公布公开 uptime SLA；国内用户访问、备案、支付与发票都需要额外评估。Sealos 可提供国内可用区与同工作空间内网数据库。',
		},
		{
			question: 'Sealos 的公网访问端口费如何计算？',
			answer: '按对外开启的公网访问端口计费：北京/广东 ¥0.007/个·小时约 ¥5.04/月，杭州/新加坡 ¥0.0139/个·小时约 ¥10.01/月。这是公网端口费，不是 HTTPS 证书费；同工作空间内网服务不占公网端口且免流量费。',
		},
	],
	sources: [
		{
			label: 'Railway Pricing Plans',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/pricing/plans',
			note: '核对 Trial、Free、Hobby $5、Pro $20、无限席位与保底规则。',
		},
		{
			label: 'Railway Resource Usage Pricing',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/pricing/plans#resource-usage-pricing',
			note: '核对 CPU、内存、卷与出网按分钟单价及静态 Websites 28 个边缘位置。',
		},
		{
			label: 'Railway Deployment Regions',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/reference/regions',
			note: '核对四个部署区域及无中国大陆节点。',
		},
		{
			label: 'Railway Managed Databases',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/guides/databases',
			note: '核对数据库模板、私有内网、默认备份与 uptime SLA 说明。',
		},
		{
			label: 'Railway Service Source & Variables',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/guides/services',
			note: '核对 GitHub 源码、Dockerfile 与环境变量配置方式。',
		},
		{
			label: 'Sealos 公有云可用区计价标准',
			publisher: 'Sealos 官方文档',
			url: `${SITE_URL}/docs/billing`,
			note: '核对 CPU、内存、存储、公网端口与出网单价。',
		},
	],
	relatedReads: [
		{
			label: 'GitHub 项目部署账单实测',
			href: '/blog/github-oss-deploy-account-billing-cost',
			note: '从真实项目看 Railway 与按量托管成本。',
		},
		{
			label: 'Docker 镜像可视化部署',
			href: '/blog/launchpad-visual-docker-deploy-https-payg',
			note: '从镜像到 HTTPS 与按量账单验收。',
		},
		{
			label: '应用 + 数据库月账单逐项算',
			href: '/blog/multi-module-stack-payg-cost-breakdown-region',
			note: '按可用区核算应用与内网库资源。',
		},
	],
	relatedSlugs: ['vercel', 'vercel-vs-railway', 'zeabur', 'cloudbase'],
};
