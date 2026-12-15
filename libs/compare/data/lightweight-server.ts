import { formatCny, MONTHLY_HOURS } from '../../pricing/payg-prices.ts';
import { SITE_URL } from '../../seo/site.ts';
import { calculateCompareSealosMonthlyCost } from '../pricing.ts';
import type { ComparePageEntry } from '../types.ts';

const liteBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 0.5,
	memoryGiB: 1,
	storageGiB: 20,
	ports: 1,
});

const fullstackBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 1,
	memoryGiB: 2,
	storageGiB: 40,
	ports: 1,
});

const teamBja = calculateCompareSealosMonthlyCost({
	regionId: 'bja',
	cpuCores: 2,
	memoryGiB: 4,
	storageGiB: 40,
	ports: 1,
});

export const COMPARE_LIGHTWEIGHT_SERVER_ENTRY: ComparePageEntry = {
	slug: 'lightweight-server',
	kind: 'vs',
	group: 'china-cloud-and-cloudbase',
	brands: ['sealos', 'lightweight-server'],
	columnLabels: { left: 'Sealos 按量托管', right: '阿里云 / 腾讯云 / 华为云轻量服务器' },
	highlightColumn: 'left',
	seo: {
		title: '轻量服务器 vs 按量付费：个人项目怎么选（2026） | Sealos',
		description: `阿里云、腾讯云、华为云轻量应用服务器适合整机自管，包年包月不等于停机停费。对照按小时按量、暂停停算力、公网端口费与运维边界，北京 0.5C/1Gi/20Gi/1 端口约 ${liteBja.formattedMonthly}。`,
		keywords: [
			'轻量服务器替代',
			'轻量服务器 vs 按量付费',
			'个人项目买什么服务器',
			'轻量应用服务器对比',
			'包年包月 vs 按量计费',
		],
	},
	card: {
		title: '轻量服务器 vs 按量付费',
		summary:
			'轻量服务器买的是整机控制权与可预期包月价格；按量托管买的是应用生命周期与弹性成本。先判断是否需要 root、固定 IP 与长期在线。',
		verdict: { label: '看在线时长与运维方式', tone: 'neutral' },
		priceHook: {
			label: '北京按量月估参考',
			value: liteBja.formattedMonthly,
			detail: '0.5C / 1Gi / 20Gi，含 1 个公网访问端口；不是整机独享。',
			href: '/pricing/payg',
		},
	},
	hero: {
		eyebrow: '类目裁决 · 国内云服务器',
		h1: '轻量应用服务器 vs 按量付费：个人项目到底怎么选',
		lead: '阿里云、腾讯云、华为云都把轻量服务器做成「计算 + 存储 + 流量 + 应用镜像」的包年包月套餐，优势是整机控制权、固定公网 IP 和可预期价格。但它不是云服务器按量实例：停机通常不会停止套餐计费。本文不拆厂商薄页，直接按在线时长、运维能力和业务类型做类目裁决。',
	},
	verifiedDate: '2026-12-15',
	verifiedDateZh: '2026 年 12 月 15 日',
	lastModified: '2026-12-15T03:45:00Z',
	disclaimer:
		'本页为独立类目选型，与阿里云、腾讯云、华为云均无隶属关系。厂商产品与计费规则于 2026-12-15 核对官方页面；促销价、地域库存与最终价格以购买页和合同为准，本页不将活动价视为长期续费价。',
	conclusions: {
		heading: '先说结论',
		subtitle: '没有绝对更便宜的平台，只有更适合当前在线时长与运维方式的计费结构。',
		left: {
			brandId: 'sealos',
			title: '更适合选按量托管',
			summary: '业务是 Web、API、小程序后端或 CI 间歇任务，不想管理整机与部署脚本。',
			points: [
				'访问量波动大或只在工作时间运行，希望暂停实例后停止算力计费',
				'需要镜像部署、临时 HTTPS、托管数据库与日志集中在同一工作空间',
				'不想为测试环境长期保留一台闲置整机，也不希望按成员人数付席位费',
				'能接受容器资源配额和平台运行时边界，不需要 root 或任意系统组件',
			],
		},
		right: {
			brandId: 'lightweight-server',
			title: '更适合选轻量服务器',
			summary: '需要完整 Linux/Windows 整机、固定公网 IP、自定义防火墙与长期稳定负载。',
			points: [
				'项目需要 root 权限、SSH、特定系统包、私有 VPN、游戏服或非容器化守护进程',
				'业务 7×24 稳定运行，整机服务器规格与包年价格容易预测，不希望按分钟账单波动',
				'需要固定公网 IP、独享带宽策略或套餐内流量包，且熟悉系统加固与备份',
				'愿意自己负责证书续期、安全补丁、磁盘监控、数据库备份与故障恢复',
			],
		},
	},
	matrix: {
		heading: '8 个维度做类目裁决',
		subtitle: '轻量服务器不是「不能停」，而是套餐不会因为关机就停止收费；按量托管也不是整机替代品。',
		rows: [
			{
				dimension: '计费结构',
				leftValue: 'CPU、内存、存储与公网端口按实际小时用量计费，实例暂停后算力停止计费',
				rightValue: '计算、存储、带宽与流量包以包年包月套餐售卖；阿里云明确套餐与数据盘仅支持包年包月',
				winner: 'tie',
				winnerLabel: '按负载选择',
			},
			{
				dimension: '低利用率与停机成本',
				leftValue: `0.5C/1Gi/20Gi/1 公网端口北京 720 小时约 ${liteBja.formattedMonthly}，短时运行可按实际时长下降`,
				rightValue: '关机、释放前仍需考虑已付套餐周期；停机通常不等于停费，释放或到期才停止对应资源',
				winner: 'left',
				winnerLabel: '间歇任务更灵活',
			},
			{
				dimension: '整机控制权与 root',
				leftValue: '托管容器运行时，不提供整机 root；可控制镜像、端口、卷、环境变量与进程',
				rightValue: '完整 Linux/Windows 服务器，可 SSH、安装系统软件、修改内核参数与网络配置',
				winner: 'right',
				winnerLabel: '轻量服务器更自由',
			},
			{
				dimension: '固定公网 IP 与独立带宽',
				leftValue: '通过自定义域名与 HTTPS 入口访问，按公网端口计费，不默认提供独享 IPv4 与整机带宽',
				rightValue: '套餐通常包含固定公网 IPv4 与带宽/流量额度，适合需要固定 IP 访问控制或非 HTTP 协议的项目',
				winner: 'right',
				winnerLabel: '轻量服务器更直接',
			},
			{
				dimension: '应用部署与运维工作量',
				leftValue: 'Git/镜像/模板部署，自动 HTTPS、健康检查、日志与托管数据库集中在工作空间',
				rightValue: '提供应用镜像与控制台，但系统补丁、进程守护、备份、证书与故障恢复仍由你负责',
				winner: 'left',
				winnerLabel: '托管更省心',
			},
			{
				dimension: '稳定 7×24 负载价格',
				leftValue: `1C/2Gi/40Gi/1 公网端口北京约 ${fullstackBja.formattedMonthly}，数据库与额外服务按实际资源叠加`,
				rightValue: '长期稳定负载可享受包年折扣与套餐流量，价格可预期；促销首年价不等于续费价',
				winner: 'right',
				winnerLabel: '长期整机可能更划算',
			},
			{
				dimension: '数据库与持久数据',
				leftValue: 'PostgreSQL、MySQL、Redis 等同工作空间内网托管，支持备份策略；不占公网端口且免流量费',
				rightValue: '可在整机自建数据库，也可另购云数据库；备份、主从、升级与恢复需要自行设计',
				winner: 'left',
				winnerLabel: '托管边界更清晰',
			},
			{
				dimension: '成长与迁移路径',
				leftValue: '可在同一工作空间增加应用、数据库、对象存储与 AI 网关，无需迁移整机',
				rightValue:
					'阿里云支持轻量服务器迁移到 ECS；腾讯云、华为云也可按产品路径扩展，但系统与网络需要重新规划',
				winner: 'tie',
				winnerLabel: '取决于扩展方式',
			},
		],
	},
	billing: {
		heading: '把在线时长算进去，而不是只比首年促销',
		subtitle: '轻量服务器按套餐周期付费；Sealos 按 720 小时/月公开单价推导，均列出公网访问端口。',
		regionNote: `Sealos 账单含 1 个公网访问端口（北京/广东 ¥0.007/个·小时 ≈ ¥5.04/月，杭州/新加坡 ¥0.0139/个·小时 ≈ ¥10.01/月），该费用是公网端口费，不是 HTTPS 证书费；不含出网流量（${formatCny(liteBja.networkPerGiB)}/GiB）。`,
		footnote:
			'轻量服务器价格受地域、规格、镜像、带宽、流量包、账号资格与活动期影响，本页不把某个首年秒杀价当成长期月费。若购买页出现 2C2G 首年约 ¥38/年，应先确认新客资格、可否续同价、带宽与流量额度、系统盘大小及迁移成本。Sealos 金额为估算，最终以实际用量为准。',
		sealosRegionIds: ['bja'],
		rows: [
			{
				scenario: '开发测试 / 每天运行 4 小时',
				spec: '0.5C / 1Gi / 20Gi / 1 公网端口',
				leftCost: `北京约 ${formatCny((liteBja.computeAndStorageMonthly / MONTHLY_HOURS) * 4 * 30 + liteBja.portMonthly)}/月`,
				leftDetail: '按每天 4 小时、每月 30 天估算；端口按持续 720 小时计费，实际可减少公网暴露时间',
				rightCost: '整月套餐费',
				rightDetail: '关机不自动退还已付套餐周期费用，低利用率时单位业务成本更高',
				winner: 'left',
				winnerLabel: '间歇任务更省',
			},
			{
				scenario: '个人长期 Web / API',
				spec: '0.5C / 1Gi / 20Gi / 1 公网端口',
				leftCost: `北京 ${liteBja.formattedMonthly}`,
				leftDetail: `${liteBja.formattedBreakdown}，无固定月租`,
				rightCost: '以购买页包月/包年价为准',
				rightDetail: '固定 IP、带宽与流量包打包；首年活动价与续费价必须分开比较',
				winner: 'tie',
				winnerLabel: '看实际规格',
			},
			{
				scenario: '稳定全栈生产服务',
				spec: '应用 + 内网库合计 1C / 2Gi / 40Gi / 1 公网端口',
				leftCost: `北京 ${fullstackBja.formattedMonthly}`,
				leftDetail: '应用与托管数据库合计资源估算，内网库不占公网端口且免流量费',
				rightCost: '整机套餐 + 可能另购数据库/备份',
				rightDetail: '稳定负载下包年价格可预期，但数据库与备份是否包含需逐项核对',
				winner: 'tie',
				winnerLabel: '看总拥有成本',
			},
			{
				scenario: '3 人团队多服务',
				spec: '2C / 4Gi / 40Gi / 1 公网端口',
				leftCost: `北京 ${teamBja.formattedMonthly}`,
				leftDetail: `${teamBja.formattedBreakdown}，不按成员收取席位费`,
				rightCost: '更高规格整机套餐或按服务拆机',
				rightDetail: '需要自行做进程隔离、备份与容量规划，多服务故障会相互影响',
				winner: 'tie',
				winnerLabel: '看运维能力',
			},
		],
	},
	deepDives: {
		heading: '关键维度深入拆解',
		subtitle: '从真实成本、控制权边界和迁移路径判断，而不是把两类产品硬说成同一件商品。',
		items: [
			{
				id: 'billing-cycle',
				dimension: '01 · 套餐周期与在线时长',
				headline: '包年包月的优势是价格确定，代价是停机也未必停费',
				summary: '如果服务每天只跑几小时，整月闲置就是主要成本；如果全年稳定运行，整机折扣可能更划算。',
				leftTitle: '按量托管的成本曲线',
				leftBody:
					'Sealos 以 CPU、内存、存储与公网端口的小时用量累计，适合开发测试、活动页面和间歇任务。暂停实例后算力停止计费，但持久存储等费用仍需按产品规则核对。',
				rightTitle: '轻量服务器的套餐逻辑',
				rightBody:
					'阿里云官方明确套餐配置与数据盘采用包年包月，套餐外流量才按量付费。关机不会把已付套餐周期变成按小时退款，因此低利用率项目要按整期成本计算。',
			},
			{
				id: 'root-and-network',
				dimension: '02 · root、固定 IP 与网络协议',
				headline: '需要整机控制权时，托管容器不是等价替代',
				summary: '游戏服、私有 VPN、特殊驱动、固定 IP 访问控制与任意端口协议，往往仍需要真实服务器。',
				leftTitle: '容器托管的边界',
				leftBody:
					'Sealos 管理镜像运行环境与公网 HTTP/HTTPS 入口，不提供宿主机 root。对标准 Web、API 与后台服务更省心，但不能安装任意内核模块或把平台当通用 VPS。',
				rightTitle: '轻量服务器的真实优势',
				rightBody:
					'完整操作系统、SSH、固定公网 IP 与自定义防火墙让轻量服务器适合更多非标准协议和系统级需求；代价是安全加固、证书、备份与故障恢复都要自己承担。',
			},
			{
				id: 'promotion-boundary',
				dimension: '03 · 首年促销与续费',
				headline: '秒杀价决定第一年账单，续费价与迁移成本决定长期成本',
				summary: '新客、地域、镜像与带宽组合经常变化，不能把一个活动价直接当成通用月费。',
				leftTitle: '按量估算更透明但依赖负载',
				leftBody:
					'Sealos 的公开单价可以按 CPU、内存、存储、端口与流量逐项复算，适合验证不同在线时长；但如果 7×24 高负载运行，也应实际对比整机折扣。',
				rightTitle: '促销购买的检查清单',
				rightBody:
					'看到 2C2G 首年约 ¥38/年时，先确认新客资格、是否限购、续费价格、系统盘、带宽、月流量、退款规则与升级路径；不要忽略迁入备案、备份与运维时间。',
			},
			{
				id: 'managed-database',
				dimension: '04 · 数据库与故障域',
				headline: '单机自建数据库不是免费，只是把费用变成运维责任',
				summary: '应用与数据库挤在一台轻量服务器上，省钱的同时也共享了故障域与资源争抢。',
				leftTitle: 'Sealos 同空间托管数据库',
				leftBody:
					'数据库作为独立托管实例运行，应用通过内网连接，不占公网端口且免流量费；可结合定时备份、监控与独立规格减少应用内存峰值对数据库的影响。',
				rightTitle: '轻量服务器自建或另购 RDS',
				rightBody:
					'单机自建省去独立数据库订阅，但要自行配置备份、补丁、监控与恢复演练；另购云数据库更稳妥，却会增加账单与跨服务网络配置复杂度。',
			},
		],
	},
	contextualLink: {
		label: '已经确定业务不需要整机 root？',
		description: '用按量估算器输入实际 CPU、内存、存储、端口与在线时长，比较不同可用区的月账单。',
		ctaLabel: '打开按量算价器',
		href: '/pricing/payg',
	},
	migration: {
		heading: '怎么从轻量服务器平滑迁入托管',
		subtitle: '先容器化一个代表服务并保留原整机回滚，不把系统级配置与业务数据混在一次切换里。',
		steps: [
			{
				title: '盘点整机上的服务与系统依赖',
				detail: '记录进程、监听端口、环境变量、Cron、系统包、文件目录、数据库与外部 IP 访问控制；确认没有必须依赖 root 或固定 IP 的组件。',
			},
			{
				title: '为每个服务生成可复现镜像',
				detail: '把运行时、依赖与启动命令写入 Dockerfile；静态文件与上传目录迁移到对象存储或持久卷，不把密钥打进镜像。',
			},
			{
				title: '迁移数据库与备份',
				detail: '对自建数据库做结构与数据导出，导入同工作空间托管实例，校验行数、序列、字符集、权限与恢复流程。',
			},
			{
				title: '临时域名并行验收',
				detail: '验证 HTTPS、登录、上传、支付回调、定时任务与日志告警；同时记录 P95 延迟、错误率和按量账单。',
			},
			{
				title: '切流并保留整机回滚窗口',
				detail: '先降低 DNS TTL，再切换主域名；原服务器保留到回滚窗口结束，确认数据回写方案后再释放套餐。',
			},
		],
		resourceLinks: [
			{
				label: '包月与按量成本完整对比',
				href: '/blog/payg-cloud-vs-monthly-ecs-cost-comparison',
				note: '按可用区与在线时长复算成本。',
			},
			{
				label: 'Docker 镜像可视化部署',
				href: '/blog/launchpad-visual-docker-deploy-https-payg',
				note: '镜像、端口、HTTPS 与按量验收。',
			},
		],
	},
	templateSlugs: ['full-stack-fastapi', 'affine', 'new-api'],
	faqs: [
		{
			question: '轻量服务器关机后还会收费吗？',
			answer: '关机通常不会停止包年包月套餐计费。阿里云官方说明套餐配置与数据盘采用包年包月，只有套餐外超额流量按量付费；是否释放、到期或退款要以对应厂商规则为准。需要按实际运行时间省钱的间歇任务更适合按量资源。',
		},
		{
			question: '2C2G 首年约 ¥38/年的轻量服务器值得买吗？',
			answer: '先确认这是否为你账号可用的新客活动价，以及系统盘、带宽、流量包、续费价和升级限制。促销价适合第一年低成本验证，但如果项目需要迁移、备份和长期运维，应把总拥有成本算进去，不能直接和按量月费做不等价比较。',
		},
		{
			question: 'Sealos 能替代需要 root 或固定 IP 的轻量服务器吗？',
			answer: '不能完全替代。Sealos 是托管容器平台，不提供宿主机 root、任意内核模块或默认独享 IPv4。标准 Web、API 与后台服务适合迁移；游戏服、私有 VPN、特殊系统依赖与固定 IP 访问控制通常继续需要整机服务器。',
		},
		{
			question: '长期 7×24 运行一定是按量更便宜吗？',
			answer: '不一定。稳定高负载时，轻量服务器的包年折扣、固定 IP 与套餐流量可能更便宜，而且账单可预期。建议用相同 CPU、内存、存储、公网入口和备份要求比较一年总成本，而不是只看首年促销或单月算力价格。',
		},
		{
			question: 'Sealos 的公网端口费怎么算？',
			answer: '北京/广东 ¥0.007/个·小时约 ¥5.04/月，杭州/新加坡 ¥0.0139/个·小时约 ¥10.01/月。这是对外公网访问端口费，不是 HTTPS 证书费；同工作空间内网服务不占公网端口且免流量费。',
		},
	],
	sources: [
		{
			label: '阿里云轻量应用服务器产品页',
			publisher: '阿里云官方',
			url: 'https://www.aliyun.com/product/swas',
			note: '核对包年包月、应用镜像、固定公网 IP、流量包与不支持按量购买的产品边界。',
		},
		{
			label: '什么是轻量应用服务器',
			publisher: '阿里云官方文档',
			url: 'https://help.aliyun.com/zh/simple-application-server/product-overview/what-is-simple-application-server',
			note: '核对套餐配置、数据盘包年包月与套餐外流量按量的计费说明。',
		},
		{
			label: '腾讯云轻量应用服务器',
			publisher: '腾讯云官方',
			url: 'https://cloud.tencent.com/product/lighthouse',
			note: '用于核对套餐购买、地域、镜像与续费入口；具体价格以账号购买页为准。',
		},
		{
			label: '华为云 Flexus 云服务器',
			publisher: '华为云官方',
			url: 'https://www.huaweicloud.com/product/flexus.html',
			note: '用于核对 Flexus 轻量机型的官方产品边界；具体配置与价格以账号购买页为准。',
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
			label: '包月云服务器 vs 按量托管成本对比',
			href: '/blog/payg-cloud-vs-monthly-ecs-cost-comparison',
			note: '按在线时长与可用区拆解长期账单。',
		},
		{
			label: 'Docker 镜像可视化部署',
			href: '/blog/launchpad-visual-docker-deploy-https-payg',
			note: '从整机迁入容器的上线与 HTTPS 验收。',
		},
		{
			label: '应用 + 数据库月账单逐项算',
			href: '/blog/multi-module-stack-payg-cost-breakdown-region',
			note: '核算应用、内网库、存储与流量成本。',
		},
	],
	relatedSlugs: ['cloudbase', 'self-hosted-paas', 'railway', 'vercel'],
};
