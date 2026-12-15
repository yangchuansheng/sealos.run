import { formatCny, MONTHLY_HOURS } from '../../pricing/payg-prices.ts';
import { SITE_URL } from '../../seo/site.ts';
import { COMPARE_WELCOME_CREDIT_CNY } from '../constants.ts';
import { calculateCompareSealosMonthlyCost } from '../pricing.ts';
import type { ComparePageEntry } from '../types.ts';

const WX_CLOUD_HOSTING_HOURLY_RATES = {
	'0.25C/0.5Gi': 0.02975,
	'1C/2Gi': 0.119,
	'2C/4Gi': 0.238,
} as const;

const liteBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 0.25,
	memoryGiB: 0.5,
	storageGiB: 5,
	ports: 1,
});

const fullstackBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 1,
	memoryGiB: 2,
	storageGiB: 20,
	ports: 1,
});

const teamBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 2,
	memoryGiB: 4,
	storageGiB: 40,
	ports: 1,
});

function formatWxCloudHostingMonthly(hourlyRate: number) {
	return `约 ${formatCny(hourlyRate * MONTHLY_HOURS)}/月`;
}

export const COMPARE_CLOUDBASE_ENTRY: ComparePageEntry = {
	slug: 'cloudbase',
	kind: 'vs',
	group: 'china-cloud-and-cloudbase',
	brands: ['sealos', 'cloudbase'],
	columnLabels: { left: 'Sealos 容器托管', right: '腾讯云 CloudBase / 微信云托管' },
	highlightColumn: 'left',
	seo: {
		title: 'Sealos vs CloudBase / 微信云托管：小程序后端怎么选 | Sealos',
		description: `CloudBase 与微信云托管在免登、云调用、微信支付与小程序审核链路有原生优势。对照按量 CPU/内存、免费额度、欠费清理、任意 Docker 与 Sealos 国内节点人民币账单（北京全栈含端口 ${fullstackBja.formattedMonthly}）。`,
		keywords: [
			'CloudBase 替代',
			'微信云托管对比',
			'小程序后端部署',
			'CloudBase 计费',
			'Sealos vs CloudBase',
			'微信云托管 Sealos',
		],
	},
	card: {
		title: 'Sealos vs CloudBase / 微信云托管',
		summary:
			'CloudBase 是微信生态原生后端，wx.cloud、云调用与支付链路更短；Sealos 更适合通用容器、跨端应用与需要统一管理数据库、存储和 AI 资源的团队。',
		verdict: { label: '微信原生选 CloudBase，通用容器看 Sealos', tone: 'neutral' },
		priceHook: {
			label: '北京全栈月估参考',
			value: fullstackBja.formattedMonthly,
			detail: '应用与内网库合计 1C / 2Gi / 20Gi，含 1 个公网访问端口。',
			href: '/pricing/payg',
		},
	},
	hero: {
		eyebrow: '平台对比 · 小程序与云开发',
		h1: 'Sealos vs CloudBase / 微信云托管：小程序后端怎么选',
		lead: 'CloudBase 与微信云托管不是简单的「容器托管竞品」：它们把数据库、鉴权、云函数、云存储与微信开放能力放进同一套开发链路。本文分别核对 CloudBase 资源点套餐与微信云托管按量单价，承认微信生态原生优势，也说明通用 Docker、跨端应用与人民币按量场景下 Sealos 的适用边界。',
	},
	verifiedDate: '2026-12-15',
	verifiedDateZh: '2026 年 12 月 15 日',
	lastModified: '2026-12-15T04:00:00Z',
	disclaimer:
		'本页为独立选型对比，与腾讯云、微信均无隶属关系。CloudBase 资源点、微信云托管单价、免费额度、欠费规则与微信调用链路均于 2026-12-15 核对官方页面；套餐归属、地域、配额与最终价格以控制台和合同为准。',
	conclusions: {
		heading: '先说结论',
		subtitle: '先看是否深度依赖微信开放能力，再看运行时、数据库与计费入口，避免把两套 CloudBase 产品混成一个价格。',
		left: {
			brandId: 'sealos',
			title: '更适合选 Sealos',
			summary: '通用 Web/API、跨端应用、AI 后端与需要任意 Docker、同空间数据库和统一人民币按量的团队。',
			points: [
				'业务不只服务小程序，还要覆盖 H5、Web、移动 App、公众号或第三方客户端',
				'需要任意 Dockerfile、后台 Worker、长连接、私有镜像与灵活端口配置',
				'希望应用、PostgreSQL / MySQL / Redis、对象存储与 AI 网关在同一工作空间管理',
				'需要国内可用区、人民币按量、微信/支付宝与国内发票，不依赖微信云开发 SDK',
			],
		},
		right: {
			brandId: 'cloudbase',
			title: '更适合选 CloudBase / 微信云托管',
			summary: '小程序原生链路、微信免登、云调用、微信支付与审核流程能显著减少集成工作。',
			points: [
				'使用 wx.cloud.callContainer 调用本小程序关联环境，内网通信不占公网流量，也无需配置服务器域名',
				'需要微信云托管直接获取 openid 等用户信息，或使用 wx-server-sdk 云调用打通微信支付与消息',
				'希望数据库、鉴权、存储、云函数与静态托管使用同一套 CloudBase 原生 SDK 和权限模型',
				'接受资源点套餐或微信云托管独立计费，并遵守对应欠费与资源清理规则',
			],
		},
	},
	matrix: {
		heading: '9 个维度对比小程序后端方案',
		subtitle: 'CloudBase 的微信原生能力是真实优势；Sealos 的优势在通用容器与跨端资源统一，不假装替代 wx.cloud。',
		rows: [
			{
				dimension: '小程序调用与免登链路',
				leftValue: '通过标准 HTTPS API 访问；小程序需自行完成登录、token 校验与 openid 映射',
				rightValue: 'wx.cloud.callContainer 直连关联环境，内网通信不耗公网流量；微信云托管可直接获取 openid',
				winner: 'right',
				winnerLabel: 'CloudBase 更原生',
			},
			{
				dimension: '云调用、微信支付与消息',
				leftValue: '微信支付、开放数据与消息需自行接入微信 API、维护密钥、证书与回调',
				rightValue: 'wx-server-sdk 云调用可简化微信支付下单、回调、消息与开放数据获取',
				winner: 'right',
				winnerLabel: 'CloudBase 更省集成',
			},
			{
				dimension: '任意 Docker 与跨端运行时',
				leftValue: '支持任意 Dockerfile / OCI 镜像、私有镜像、后台任务、WebSocket 与自定义端口',
				rightValue: '云托管同样支持任意语言与容器化应用，但更深的价值仍在 CloudBase SDK 与微信生态',
				winner: 'tie',
				winnerLabel: '容器能力均可',
			},
			{
				dimension: 'Web、App 与多端支持',
				leftValue: '标准 HTTP/HTTPS 服务，天然面向 Web、App、小程序与第三方客户端',
				rightValue:
					'CloudBase 提供 Web、Flutter、C#、Node 等 SDK；微信免登与云调用的最佳体验仍集中在小程序链路',
				winner: 'tie',
				winnerLabel: '看客户端组合',
			},
			{
				dimension: '计费入口与资源模型',
				leftValue: 'CPU、内存、存储与公网端口按小时人民币累计，实例暂停后算力停止计费',
				rightValue:
					'CloudBase 资源点环境按套餐/资源包/按量扣点；微信云托管另按 CPU ¥0.055/核·小时、内存 ¥0.032/GB·小时计费',
				winner: 'tie',
				winnerLabel: '模型不同',
			},
			{
				dimension: '免费额度与冷启动',
				leftValue: `无永久 $0 套餐；首次下载登录并完成实名，赠 ¥${COMPARE_WELCOME_CREDIT_CNY} 余额，之后按量付费`,
				rightValue: '微信云托管首个环境赠送 3 个月免费额度；云托管闲置 10 分钟可缩容，最小实例为 0 时有冷启动',
				winner: 'right',
				winnerLabel: 'CloudBase 可免费试跑',
			},
			{
				dimension: '欠费与数据保留边界',
				leftValue: '按余额与产品规则控制资源使用，可通过暂停实例停止算力；数据保留以所选存储与备份策略为准',
				rightValue:
					'微信云托管欠费 12 小时内继续使用；超过 12 小时小于 7 天所有环境停服但存储数据保留；超过 7 天资源销毁',
				winner: 'left',
				winnerLabel: '主动停算更可控',
			},
			{
				dimension: '数据库、存储与 AI 资源',
				leftValue: 'PostgreSQL、MySQL、Redis、对象存储与 AI 网关在同一工作空间，内网服务不占公网端口且免流量费',
				rightValue: 'CloudBase 自带文档数据库、云存储、鉴权与 AI 接入；MySQL 等资源有独立规格与计费规则',
				winner: 'tie',
				winnerLabel: '看数据模型',
			},
			{
				dimension: '支付、发票与团队协作',
				leftValue: '人民币按量结算，支持微信、支付宝、对公付款与国内增值税发票，不按成员收席位费',
				rightValue: '腾讯云体系支持企业支付与发票；具体账号、资源包与合同方式按购买入口核对',
				winner: 'tie',
				winnerLabel: '按采购流程选择',
			},
		],
	},
	billing: {
		heading: 'CloudBase 与微信云托管账单要分开算',
		subtitle: `微信云托管按 2026-12-15 官方刊例价推导 720 小时/月；CloudBase 资源点套餐单独列出，不把两者混为同一单价。`,
		regionNote: `Sealos 账单含 1 个公网访问端口（北京/广东 ¥0.007/个·小时 ≈ ¥5.04/月，杭州/新加坡 ¥0.0139/个·小时 ≈ ¥10.01/月），这是公网端口费，不是 HTTPS 证书费；不含出网流量（${formatCny(liteBja.networkPerGiB)}/GiB）。`,
		footnote:
			'微信云托管免费额度仅首个环境、有效期 3 个月：720 核·小时 CPU、1440 GB·小时内存、600 分钟构建、5 GB 公网流量等；到期或超额后按刊例价。账单另含构建 ¥0.05/分钟、公网流量 ¥0.8/GB、MySQL 与存储等，表内仅列容器算力。CloudBase 资源点环境官方 FAQ 当前列免费体验版 ¥0（3,000 点）、个人版 ¥19.9（40,000 点）、标准版 ¥199（330,000 点）、企业版 ¥999（1,500,000 点），1000 点约 ¥1，超额按量；切换资源点后不可退回旧套餐。',
		sealosRegionIds: ['bja'],
		rows: [
			{
				scenario: '小程序轻量接口 / 个人验证',
				spec: '0.25C / 0.5Gi 容器，按 720 小时；数据库与流量另计',
				leftCost: `北京 ${liteBja.formattedMonthly}`,
				leftDetail: '0.25C/0.5Gi/5Gi/1 公网端口，无固定月租',
				rightCost: formatWxCloudHostingMonthly(WX_CLOUD_HOSTING_HOURLY_RATES['0.25C/0.5Gi']),
				rightDetail: '微信云托管容器算力 ¥0.02975/小时，不含构建、流量、MySQL 与存储',
				winner: 'right',
				winnerLabel: '微信云托管算力更低',
			},
			{
				scenario: '全栈 API + 数据库（常驻）',
				spec: '应用与库合计 1C / 2Gi / 20Gi / 1 公网端口',
				leftCost: `北京 ${fullstackBja.formattedMonthly}`,
				leftDetail: '应用与内网托管库合计资源估算，库不占公网端口且免流量费',
				rightCost: `${formatWxCloudHostingMonthly(WX_CLOUD_HOSTING_HOURLY_RATES['1C/2Gi'])} + 库/流量`,
				rightDetail: '微信云托管 1C2G 容器 ¥0.119/小时；MySQL 1 CCU ¥0.342/小时、存储与流量另计',
				winner: 'left',
				winnerLabel: '含内网库参考更省',
			},
			{
				scenario: '小团队多服务生产环境',
				spec: '2C / 4Gi / 40Gi / 1 公网端口',
				leftCost: `北京 ${teamBja.formattedMonthly}`,
				leftDetail: `${teamBja.formattedBreakdown}，不按成员收席位费`,
				rightCost: `${formatWxCloudHostingMonthly(WX_CLOUD_HOSTING_HOURLY_RATES['2C/4Gi'])} + 增值服务`,
				rightDetail: '微信云托管 2C4G 容器 ¥0.238/小时；固定出口 IP ¥49/月·环境，数据库与流量另计',
				winner: 'tie',
				winnerLabel: '看生态与增值服务',
			},
			{
				scenario: 'CloudBase 资源点环境',
				spec: '统一数据库调用、云函数、CDN 与存储资源池',
				leftCost: `北京 ${fullstackBja.formattedMonthly}（容器 + 内网库）`,
				leftDetail: '按实际 CPU、内存、存储与端口用量估算，不使用资源点额度',
				rightCost: '个人版 ¥19.9/月起（40,000 点）',
				rightDetail: '1000 点约 ¥1；额度按套餐→资源包→按量顺序扣减，具体资源换算以官方文档为准',
				winner: 'tie',
				winnerLabel: '负载结构决定',
			},
		],
	},
	deepDives: {
		heading: '关键维度深入拆解',
		subtitle: '把微信原生链路、按量账单、欠费清理与数据模型分开，避免只比较一个容器单价。',
		items: [
			{
				id: 'wechat-native',
				dimension: '01 · 微信原生链路',
				headline: 'CloudBase 的真实优势不是「能部署容器」，而是少写一层微信集成',
				summary: 'wx.cloud、openid、云调用与微信支付组成的私有链路，是通用容器平台不会自动提供的能力。',
				leftTitle: 'Sealos 的通用 API 模型',
				leftBody:
					'Sealos 适合标准 HTTP 服务与任意 Docker 后端。小程序可以调用 HTTPS API，但登录态、openid 映射、微信支付证书、回调和消息推送需要自行集成与维护。',
				rightTitle: 'CloudBase / 微信云托管原生能力',
				rightBody:
					'小程序可用 wx.cloud.callContainer 访问关联环境，内网通信不产生公网流量，也无需配置服务器域名；微信云托管可直接获取 openid。wx-server-sdk 云调用还能简化微信支付与消息流程。',
			},
			{
				id: 'billing-models',
				dimension: '02 · 资源点与按量单价',
				headline: 'CloudBase 资源点套餐与微信云托管按量计费是两个入口',
				summary: '只拿一个容器小时价对比完整账单，容易漏掉数据库、构建、流量和增值服务。',
				leftTitle: 'Sealos 的小时账单',
				leftBody:
					'CPU、内存、存储与公网端口按实际小时用量累计，应用与内网数据库可以合并估算；低负载时可暂停实例停止算力计费。',
				rightTitle: 'CloudBase 的两套计费入口',
				rightBody:
					'CloudBase 资源点环境把数据库调用、云函数、CDN 与存储换算为统一资源池，套餐、资源包与按量依次扣减；微信云托管则按容器 CPU、内存、构建、流量、MySQL 与存储分别计量。切换资源点后不可退回旧套餐。',
			},
			{
				id: 'overdue-lifecycle',
				dimension: '03 · 欠费与资源生命周期',
				headline: '按量不等于随时可停，欠费后的存储与销毁时间线必须提前知道',
				summary: '微信云托管提供明确的欠费生命周期，团队需要把告警、备份与余额充足率纳入运维。',
				leftTitle: 'Sealos 的主动控制',
				leftBody:
					'可以通过暂停实例停止算力计费，适合开发测试与间歇业务；持久数据仍应配置独立备份和恢复演练，不能把暂停当作备份。',
				rightTitle: '微信云托管欠费规则',
				rightBody:
					'官方说明：欠费 12 小时内正常使用并继续扣费；欠费超过 12 小时小于 7 天，所有环境停服，数据库/对象存储/静态资源存储容量继续扣费且数据保留；欠费超过 7 天，资源销毁且无法找回。',
			},
			{
				id: 'data-model-portability',
				dimension: '04 · 数据模型与迁移成本',
				headline: '越深度使用 SDK 与云调用，越要评估数据与身份体系的迁移成本',
				summary: 'CloudBase 文档数据库、鉴权与权限规则很省事，但迁出时不能只导出一份 JSON。',
				leftTitle: 'Sealos 的标准数据库路径',
				leftBody:
					'PostgreSQL、MySQL 与 Redis 使用标准协议，适合已有 ORM、迁移脚本与备份体系；应用通过内网连接，数据与计算资源可在同一工作空间独立管理。',
				rightTitle: 'CloudBase 的生态绑定',
				rightBody:
					'CloudBase 文档数据库、安全规则、鉴权与云函数触发器属于统一开发体验的一部分。迁出时要同时处理集合权限、索引、用户身份、云函数触发器和存储 ACL，而不只是导出业务数据。',
			},
		],
	},
	contextualLink: {
		label: '小程序之外还需要通用容器与跨端后端？',
		description: '按镜像、数据库、公网端口与出网流量核对 Sealos 月账单，再决定是否把非微信服务拆出。',
		ctaLabel: '打开按量算价器',
		href: '/pricing/payg',
	},
	migration: {
		heading: '怎么把非微信服务从 CloudBase 平滑迁入',
		subtitle:
			'不建议为了迁移而重写微信原生链路：先拆出 Web、App、Worker 与 AI 服务，保留 CloudBase 承载小程序专用能力。',
		steps: [
			{
				title: '列出微信专用与通用服务边界',
				detail: '标记 wx.cloud、云函数触发器、云调用、微信支付、消息与文档数据库权限；这些能力不要盲目替换成普通 HTTP 接口。',
			},
			{
				title: '为通用服务重建镜像与身份体系',
				detail: '把 Web、App、后台 Worker 与 AI 服务打包为 Docker 镜像；重新设计登录、token 与 openid 映射，不直接复制 CloudBase 临时密钥。',
			},
			{
				title: '迁移关系数据与文件',
				detail: '文档数据库按集合导出并转换字段、索引与权限；文件迁移至对象存储或持久卷；关系数据导入托管 PostgreSQL/MySQL 后校验行数与业务读写。',
			},
			{
				title: '临时域名与小程序真机联调',
				detail: '验证 HTTPS、登录、上传、支付回调、消息与队列消费；小程序侧继续保留 wx.cloud 调用，只把需要迁出的通用 API 指向新域名。',
			},
			{
				title: '灰度切流并保留回滚',
				detail: '先切非核心流量，观察错误率、P95 延迟与账单；确认微信支付与消息回调无丢失后再扩大范围，旧环境保留到回滚窗口结束。',
			},
		],
		resourceLinks: [
			{
				label: 'Node.js / Python 常驻后端上线',
				href: '/blog/node-python-backend-https-deployment',
				note: '通用 API 的镜像、端口与 HTTPS 验收。',
			},
			{
				label: '应用 + 数据库月账单逐项算',
				href: '/blog/multi-module-stack-payg-cost-breakdown-region',
				note: '按可用区核算应用、数据库与流量。',
			},
		],
	},
	templateSlugs: ['full-stack-fastapi', 'new-api', 'astrbot'],
	faqs: [
		{
			question: 'CloudBase 和微信云托管是同一个产品、同一套价格吗？',
			answer: '不是。CloudBase 云开发环境可使用资源点套餐统一计量数据库调用、云函数、CDN 与存储；微信云托管是另一套按容器 CPU、内存、构建、流量、MySQL 与存储计费的入口。购买前要先确认自己在哪个环境与计费体系下。',
		},
		{
			question: 'CloudBase 最强的优势是什么？',
			answer: '微信生态原生链路。小程序可通过 wx.cloud.callContainer 调用关联环境，内网通信不耗公网流量；微信云托管可直接获取 openid，wx-server-sdk 云调用可简化微信支付、消息与开放数据集成。这些能力需要自行接入微信 API 才能在其他平台复现。',
		},
		{
			question: '微信云托管欠费后会怎样？',
			answer: '官方规则为：欠费 12 小时内正常使用并继续扣费；超过 12 小时小于 7 天所有环境停服，数据库/对象存储/静态资源存储容量继续扣费但数据保留；超过 7 天资源销毁且无法找回。生产业务应配置余额告警、自动备份与恢复演练。',
		},
		{
			question: 'Sealos 能直接替代 wx.cloud 免登和云调用吗？',
			answer: '不能直接等价替代。Sealos 提供标准容器与 HTTPS API，不内置微信小程序登录态、openid 或 wx-server-sdk 云调用。适合迁出通用 Web、App、Worker 与 AI 服务；深度依赖微信支付、消息与审核链路的功能通常继续保留在 CloudBase 更合适。',
		},
		{
			question: 'Sealos 的公网端口费如何计算？',
			answer: '北京/广东 ¥0.007/个·小时约 ¥5.04/月，杭州/新加坡 ¥0.0139/个·小时约 ¥10.01/月。这是对外公网访问端口费，不是 HTTPS 证书费；同工作空间内网服务不占公网端口且免流量费。',
		},
	],
	sources: [
		{
			label: '微信云托管产品定价',
			publisher: '微信开放文档',
			url: 'https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloudrun/src/Billing/price.html',
			note: '核对 CPU ¥0.055/核·小时、内存 ¥0.032/GB·小时、构建、流量、MySQL 与首个环境 3 个月免费额度。',
		},
		{
			label: '微信云托管欠费说明',
			publisher: '微信开放文档',
			url: 'https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloudrun/src/Billing/overdue.html',
			note: '核对欠费 12 小时、7 天停服、存储继续扣费与资源销毁规则。',
		},
		{
			label: 'CloudBase 资源点计费 FAQ',
			publisher: 'CloudBase 官方文档',
			url: 'https://docs.cloudbase.net/quick-start/resource-point',
			note: '核对免费体验/个人/标准/企业资源点套餐、1000 点约 ¥1 与不可退回旧套餐规则。',
		},
		{
			label: 'CloudBase 云托管 CPU 及内存配置',
			publisher: 'CloudBase 官方文档',
			url: 'https://docs.cloudbase.net/run/deploy/configuring/resources/cpu-limits',
			note: '核对 0.25–16 核、CPU:内存 1:2 与默认 1C2Gi 规格。',
		},
		{
			label: '小程序调用云托管服务',
			publisher: 'CloudBase 官方文档',
			url: 'https://docs.cloudbase.net/run/develop/access/mini',
			note: '核对 wx.cloud.callContainer、内网免公网流量、无需服务器域名与微信云托管 openid 边界。',
		},
		{
			label: '云函数 + 云调用打通微信支付',
			publisher: 'CloudBase 官方文档',
			url: 'https://docs.cloudbase.net/practices/use-wechat-pay',
			note: '核对 wx-server-sdk 云调用、免证书签名、支付下单与回调流程。',
		},
		{
			label: 'CloudBase 云托管计费说明',
			publisher: 'CloudBase 官方文档',
			url: 'https://docs.cloudbase.net/run/faq/fee',
			note: '区分 CloudBase 计算资源使用量与微信云托管按 CPU/内存独立计量。',
		},
		{
			label: 'Sealos 公有云可用区计价标准',
			publisher: 'Sealos 官方文档',
			url: `${SITE_URL}/docs/billing`,
			note: '核对 CPU、内存、存储、公网端口与出网流量单价。',
		},
	],
	relatedReads: [
		{
			label: 'Node.js / Python 常驻后端上线',
			href: '/blog/node-python-backend-https-deployment',
			note: '通用 API 的镜像、端口、日志与 HTTPS 验收。',
		},
		{
			label: '应用 + 数据库月账单逐项算',
			href: '/blog/multi-module-stack-payg-cost-breakdown-region',
			note: '按可用区核算应用、数据库与流量成本。',
		},
		{
			label: 'Docker 镜像可视化部署',
			href: '/blog/launchpad-visual-docker-deploy-https-payg',
			note: '不用写 YAML 完成容器上线与按量验收。',
		},
	],
	relatedSlugs: ['lightweight-server', 'railway', 'vercel-vs-railway', 'self-hosted-paas'],
};
