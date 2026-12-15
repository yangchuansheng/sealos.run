import { formatCny } from '../../pricing/payg-prices.ts';
import { SITE_URL } from '../../seo/site.ts';
import { COMPARE_VERIFIED_DATE_ZH, COMPARE_WELCOME_CREDIT_CNY } from '../constants.ts';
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

export const COMPARE_VERCEL_VS_RAILWAY_ENTRY: ComparePageEntry = {
	slug: 'vercel-vs-railway',
	kind: 'versus',
	group: 'third-party-roundup',
	brands: ['vercel', 'railway'],
	columnLabels: {
		left: 'Vercel',
		right: 'Railway',
		third: 'Sealos（第三选择参考）',
	},
	highlightColumn: 'none',
	seo: {
		title: 'Vercel vs Railway 对比（2026）：架构与月账单选型 | Sealos',
		description:
			'客观对比 Vercel 与 Railway：从 126 节点全球边缘 CDN、Fluid compute 到常驻 Docker 容器、托管数据库与 $5/$20 账单曲线，并在国内直连与人民币按量场景给出 Sealos 参考。',
		keywords: [
			'Vercel vs Railway',
			'Vercel 和 Railway 区别',
			'Railway 对比 Vercel',
			'全栈部署平台选型',
			'海外 PaaS 对比',
		],
	},
	card: {
		title: 'Vercel vs Railway',
		summary:
			'全球边缘无服务器 vs 全栈容器按分钟计费：从运行时边界、托管数据库、月账单增长到亚洲网络，客观拆解各自适合什么项目。',
		verdict: {
			label: 'Vercel 3 : 3 Railway',
			tone: 'neutral',
		},
		priceHook: {
			label: '1C2G 常驻账单参考',
			value: `Railway ${railwayFullstack.formattedMonthly}`,
			detail: '按官方满载单价推导；实际按分钟计费，Sealos 北京同规格约 ¥33.57/月且含公网端口。',
			href: '/compare/railway',
		},
	},
	hero: {
		eyebrow: '热门平台对决 · 客观评测',
		h1: 'Vercel vs Railway：无服务器与容器 PaaS 怎么选',
		lead: 'Vercel 和 Railway 是当下海外开发者呼声最高的两大部署平台，但二者的底层假设截然不同：前者围绕全球边缘前端与无服务器函数构建，后者围绕任意 Docker 常驻容器与一体化数据库画布构建。本文按业务场景逐维对照各自边界，并梳理两者共同的落地盲区。',
	},
	verifiedDate: '2026-12-15',
	verifiedDateZh: '2026 年 12 月 15 日',
	lastModified: '2026-12-15T03:30:00Z',
	disclaimer:
		'本页为独立第三方选型对比，与 Vercel Inc.、Railway Corp. 均无隶属关系；双方套餐配额、费率、数据库边界与计算区域均于 2026-12-15 核对官方文档。',
	conclusions: {
		heading: '先说结论',
		subtitle:
			'两家都是各自细分赛道的一流产品，真正决定选型的只有一件事：你的代码是「前端边缘驱动」还是「常驻后端驱动」。',
		left: {
			brandId: 'vercel',
			title: '更适合选 Vercel',
			summary: '以 Next.js / Astro / Nuxt 为主、访客遍布全球、强调极致首屏速度与 PR 预览协作的项目。',
			points: [
				'静态页面、营销官网、内容站或轻 BFF 架构，需要 126 个全球边缘 PoP 自动加速与 Edge Middleware；从 GitHub 推送后可自动构建并生成全球边缘 Preview URL',
				'团队强依赖每个 Git Pull Request 自动生成独立预览链接与页面可视化批注协作流',
				'单人轻量前端项目月用量在 100 GB Fast Data Transfer 与 4h Active CPU 内，可直接用 $0/月 Hobby 计划长期免休眠托管',
			],
		},
		right: {
			brandId: 'railway',
			title: '更适合选 Railway',
			summary: '包含任意后端语言、Dockerfile、后台队列、常驻长连接与同项目托管数据库的完整应用。',
			points: [
				'后端使用 Python、Go、Rust、Java 或自定义 Dockerfile，需要 7×24 常驻进程、Cron 或持久化 Volume 存储；从 GitHub 推送后可自动探测框架并完成首次部署',
				'希望在同一可视化画布中一键部署官方维护的 PostgreSQL / MySQL / Redis / MongoDB 模板（Pro/Enterprise 新库默认开定时备份），并用私有内网免出网费直连；数据库服务器由 Railway 托管，团队无需自管补丁与备份基础设施',
				'希望以 Hobby $5/月保底（含 $5 用量额度）起步跑 always-on 常驻容器，或团队升级 Pro $20/月保底直接获无限工作空间席位；GitHub 推送后还可自动识别框架、完成构建与首次部署',
			],
		},
		thirdOption: {
			eyebrow: '当两者共同痛点刚好卡住你的业务',
			title: '需要国内直连、人民币结算与正规开票时的第三选择：Sealos',
			summary:
				'Vercel 与 Railway 均面向欧美开发者体系打造：两者都没有中国大陆直连节点，且均以美元信用卡结算、无法开具国内增值税发票。如果你的核心用户在国内，或希望兼得全栈容器、同内网托管数据库与无月租人民币按量计费，Sealos 会是更贴地的方案。',
			points: [
				'网络双覆盖：北京、广东、杭州国内直连可用区 + 新加坡免备案可用区，不再受跨境抖动困扰',
				`无月租无席位费：按实际小时用量人民币扣费（微信/支付宝/对公），首次下载登录并完成实名，赠 ¥${COMPARE_WELCOME_CREDIT_CNY} 余额`,
				'与 Railway 同属完整容器栈：支持任意 Docker 镜像、持久卷、同工作空间托管数据库与应用商店模板',
			],
			primaryLink: {
				label: '查看 Sealos vs Vercel 详评',
				href: '/compare/vercel',
			},
			secondaryLink: {
				label: '查看 Sealos 按量计费',
				href: '/pricing/payg',
			},
		},
	},
	matrix: {
		heading: '核心能力 7 维直面对比',
		subtitle:
			'不偏袒任何一方：Vercel 与 Railway 在各自优势上各拿 3 分，第三选择 Sealos 另列国内直连与人民币按量维度。',
		rows: [
			{
				dimension: '全球边缘 CDN 与前端生态',
				leftValue:
					'51 国 126 个边缘 PoP 与 19 个计算区域，Next.js 原生深度整合，自动图片优化、ISR 与 Edge Middleware 开箱即用',
				rightValue:
					'动态容器部署在 4 个源站区域（美西、美东、阿姆斯特丹、新加坡）；静态 Websites 另由 28 个全球边缘位置提供，零容器、不限静态带宽与请求',
				thirdValue: '聚焦区域化容器托管，如需全球静态边缘加速需自行前置 CDN',
				winner: 'left',
				winnerLabel: 'Vercel 更优',
			},
			{
				dimension: 'PR 预览环境与前端协作',
				leftValue: '每个 PR 自动生成独立预览链接，内置页面级视觉评论标注与团队审核体验',
				rightValue: '支持 PR 隔离环境用于全栈联调，但不提供前端页面叠加批注工具',
				thirdValue: '支持 Git 部署与临时 HTTPS 验收，但不内置 PR 页面视觉批注层',
				winner: 'left',
				winnerLabel: 'Vercel 更优',
			},
			{
				dimension: '免费层免休眠可用度',
				leftValue:
					'Hobby $0/月（单人）：含 100 GB Fast Data Transfer、4h Active CPU 与 100 万次调用，静态站与短请求不休眠（超限不可加购）',
				rightValue:
					'新账号含 30 天一次性 $5 Trial；永久 Free 计划 $0/月含 $5/月额度（1 项目 3 服务、每服务上限 1 vCPU / 0.5 GB 内存 / 0.5 GB 卷），但 5–10 分钟无出站流量即休眠且自定义域名仅 Trial 可用',
				thirdValue: '无永久 $0 套餐；首次下载登录并完成实名赠 ¥10 余额，之后按实际资源用量付费',
				winner: 'left',
				winnerLabel: 'Vercel 更优',
			},
			{
				dimension: '任意 Docker、7×24 常驻与持久卷',
				leftValue:
					'Functions 最长 300s（Hobby）/ 800s（Pro GA，1800s Beta）；虽支持 WebSocket 与 Container Runtime（Beta），但 WebSocket 达 maxDuration 关闭、容器生产环境 5 分钟闲置缩容，无持久本地盘',
				rightValue:
					'原生支持任意 Dockerfile 与 7×24 always-on 常驻容器（Hobby 起不休眠），卷存储 Hobby ≤5 GB / Pro ≤1 TB',
				thirdValue: '支持任意 Dockerfile / OCI 镜像、7×24 常驻进程、持久卷与不断线长连接',
				winner: 'right',
				winnerLabel: 'Railway 更优',
			},
			{
				dimension: '托管数据库与多服务编排',
				leftValue:
					'自有存储为 Vercel Blob 与 Global Config；关系型/缓存/向量数据库须经 Marketplace 接入 Neon、Supabase、Upstash 等第三方单独计费',
				rightValue:
					'同画布一键部署官方维护的 PostgreSQL / MySQL / Redis / MongoDB 及 HA 变体（Pro/Ent 新库默认定时备份，私有内网免出网费；注：官方当前无公开 uptime SLA）',
				thirdValue: 'PostgreSQL / MySQL / Redis / MongoDB 同工作空间内网托管，可配置定时备份',
				winner: 'right',
				winnerLabel: 'Railway 更优',
			},
			{
				dimension: '常驻小项目与多人团队门槛',
				leftValue:
					'超限加购或多人部署须升 Pro（$20/月平台费含 1 个部署席位 + $20 额度），额外部署成员 $20/席·月线性叠加',
				rightValue:
					'Hobby $5/月保底（含 $5 用量额度）即可 always-on 常驻；Pro $20/月保底（含 $20 额度）直接提供无限工作空间席位',
				thirdValue: '不按团队成员收取固定席位费，应用、数据库与存储按实际小时用量结算',
				winner: 'right',
				winnerLabel: 'Railway 更优',
			},
			{
				dimension: '中国大陆直连与人民币按量',
				leftValue: '19 个计算区域与 126 个 CDN PoP 均不含中国大陆，美元结算且无法提供国内增值税发票',
				rightValue: '仅美西、美东、阿姆斯特丹与新加坡 4 个部署区域，无中国大陆节点，以美元结算',
				thirdValue: '提供北京、广东、杭州国内可用区与新加坡免备案可用区，人民币按量结算并支持国内开票',
				winner: 'third',
				winnerLabel: 'Sealos 更贴合国内团队',
			},
		],
	},
	billing: {
		heading: '典型场景月账单对照（含 Sealos 人民币参考）',
		subtitle: `透明拆解 Vercel 平台费与席位、Railway 分钟级算力单价与 Sealos 北京/新加坡按量账单的真实差异（核价日期 ${COMPARE_VERIFIED_DATE_ZH}）。`,
		regionNote: `Railway 满载基准按官方单价 $20/vCPU·月 + $10/GB·月 + $0.15/GB 卷推导（实际按分钟计费，低负载会低于满载值，构建本身免费）；Sealos 账单含 1 个公网访问端口（北京 ¥5.04/月、新加坡 ¥10.01/月；HTTPS/TLS 证书本身不额外收费），不含出网流量（${formatCny(liteBja.networkPerGiB)}/GiB），内网互访免流量费。`,
		footnote:
			'注：Vercel 与 Railway 均以美元结算且无中国大陆直连节点；Sealos 列按应用与内网数据库合计规格提供人民币按量参考（托管数据库按实际所选实例规格同价计费、无额外软件授权费），最终账单均以各平台实际消耗为准。',
		sealosRegionIds: ['bja', 'sgp'],
		rows: [
			{
				scenario: '单人轻量前端 / 原型验证',
				spec: '低并发静态页与轻量 API',
				leftCost: '$0/月（Hobby）',
				leftDetail: '单人免费层，含 100 GB Fast Data Transfer（超限不可加购）',
				rightCost: '$0–$5/月',
				rightDetail: '永久 Free 含 $5/月额度但 5–10 分钟无出站流量即休眠；always-on 需 Hobby $5/月保底',
				thirdCost: `北京 ${liteBja.formattedMonthly}`,
				thirdDetail: `0.2C/512Mi/1Gi/1端口，无月租，首次下载登录并完成实名，赠 ¥${COMPARE_WELCOME_CREDIT_CNY} 余额`,
				winner: 'left',
				winnerLabel: 'Vercel 免费更优',
			},
			{
				scenario: '全栈 API + 托管数据库（7×24 常驻）',
				spec: '应用 + 内网库合计 1 核 · 2Gi 内存 · 10Gi 卷 · 1 公网端口',
				leftCost: '$20/月起 + 外部库',
				leftDetail: '升 Pro 获 800s 时长与超额加购（$20/月含 1 席位与 $20 额度），外部 Neon / Supabase 另计',
				rightCost: `满载约 ${railwayFullstack.formattedMonthly}`,
				rightDetail: '按分钟计实际占用（满载 vCPU $20 + RAM $20 + 卷 $1.50），低负载可显著下降，构建免费',
				thirdCost: `北京 ${fullstackBja.formattedMonthly}`,
				thirdDetail: `新加坡 ${fullstackSgp.formattedMonthly}（按应用与内网库合计资源估算，均含 1 端口，内网库免出网费）`,
				winner: 'third',
				winnerLabel: '国内/人民币更省',
			},
			{
				scenario: '小团队常驻生产服务（3 人协作）',
				spec: '应用 + 内网库合计 2 核 · 4Gi 内存 · 20Gi 卷 · 1 公网端口',
				leftCost: '$60/月起 + 外部库',
				leftDetail: 'Pro $20 平台费 + 2 个额外部署席位 $40 = $60/月，另计外部数据库与常驻后端',
				rightCost: `Pro $20/月起（满载 ${railwayTeam.formattedMonthly}）`,
				rightDetail: 'Pro 含 $20 额度与无限工作空间席位，按实际用量计费，最高 1 TB 卷与 42 副本',
				thirdCost: `北京 ${teamBja.formattedMonthly}`,
				thirdDetail: `${teamBja.formattedBreakdown}（按应用与内网库合计资源估算，不按成员人头收席位费）`,
				winner: 'third',
				winnerLabel: '团队无席位费',
			},
		],
	},
	deepDives: {
		heading: '关键维度深入拆解',
		subtitle: '把架构分工、数据库账单与国内/海外真实访问体验一次讲透。',
		items: [
			{
				id: 'architecture-split',
				dimension: '01 · 架构分工',
				headline: '最常见的海外组合其实是「Vercel 管前端 + Railway 管后端」',
				summary: '两者的能力几乎呈镜像互补，很多团队并不是二选一，而是按前后端边界拆分部署。',
				leftTitle: 'Vercel 擅长的前端边缘层',
				leftBody:
					'静态页面、SSR 页面、图片裁剪、地理路由与轻量 API 在 Vercel 上能直接命中离用户最近的边缘 PoP，部署与回滚耗时以秒计。尽管 Vercel 也提供 WebSocket 与 Container Runtime（Beta），但受限于函数最大时长与生产环境 5 分钟闲置缩容，更适合请求驱动型负载。',
				rightTitle: 'Railway 擅长的常驻后端层',
				rightBody:
					'当业务出现消息队列消费者、定时任务、自定义 Python AI 推理依赖或 7×24 长连接服务时，Railway（Hobby 及以上 always-on）的标准容器与持久卷模型不需要你把代码硬改造成无服务器函数，且服务构建本身免费。',
				sealosNote:
					'如果团队不希望同时维护两套海外控制台与两份美元账单，Sealos 可以在同一工作空间内同时承载前端容器、常驻后端与托管数据库。',
			},
			{
				id: 'database-and-egress',
				dimension: '02 · 数据库与流量边界',
				headline: '跨平台连库多了一份账单与延迟，单平台托管也要看清 SLA 边界',
				summary: '把应用与数据库放在同一个私有内网中能省下出网费，但也需要留意官方备份与可用性承诺。',
				leftTitle: 'Vercel + Marketplace 第三方数据库',
				leftBody:
					'Vercel 自有存储为 Vercel Blob 与 Global Config，关系型与缓存数据库（PostgreSQL / Redis）依赖 Marketplace 第三方服务商（Neon、Upstash、Supabase）。连接池配置与跨厂商配额告警需要额外留意。',
				rightTitle: 'Railway 同画布内网数据库',
				rightBody:
					'Railway 官方维护 PostgreSQL / MySQL / Redis / MongoDB 模板及 HA 变体，Pro/Enterprise 新库默认开启定时备份，私有内网通信可规避 $0.05/GB 公网出网费；但需注意官方数据库文档明确声明「Railway does not publish an uptime SLA today」，对强 SLA 有硬要求的团队需提前评估。',
			},
			{
				id: 'pricing-dynamics',
				dimension: '03 · 账单增长模型',
				headline: 'Vercel 怕「部署席位叠加 + 超额流量」，Railway 怕「内存常驻泄漏」',
				summary: '两种计费机制各有最容易踩中超额账单的盲区。',
				leftTitle: 'Vercel 账单敏感点',
				leftBody:
					'Hobby 硬上限不可加购；升级 Pro（$20/月平台费含 1 个部署席位 + $20 额度）后，每新增一位触发部署的 Owner/Member 成员就要叠加 $20/月席位费（Viewer 免费）；遭遇大文件分发或异常刷流量时，需提前用支出提醒控制 Fast Data Transfer 超额。',
				rightTitle: 'Railway 账单敏感点',
				rightBody:
					'Railway 构建免费且 Pro 提供无限工作空间席位，但运行时按分钟计费（$20/vCPU·月 + $10/GB·月 + $0.15/GB 卷 + $0.05/GB 出网），如果常驻进程存在内存泄漏或微服务堆叠过多，月账单会很快突破 $5 Hobby / $20 Pro 保底额度。',
			},
			{
				id: 'china-and-asia-access',
				dimension: '04 · 亚洲与中国大陆体验',
				headline: 'Vercel 最近为香港/新加坡，Railway 最近为新加坡，均无中国大陆节点',
				summary: '对面向中国大陆用户或国内企业采购的团队，网络链路与财务结算往往比框架特性更关键。',
				leftTitle: 'Vercel 区域边界',
				leftBody:
					'官方提供 19 个计算区域（含香港 hkg1、新加坡 sin1、东京 hnd1、大阪 kix1、首尔 icn1）与 126 个 CDN PoP，但「Access from mainland China」专节明确表示中国大陆无区域或 PoP、不保证大陆可用性与性能，且不支持 ICP 备案。',
				rightTitle: 'Railway 区域边界',
				rightBody:
					'官方共 4 个部署区域：us-west2（加州）、us-east4-eqdc4a（弗吉尼亚）、europe-west4-drams3a（阿姆斯特丹）、asia-southeast1-eqsg3a（新加坡），无中国大陆节点，且仅支持美元结算，无法提供国内企业增值税发票。',
				sealosNote:
					'需要国内低延迟直连可选 Sealos 北京/广东/杭州可用区，需要海外免备案则选新加坡可用区，且全区域统一人民币按量结算。',
			},
		],
	},
	faqs: [
		{
			question: 'Next.js 全栈项目带 PostgreSQL，应该选 Vercel 还是 Railway？',
			answer: '如果你的访客主要在欧美且前端交互极重，推荐「Vercel 部署 Next.js + Neon/Supabase 或 Railway 部署后端/库」；如果你希望所有服务与数据库放在一个控制台里省去跨平台维护，Railway 的一体化画布更直接；如果面向国内用户或希望人民币按量结算，可直接用 Sealos 单工作空间托管前后端与托管 PostgreSQL。',
		},
		{
			question: '同样每月 $20，Vercel Pro 和 Railway Pro 买到的东西一样吗？',
			answer: '不一样。Vercel Pro 的 $20 是平台费（含 1 个部署席位 + $20 月度用量额度 + Flat Rate CDN 100 万请求与 1 TB 流量，额外部署成员 $20/席·月），核心买的是全球边缘分发与前端协作流；Railway Pro 的 $20 是保底订阅（含 $20 用量额度 + always-on 常驻容器 + 最高 1 TB 卷与 42 副本 + 30 天日志 + 无限工作空间席位），核心买的是全栈常驻算力与团队无席位费协作。',
		},
		{
			question: 'Railway 的 $5 Hobby 套餐是不是固定只花 $5？',
			answer: '不是封顶价，而是「每月最低消费 $5」。这 $5 会抵扣当月的 CPU、内存、存储卷与出网流量用量（未用完不结转下月）；实际消耗低于 $5 仍付 $5，超出部分按分钟按量加收（例如当月用量 $7，账单即为 $5 订阅 + $2 超额 = $7）。',
		},
		{
			question: 'Railway 的 Free 免费版和 Vercel Hobby 免费版哪个更实用？',
			answer: '两者均为永久 $0/月，但约束截然不同：Vercel Hobby 含 100 GB Fast Data Transfer、4h Active CPU 与 100 万次函数调用，静态站和短请求不休眠，但限单人、函数最长 300s 且超限不可加购（需等周期重置或升 Pro）；Railway 新账号先给 30 天一次性 $5 Trial（到期或用完停部署），永久 Free 计划每月含 $5 用量额度、最多 1 项目 3 服务（每服务上限 1 vCPU / 0.5 GB 内存 / 0.5 GB 卷），但自定义域名仅 Trial 可用且 5–10 分钟无出站流量即自动休眠（官方说明靠 WebSocket 或轮询队列可保活；always-on 常驻需升级 $5/月 Hobby）。',
		},
		{
			question: 'Vercel 和 Railway 支持微信、支付宝付款或国内开票吗？',
			answer: '均不支持。两家均面向全球开发者以美元计价结算，主要依赖国际信用卡。如果你需要国内支付方式、人民币按量结算或企业增值税发票，建议对比了解 Sealos。',
		},
		{
			question: '为什么很多国内出海团队最后会用 Sealos 替代「Vercel + Railway」双平台组合？',
			answer: '双平台组合意味着两份美元账单、跨云数据库网络延迟与两套监控日志。在 Sealos 中可以用同一个工作空间托管前端容器、常驻后端与内网数据库，无固定席位月租（HTTPS/TLS 证书免费，公网访问仅按对外端口计费），且同时提供国内可用区与新加坡免备案可用区。',
		},
	],
	sources: [
		{
			label: 'Vercel Pricing & Plans Documentation',
			publisher: 'Vercel 官网与文档',
			url: 'https://vercel.com/pricing',
			note: '核对 Hobby ($0，不可加购)、Pro ($20/月平台费含 1 席位与 $20 额度，额外席位 $20/月) 与配额',
		},
		{
			label: 'Vercel Edge Network Regions & Access from Mainland China',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/edge-network/regions',
			note: '核对 19 个计算区域、126 个 CDN PoP 及中国大陆无节点/不保证可用性/不支持 ICP 说明',
		},
		{
			label: 'Vercel Functions Limitations',
			publisher: 'Vercel 官方文档',
			url: 'https://vercel.com/docs/functions/limitations',
			note: '核对 Hobby 300s / Pro 800s（GA）与 1800s（Beta）时长限制及 Fluid compute 边界',
		},
		{
			label: 'Railway Pricing Plans & Resource Unit Rates',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/reference/pricing/plans',
			note: '核对 30 天 Trial、永久 Free ($5/月额度与休眠)、Hobby ($5 保底)、Pro ($20 保底无限席位)、按分钟资源单价、免费构建与静态 Websites 28 个边缘位置',
		},
		{
			label: 'Railway Deployment Regions',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/reference/regions',
			note: '核对 4 个官方部署区域（us-west2、us-east4-eqdc4a、europe-west4-drams3a、asia-southeast1-eqsg3a）',
		},
		{
			label: 'Railway Managed Databases Guide',
			publisher: 'Railway 官方文档',
			url: 'https://docs.railway.com/guides/databases',
			note: '核对 PG/MySQL/Redis/MongoDB 模板与 HA 变体、Pro/Ent 默认定时备份及无公开 uptime SLA 说明',
		},
		{
			label: 'Sealos 公有云可用区计价标准',
			publisher: 'Sealos 官方文档',
			url: `${SITE_URL}/docs/billing`,
			note: '核对 Sealos 北京与新加坡可用区按量单价、公网端口计费规则与内网免流量费说明',
		},
	],
	contextualLink: {
		label: '需要 Sealos 承接常驻后端与数据库？',
		description: '用 Docker 镜像与同工作空间托管数据库合并两套控制台，再按实际小时核算人民币账单。',
		ctaLabel: '查看 Sealos vs Railway',
		href: '/compare/railway',
	},
	migration: {
		heading: '怎么把 Vercel + Railway 组合迁到 Sealos',
		subtitle: '保留现有前后端边界，先合并运维控制面与内网数据库，不要求一次性重写业务。',
		steps: [
			{
				title: '盘点两个平台的运行边界',
				detail: '分别列出 Vercel 前端函数、Railway 常驻服务、数据库、卷、定时任务和自定义域名，确认跨平台调用与出网流量。',
			},
			{
				title: '重建镜像与环境变量',
				detail: 'Next.js 输出 standalone 镜像，Railway Dockerfile 服务可直接重建；替换两套平台的密钥、数据库连接串和预览域名。',
			},
			{
				title: '合并数据库与持久卷',
				detail: '选择同一工作空间内的 PostgreSQL、MySQL 或 Redis，导出数据后逻辑导入并校验；上传文件迁移至对象存储或持久卷。',
			},
			{
				title: '先内部联调再切前端域名',
				detail: '先用临时 HTTPS 与内部服务域名跑通登录、回调和队列消费，再将 Vercel 前端主域名切换至 Sealos，Railway 作为回滚后端。',
			},
			{
				title: '收敛账单与监控',
				detail: '观察至少一个计费周期，核对应用、数据库、存储、公网端口与出网流量；关闭不再使用的旧平台服务并清理密钥。',
			},
		],
		resourceLinks: [
			{
				label: 'Next.js 容器化部署',
				href: '/blog/nextjs-standalone-sealos-https-deploy',
				note: '前端镜像、HTTPS 与缓存验收。',
			},
			{
				label: '应用与数据库月账单拆解',
				href: '/blog/multi-module-stack-payg-cost-breakdown-region',
				note: '按可用区核算应用与内网库合计资源。',
			},
		],
	},
	templateSlugs: ['full-stack-fastapi', 'new-api', 'astrbot'],
	relatedReads: [
		{
			label: 'GitHub 项目部署账单实测（含 Railway 定价快照）',
			href: '/blog/github-oss-deploy-account-billing-cost',
			note: '从真实项目拆解按量账单与免费额度取舍，附 Railway 定价实测对照',
		},
		{
			label: '应用 + 数据库月账单逐项算',
			href: '/blog/multi-module-stack-payg-cost-breakdown-region',
			note: '按可用区核算应用、托管数据库与 AI 网关的按量月支出明细',
		},
		{
			label: 'Docker 镜像可视化部署',
			href: '/blog/launchpad-visual-docker-deploy-https-payg',
			note: '不用写 YAML 也能上线，公网 HTTPS、端口与按量计费逐项算清楚',
		},
	],
	relatedSlugs: ['vercel', 'railway', 'zeabur', 'cloudbase'],
};
