import { formatCny } from '../../pricing/payg-prices.ts';
import { SITE_URL } from '../../seo/site.ts';
import { COMPARE_VERIFIED_DATE_ZH, COMPARE_WELCOME_CREDIT_CNY } from '../constants.ts';
import { calculateCompareSealosMonthlyCost } from '../pricing.ts';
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

const teamBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 2,
	memoryGiB: 4,
	storageGiB: 20,
	ports: 1,
});

export const COMPARE_VERCEL_ENTRY: ComparePageEntry = {
	slug: 'vercel',
	kind: 'vs',
	group: 'overseas-paas',
	brands: ['sealos', 'vercel'],
	columnLabels: {
		left: 'Sealos',
		right: 'Vercel',
	},
	highlightColumn: 'left',
	seo: {
		title: 'Sealos vs Vercel 对比（2026）：国内访问与月账单对照 | Sealos',
		description: `Vercel 擅长全球 126 个边缘节点的静态站与 Next.js 预览流；Sealos 聚焦全栈常驻容器、同内网托管数据库、国内直连节点与人民币按量计费（北京区全栈含端口 ${fullstackBja.formattedMonthly}）。逐项对照帮你避开选型盲区。`,
		keywords: [
			'Sealos vs Vercel',
			'Vercel 国内替代',
			'Next.js 部署平台对比',
			'全栈容器部署',
			'Vercel Pro 团队费用',
		],
	},
	card: {
		title: 'Sealos vs Vercel',
		summary:
			'Vercel 擅长全球边缘静态站与 Next.js 预览流；Sealos 聚焦全栈容器、同内网托管数据库、国内直连与按量人民币结算。',
		verdict: {
			label: 'Sealos 5 : 3',
			tone: 'positive',
		},
		priceHook: {
			label: '北京全栈常驻参考',
			value: fullstackBja.formattedMonthly,
			detail: '应用与内网库合计 1C / 2Gi / 10Gi，含 1 个公网访问端口。',
			href: '/pricing/payg',
		},
	},
	hero: {
		eyebrow: '平台对比 · 1v1',
		h1: 'Sealos vs Vercel：边缘前端与全栈容器怎么选',
		lead: 'Vercel 在全球边缘 CDN、Next.js 整合与 PR 预览流上体验出众；当项目需要多人协作部署、大陆低延迟直连、7×24 常驻后端与同内网托管库时，两者的架构边界与账单差异会迅速拉开。',
	},
	verifiedDate: '2026-12-15',
	verifiedDateZh: '2026 年 12 月 15 日',
	lastModified: '2026-12-15T03:00:00Z',
	disclaimer:
		'本页为独立第三方云平台选型对比，与 Vercel Inc. 无隶属关系；Vercel 套餐配额、Fair Use Guidelines、Fluid compute / Container Runtime（Beta）限制与区域列表均于 2026-12-15 核对官方文档。',
	conclusions: {
		heading: '先说结论',
		subtitle: '前端静态边缘与全栈常驻容器并非互斥替代，先看你的流量分布、团队协作方式与后端常驻需求。',
		left: {
			brandId: 'sealos',
			title: '更适合选 Sealos',
			badge: '推荐',
			recommended: true,
			summary: '面向国内或亚洲用户的全栈应用、团队 SaaS 后台、AI Agent 与带数据库的长驻容器服务。',
			points: [
				'需要多人协作部署或按需弹性消耗，不想按部署成员额外支付 $20/席·月订阅费，也不希望触发免费层硬上限即停',
				'主要用户位于中国大陆，需要北京、广东、杭州低延迟直连可用区，或需要新加坡免备案节点与人民币正规开票',
				'需要 7×24 常驻 Docker 容器、持久卷（PVC）、后台长任务或不断线的 WebSocket / AI Agent 守护进程（不受函数时长上限与 5 分钟闲置缩容约束）',
				'希望把应用与 PostgreSQL / MySQL / Redis 托管在同工作空间内网中，省去跨云拼接外部数据库的连接延迟与多份账单',
			],
		},
		right: {
			brandId: 'vercel',
			title: '更适合选 Vercel',
			summary: '面向全球访客的纯前端站点、文档站、Next.js / Astro 应用与轻量低流量单人项目。',
			points: [
				'访问者遍布欧美及全球多地，极度看重 126 个边缘 PoP 带来的静态资源与边缘渲染首屏速度',
				'单人维护且月用量在 100 GB Fast Data Transfer、4 小时 Active CPU 与 100 万次函数调用以内，可直接用永久免费的 $0/月 Hobby 计划起步',
				'前端团队重度依赖每个 Git Pull Request 自动生成独立 Preview URL、页面可视化评论批注与 Edge Middleware，全球边缘前端原生工作流开箱即用',
			],
		},
	},
	matrix: {
		heading: '核心能力速览对比',
		subtitle: '8 个真实工程选型维度逐项对照，坦诚呈现 Vercel 在全球边缘前端生态的领先优势与全栈场景的边界。',
		rows: [
			{
				dimension: '全球边缘 CDN 与 Next.js 原生整合',
				leftValue: '聚焦区域化容器托管，如需全球多地边缘静态缓存需自行前置 CDN',
				rightValue: '覆盖 51 国 126 个边缘 PoP，Next.js 官方打造，ISR、图片优化与 Edge Middleware 开箱即用',
				winner: 'right',
				winnerLabel: '更优',
			},
			{
				dimension: 'Git PR 预览环境与前端协作',
				leftValue: '支持 Git / 镜像 / 内置 Agent 快速部署与临时 HTTPS，但不内置 PR 级页面视觉批注层',
				rightValue: '每次 Pull Request 自动生成独立 Preview URL，内置团队页面评论标注与可视化审核流',
				winner: 'right',
				winnerLabel: '更优',
			},
			{
				dimension: '单人免费层入门门槛',
				leftValue: `无永久 $0 免费套餐；首次下载登录并完成实名，赠 ¥${COMPARE_WELCOME_CREDIT_CNY} 余额，用完后按实际用量付费`,
				rightValue:
					'Hobby $0/月（单人账户）：含 100 GB Fast Data Transfer、10 GB Fast Origin Transfer、4 小时 Active CPU 与 100 万次函数调用；超限不可加购，需等周期重置（通常 30 天）或升 Pro',
				winner: 'right',
				winnerLabel: '更优',
			},
			{
				dimension: '多人协作与超额加购成本',
				leftValue: '不按团队成员人数收取席位订阅费，无免费层硬上限卡停，按实际资源小时用量人民币计费',
				rightValue:
					'Hobby 仅限单人且超限不可加购；多人部署或超额加购须升 Pro（$20/月平台费含 1 个部署席位 + $20 额度，每增 1 位部署成员 +$20/月；Viewer 免费）',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '7×24 常驻容器、长连接与持久卷',
				leftValue:
					'原生 7×24 常驻运行任意 Dockerfile，支持持久卷（PVC）与不断线长连接，无函数超时截断与闲置缩容',
				rightValue:
					'Fluid compute 函数最长 300s（Hobby）/ 800s（Pro GA，1800s 为 Beta）；支持 WebSocket 与 Container Runtime（Beta），但 WebSocket 达 maxDuration 即关闭、容器生产环境 5 分钟无流量自动缩容，无持久本地盘',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '同集群托管数据库',
				leftValue:
					'一键创建托管 PostgreSQL / MySQL / Redis / MongoDB（无额外软件授权费），同工作空间内网不占公网端口且免流量费，内置定时备份',
				rightValue:
					'自有存储为 Vercel Blob 与 Global Config；关系型/缓存/向量数据库须经 Vercel Marketplace 接入 Neon、Supabase、Upstash 等第三方单独计费',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '中国大陆访问延迟与合规节点',
				leftValue: '提供北京、广东、杭州国内直连可用区，并同步提供新加坡免备案可用区，国内访问稳定可控',
				rightValue:
					'官方 19 个计算区域与 126 个 PoP 均不含中国大陆（最近为香港 hkg1、新加坡 sin1）；官方文档明示不保证大陆可用性与性能，且不支持 ICP 备案',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '支付结算与企业开票',
				leftValue: '支持微信、支付宝、企业对公转账与国内正规增值税发票，人民币按量直扣',
				rightValue: '美元结算，主要依赖国际信用卡，不支持微信/支付宝及国内增值税专票',
				winner: 'left',
				winnerLabel: '更优',
			},
		],
	},
	billing: {
		heading: '典型场景月账单对照',
		subtitle: `从单人轻站点到 3 人协作生产 SaaS，对照两套计费模型在不同阶段的真实月支出（核价日期 ${COMPARE_VERIFIED_DATE_ZH}）。`,
		regionNote: `Sealos 账单按北京可用区 720 小时/月公开单价推导，均已包含 1 个公网访问端口（北京/广东 ¥5.04/月；HTTPS/TLS 证书本身不额外收费），不含外网出网流量（${formatCny(liteBja.networkPerGiB)}/GiB），同工作空间内网互访免流量费。`,
		footnote:
			'注：Sealos 托管数据库按实际所选实例规格同价计费、无额外软件授权费；Vercel Pro 平台费 $20/月（含 1 个部署席位 + $20 月度用量额度 + Flat Rate CDN 100 万请求/1 TB，超出转按量），额外部署成员 $20/席·月（Viewer 免费），关系型数据库需经 Marketplace 第三方另计；汇率按 1 USD ≈ ¥7.25 作量级参考，实际以发卡行结算为准。',
		sealosRegionIds: ['bja'],
		rows: [
			{
				scenario: '单人轻量文档站 / Next.js 演示站',
				spec: '单人维护、低并发静态与轻 SSR，月流量 100 GB 内',
				leftCost: `北京 ${liteBja.formattedMonthly}`,
				leftDetail: `0.2C/512Mi/1Gi/1端口：${liteBja.formattedBreakdown}`,
				rightCost: '$0/月（Hobby）',
				rightDetail: '单人免费层，含 100 GB Fast Data Transfer 与 4h Active CPU（超限不可加购）',
				winner: 'right',
				winnerLabel: '免费更优',
			},
			{
				scenario: '单人全栈应用 + 数据库（常驻 / 可弹性加购）',
				spec: '应用 + 内网库合计 1 核 · 2Gi 内存 · 10Gi 卷 · 1 公网端口',
				leftCost: `北京 ${fullstackBja.formattedMonthly}`,
				leftDetail: `${fullstackBja.formattedBreakdown}（按应用与内网库合计资源估算，库走内网不占公网端口且免流量费）`,
				rightCost: '$20/月起 + 外部数据库',
				rightDetail: '升 Pro 获 800s 时长与超额按量（≈ ¥145/月，含 $20 额度），Neon / Supabase 等库另计',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				scenario: '3 人团队生产 SaaS（前后端 + 数据库）',
				spec: '应用 + 内网库合计 2 核 · 4Gi 内存 · 20Gi 卷 · 1 公网端口（3 位部署成员）',
				leftCost: `北京 ${teamBja.formattedMonthly}`,
				leftDetail: `${teamBja.formattedBreakdown}（按应用与内网库合计资源估算，团队协作不按人头收费）`,
				rightCost: '$60/月起 + 外部库与后台',
				rightDetail: 'Pro $20 平台费 + 2 个额外部署席位 $40 = $60/月（≈ ¥435/月），外部库与常驻 Worker 另计',
				winner: 'left',
				winnerLabel: '更优',
			},
		],
	},
	deepDives: {
		heading: '关键维度深入拆解',
		subtitle: '看清无服务器边缘与容器托管背后的底层差异，避免项目上线后被迫二次迁移。',
		items: [
			{
				id: 'serverless-vs-container',
				dimension: '01 · 运行时模型',
				headline: 'Fluid compute 适合短平快请求，常驻容器适合完整后端与长任务',
				summary:
					'Vercel 已提供 Fluid compute、WebSocket 与 Container Runtime（Beta），但本质仍是按需伸缩的函数型运行时。',
				leftTitle: 'Sealos 常驻容器',
				leftBody:
					'基于标准 Kubernetes 容器运行时，任何能打成 Docker 镜像的 Python / Go / Rust / Java / Node.js 服务都可 7×24 常驻内存，自由挂载持久卷、运行后台队列、维护内存缓存与不断线长连接，不会因单次请求超时或短时无流量被回收。',
				rightTitle: 'Vercel Fluid compute 与 Container Runtime（Beta）',
				rightBody:
					'Fluid compute 按请求活跃 CPU 计费，等待数据库或大模型响应期间不计 CPU 费用，对突发流量伸缩极佳；Container Runtime（Beta）已支持运行 Dockerfile/OCI 镜像，但沿用 Functions 时长限制（Hobby 300s / Pro 800s GA，1800s Beta）与 Active CPU 计费，且生产环境 5 分钟无流量即缩容（SIGTERM + 30 秒宽限），WebSocket 连接到达函数最大时长也会关闭且重连不保证落回同一实例。',
			},
			{
				id: 'edge-vs-domestic',
				dimension: '02 · 网络与覆盖',
				headline: '面向欧美看重全球 126 个 PoP，面向国内则更依赖本土可用区',
				summary: '用户在哪，节点就在哪——网络拓扑直接决定真实打开速度与接口稳定性。',
				leftTitle: 'Sealos 国内 + 新加坡',
				leftBody:
					'已完成备案的国内业务直接部署在北京、广东或杭州可用区，直连国内三大运营商网络，API 与首屏延迟稳定；未备案的出海或个人工具可选新加坡可用区，兼顾亚洲延迟与免备案便利。',
				rightTitle: 'Vercel 全球边缘网络',
				rightBody:
					'在全球 51 个国家拥有 126 个 CDN PoP 与 19 个计算区域（亚洲临近区域为香港 hkg1、新加坡 sin1、东京 hnd1、大阪 kix1、首尔 icn1），欧美与海外访问堪称标杆；但官方文档「Access from mainland China」专节明确写明：中国大陆无计算区域或 PoP、不保证大陆可用性与性能，且不支持 ICP 备案。',
			},
			{
				id: 'commercial-seats',
				dimension: '03 · 团队与超额账单曲线',
				headline: '从单人免费层走向超额加购或多人团队时，订阅台阶最容易超出预期',
				summary: '很多团队从 Vercel Hobby 起步，但在流量触顶或拉入第二位部署成员时遇到费用跃升。',
				leftTitle: 'Sealos 纯按量无席位费',
				leftBody:
					'无论个人开发、创业小团队还是企业协作，都不收取固定成员席位费；应用、数据库与存储按实际小时用量统一扣减共享余额，项目暂停即停止算力计费，成本曲线始终贴合真实业务负载。',
				rightTitle: 'Vercel 硬上限与席位叠加',
				rightBody:
					'Hobby（$0/月）仅限单人且触达额度后不可加购，需等周期重置（通常 30 天）或升级 Pro（并遵守 Fair Use Guidelines，禁止代理/VPN、外链热链媒体托管、爬虫与未授权压测）。升级 Pro 为 $20/月平台费（含 1 个部署席位 + $20 额度），每增加 1 位触发部署的 Owner/Member 成员再叠加 $20/月（Viewer 席位免费）。',
			},
			{
				id: 'database-topology',
				dimension: '04 · 数据库与运维一体化',
				headline: '单工作空间内网托管，还是多平台 Marketplace 组合拼装',
				summary: '现代全栈应用很少只有前端页面，数据库延迟与账单碎片化同样关键。',
				leftTitle: 'Sealos 一体化工作空间',
				leftBody:
					'在同一个工作空间内一键创建应用、PostgreSQL / MySQL / Redis / MongoDB、对象存储与 AI Gateway，服务之间走集群内部域名零出网费通信，账单、权限与定时备份集中在一张控制台内管理。',
				rightTitle: 'Vercel Marketplace 组合',
				rightBody:
					'Vercel 自有存储为 Vercel Blob 与 Global Config，同时通过 Marketplace 深度集成了 Neon、Supabase、Upstash 等第三方数据库，环境变量一键注入体验顺滑；但你仍需分别管理各家服务商的配额上限、跨区连接延迟与各自账单。',
			},
		],
	},
	faqs: [
		{
			question: 'Next.js 全栈项目部署在 Sealos 上，支持 SSR 和 API Routes 吗？',
			answer: '完全支持。Next.js 开启 standalone 输出后打包为标准容器镜像部署到 Sealos，即可完整运行 SSR、App Router、Server Actions、API Routes 以及任意后台定时任务，无需担心无服务器函数超时限制。',
		},
		{
			question: 'Vercel Hobby 免费版有哪些核心限制？什么情况下需要升级到 Pro？',
			answer: '截至 2026 年 12 月 15 日核查，Vercel Hobby（$0/月）面向单人账户，每月含 100 GB Fast Data Transfer、10 GB Fast Origin Transfer、100 万次函数调用与 4 小时 Active CPU，受 Fair Use Guidelines 约束（禁止代理/VPN、外链热链媒体托管、爬虫、挖矿与未授权压测）。核心限制在于 Hobby 不可加购超额用量——触顶后需等周期重置（通常 30 天），需要超额按量、800s 函数时长或多人部署协作时须升级 Pro（$20/月平台费含 1 个部署席位 + $20 额度，额外部署成员 $20/席·月）。',
		},
		{
			question: '如果我既想享受 Vercel 全球前端加速，又需要后端常驻与数据库，可以混用吗？',
			answer: '可以。不少出海团队会把面向欧美访客的静态营销页留在 Vercel，而把常驻后端 API、AI Agent、后台队列与托管数据库部署在 Sealos（新加坡或国内可用区），这样既能避开高昂的外部数据库与长任务费用，又保留全球静态分发优势。',
		},
		{
			question: 'Sealos 的北京区和新加坡区有什么区别？价格差多少？',
			answer: '北京、广东、杭州可用区面向国内直连低延迟，算力单价显著更低（如 1C2G+10G+1 端口北京区约 ¥33.57/月，HTTPS/TLS 证书本身不额外收费，计费项为对外公网端口 ¥5.04/月），绑定自定义域名需完成国内 ICP 备案；新加坡可用区支持免备案绑定自定义域名（端口约 ¥10.01/月），适合海外或未备案项目。',
		},
		{
			question: 'Vercel 已支持 WebSocket 和 Container Runtime（Beta），为什么常驻后端仍建议容器托管？',
			answer: 'Vercel 官方文档已开放全计划 WebSocket（需 Fluid compute）与 Container Runtime（Beta，支持 Dockerfile/OCI 镜像），但两者都受限于无服务器生命周期：WebSocket 连接到达函数 maxDuration（Hobby 300s / Pro 800s）即被关闭，重连不保证落回同一实例；Container Runtime 生产环境 5 分钟无流量即自动缩容且无持久本地盘。如果你的 IM、后台 Worker 或 AI Agent 需要 7×24 不断线运行与持久状态，常驻容器依然是更自然、排查成本更低的架构。',
		},
	],
	sources: [
		{
			label: 'Vercel Pricing: Hobby, Pro, and Enterprise',
			publisher: 'Vercel 官网',
			url: 'https://vercel.com/pricing',
			note: '核对 Hobby ($0，不可加购)、Pro ($20/月平台费含 1 席位与 $20 额度) 套餐卡片与 FAQ',
		},
		{
			label: 'Vercel Hobby & Pro Plan Documentation',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/plans/hobby',
			note: '核对 Hobby 额度表（100 GB 流量、10 GB Origin、4h Active CPU、100 万调用）与 Pro 差异',
		},
		{
			label: 'Vercel Limits & Fair Use Guidelines',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/limits/fair-use-guidelines',
			note: '核对 Fair Use 适用范围、明确禁止用途与 Pro 超额 on-demand 费率',
		},
		{
			label: 'Vercel Functions Limitations',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/functions/limitations',
			note: '核对 Hobby 300s / Pro 800s（GA）与 1800s（Beta）时长、内存、250 MB 包体与 4.5 MB 请求体限制',
		},
		{
			label: 'WebSocket Support in Vercel Functions',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/functions/websockets',
			note: '核对全计划 WebSocket 达函数 maxDuration 即关闭、重连不保证落回同实例的边界',
		},
		{
			label: 'Container Runtime (Beta) in Vercel Functions',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/functions/runtimes/container',
			note: '核对 OCI Dockerfile 支持、沿用 Functions 限制与生产环境 5 分钟无流量自动缩容机制',
		},
		{
			label: 'Vercel Edge Network Regions & Access from Mainland China',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/edge-network/regions',
			note: '核对 19 个计算区域、126 个 CDN PoP 及中国大陆无节点/不保证可用性/不支持 ICP 说明',
		},
		{
			label: 'Vercel Storage & Marketplace Overview',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/storage',
			note: '核对 Vercel Blob、Global Config 与 Neon / Upstash / Supabase Marketplace 接入模式',
		},
		{
			label: 'Sealos 公有云可用区计价标准',
			publisher: 'Sealos 官方文档',
			url: `${SITE_URL}/docs/billing`,
			note: '核对 Sealos 4 个可用区 CPU、内存、存储卷、公网端口与外网流量按量单价',
		},
	],
	contextualLink: {
		label: '已经决定从 Vercel 迁出？',
		description: '先把 Next.js standalone 与常驻后端分开评估，再用临时域名完成 SSR、缓存和登录回调验收。',
		ctaLabel: '查看 Next.js 容器部署实操',
		href: '/blog/nextjs-standalone-sealos-https-deploy',
	},
	migration: {
		heading: '怎么从 Vercel 平滑迁过来',
		subtitle: '不是把函数原样搬走：先分清边缘页面、常驻服务与外部数据库，再逐层替换平台依赖。',
		steps: [
			{
				title: '拆分边缘页面与常驻服务',
				detail: '列出 Next.js 页面、API、定时任务与后台 Worker，确认哪些需要 7×24 进程；边缘中间件和图片优化按目标容器架构重新实现。',
			},
			{
				title: '生成容器镜像并迁移环境变量',
				detail: '使用 standalone 输出构建 linux/amd64 镜像，配置监听端口与健康检查；重建 Vercel Blob、Marketplace 数据库和第三方密钥，不复制失效的预览环境变量。',
			},
			{
				title: '迁移数据与持久文件',
				detail: '导出外部 PostgreSQL 后导入同工作空间内网实例，核对行数、序列与扩展；Blob 文件同步到对象存储或持久卷，并验证上传与下载权限。',
			},
			{
				title: '用临时域名验收关键链路',
				detail: '验证 SSR、ISR 替代缓存、登录、支付回调、图片访问和后台任务；同时记录首屏、P95 延迟与真实小时账单。',
			},
			{
				title: '灰度切流并保留回滚',
				detail: '先切部分流量或子域名，确认错误率与缓存命中后切换主域名；旧平台继续保留到回滚窗口结束，避免数据库双写失控。',
			},
		],
		resourceLinks: [
			{
				label: 'Next.js standalone 部署与 HTTPS 验收',
				href: '/blog/nextjs-standalone-sealos-https-deploy',
				note: '从镜像构建到自定义域名验收。',
			},
			{
				label: 'Node.js / Python 常驻后端上线',
				href: '/blog/node-python-backend-https-deployment',
				note: '端口、进程守护、日志与公网访问。',
			},
		],
	},
	templateSlugs: ['full-stack-fastapi', 'affine', 'new-api'],
	relatedReads: [
		{
			label: 'Next.js 容器化部署与 HTTPS 验收',
			href: '/blog/nextjs-standalone-sealos-https-deploy',
			note: '把 Next.js standalone 镜像部署到 Sealos 并完成自动 HTTPS 验收',
		},
		{
			label: '常驻后端上云完整流程',
			href: '/blog/node-python-backend-https-deployment',
			note: 'Node.js 与 Python 常驻后端的镜像构建、端口配置与 HTTPS 验收',
		},
		{
			label: '按量计费成本账',
			href: '/blog/payg-cloud-vs-monthly-ecs-cost-comparison',
			note: '按 Sealos 四可用区单价与在线时长算清云服务器与按量托管成本',
		},
	],
	relatedSlugs: ['vercel-vs-railway', 'railway', 'zeabur', 'lightweight-server'],
};
