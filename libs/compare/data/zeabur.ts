import { formatCny } from '../../pricing/payg-prices.ts';
import { ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL } from '../../seo/ad-use-cases.ts';
import { SITE_URL } from '../../seo/site.ts';
import {
	COMPARE_LAST_MODIFIED_ISO,
	COMPARE_VERIFIED_DATE,
	COMPARE_VERIFIED_DATE_ZH,
	COMPARE_WELCOME_CREDIT_CNY,
} from '../constants.ts';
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

const overseasSgp = calculateCompareSealosMonthlyCost({
	regionId: 'sgp',
	cpuCores: 0.5,
	memoryGiB: 1,
	storageGiB: 5,
	ports: 1,
});

export const COMPARE_ZEABUR_ENTRY: ComparePageEntry = {
	slug: 'zeabur',
	kind: 'vs',
	group: 'sealos-vs',
	brands: ['sealos', 'zeabur'],
	columnLabels: {
		left: 'Sealos',
		right: 'Zeabur（含 OSS）',
	},
	highlightColumn: 'left',
	seo: {
		title: 'Sealos vs Zeabur 全面对比（2026）：停服迁出、托管能力与月账单对照 | Sealos',
		description: `Zeabur 云服务将于 2026 年 12 月 31 日永久停服。本文从全托管体验、Zeabur OSS 自运维边界、国内与新加坡节点、托管数据库及按量月账单（北京区轻量含端口 ${liteBja.formattedMonthly}）逐项对比 Sealos 与 Zeabur。`,
		keywords: ['Sealos vs Zeabur', 'Zeabur 替代', 'Zeabur 停服迁移', 'Zeabur OSS 对比', '全栈云部署平台'],
	},
	card: {
		title: 'Sealos vs Zeabur',
		summary:
			'Zeabur 云服务将于 2026 年 12 月 31 日正式停服。对照全托管按量云与自运维 Zeabur OSS，看清迁移路径与长期账单。',
		verdict: {
			label: 'Sealos 6 : 2',
			tone: 'positive',
		},
	},
	hero: {
		eyebrow: '平台对比 · 1v1',
		h1: 'Sealos vs Zeabur：停服迁出与长期托管怎么选',
		lead: 'Zeabur 官方已公告 2026 年 12 月 31 日停止全部云端集群运行，并开源了 Apache-2.0 协议的 Zeabur OSS 供自建。本文对照全托管省心度、数据库灾备、国内访问与真实月账单，帮你判断该迁入 Sealos 还是自管服务器。',
	},
	verifiedDate: COMPARE_VERIFIED_DATE,
	verifiedDateZh: COMPARE_VERIFIED_DATE_ZH,
	lastModified: COMPARE_LAST_MODIFIED_ISO,
	disclaimer:
		'本页为独立第三方云平台选型对比，与 Zeabur Inc. 无隶属关系；Zeabur 停服时间表、退款说明、现行自有服务器订阅页与 Zeabur OSS 信息均引自 2026-12-10 官方公告与文档。',
	conclusions: {
		heading: '先说结论',
		subtitle: '如果你正在决定 Zeabur 停服前的下一站，直接对照下面两类团队边界即可做出判断。',
		left: {
			brandId: 'sealos',
			title: '更适合选 Sealos',
			badge: '推荐',
			recommended: true,
			summary: '希望保留全托管省心体验，不想自己维护服务器补丁、SSL 证书与数据库备份的个人及团队。',
			points: [
				'需要在 2026 年 12 月 31 日停服前平滑迁出现有服务，且不想从全托管退回手工维护 VPS',
				'需要国内低延迟直连（北京、广东、杭州可用区）或免备案新加坡可用区，并偏好微信、支付宝与国内开票',
				'项目包含 PostgreSQL、MySQL、Redis 与持久卷，希望与业务容器在同工作空间内网互通并开启定时自动备份',
				'偏好无固定月租的按量计费，并希望通过 Sealos Desktop Agent 自动盘点旧项目、重打镜像与内网迁库',
			],
		},
		right: {
			brandId: 'zeabur',
			title: '更适合选 Zeabur OSS',
			summary: '手头已有包年闲置海外服务器，且具备独立 Linux 运维能力、愿意接管全部底层维护的开发者。',
			points: [
				'团队已有稳定的自有 VPS 采购与运维流程，希望沿用熟悉的 Zeabur 面板交互与原有模板习惯',
				'愿意自行负责宿主机安全补丁、数据库异地备份、磁盘扩容、监控告警与故障恢复',
				'项目对高可用 SLA 要求不高，更看重把控制面与业务一起装进单台自有主机、按整机固定费用控制支出',
			],
		},
	},
	matrix: {
		heading: '核心能力速览对比',
		subtitle: '8 个关键选型维度逐项对照，清晰标注各自占优之处（不回避 Zeabur OSS 在轻自建场景的优势）。',
		rows: [
			{
				dimension: '云端持续运营状态',
				leftValue: '全托管公有云持续稳定运营，同时支持企业私有化部署',
				rightValue: '云端共享集群 2026-12-01 已暂停、全部集群 2026-12-31 永久停服；后续仅保留自托管 Zeabur OSS',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: 'Git 零配置自动识别',
				leftValue:
					'支持 Git 仓库、Docker 镜像、应用商店模板与 Desktop Agent 构建，复杂多语言项目偶尔需确认端口或 Dockerfile',
				rightValue: '原生多语言源码自动探测（ZBP）开箱体验轻量，历史 Git Push 零配置口碑突出',
				winner: 'right',
				winnerLabel: '更优',
			},
			{
				dimension: '国内直连与免备案节点',
				leftValue:
					'提供北京（火山引擎）、广东（腾讯云）、杭州（阿里云）国内节点，以及新加坡（谷歌云）免备案节点',
				rightValue: '托管云即将下线；改用 Zeabur OSS 需自行在多云购买服务器并配置网络、防火墙与证书',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '托管数据库与自动备份',
				leftValue: '一键拉起托管 PostgreSQL / MySQL / Redis / MongoDB，同工作空间内网免流量费，内置定时备份',
				rightValue: '云端托管即将停止；Zeabur OSS 模式下数据库备份、故障恢复与存储扩容需全部自管',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '计费结构与付款方式',
				leftValue: `无固定月租订阅费，按实际资源用量计费，支持微信、支付宝与对公人民币开票，首次下载登录 Sealos Desktop 并实名赠 ¥${COMPARE_WELCOME_CREDIT_CNY}`,
				rightValue:
					'官网定价页已改版为「管理自有服务器」订阅（Free $0 / Dev $5 / Pro $19 / Team $79，仅管理自有主机、不含云算力）；Zeabur OSS 软件免费但需自购整机 VPS',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '单台 VPS 轻自托管门槛',
				leftValue: '私有化版本面向完整 Kubernetes 生产集群，在单台极低配 VPS 上运行控制面开销偏高',
				rightValue: 'Zeabur OSS 采用 Apache-2.0 协议，单台轻量 VPS 即可快速拉起面板，软件零许可费',
				winner: 'right',
				winnerLabel: '更优',
			},
			{
				dimension: '停服迁出与内网脱钩',
				leftValue: 'Sealos Desktop Agent 可按迁移清单只读盘点、重打私有镜像、经加密隧道迁库并先验临时 HTTPS',
				rightValue: '停服后 .zeabur.internal 域名与私有镜像仓库不可继续依赖，需手工核对环境变量与数据卷',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '配套云原生能力',
				leftValue: '同工作空间原生整合对象存储、DevBox 云开发、AI Gateway 与应用商店开源模板',
				rightValue: 'Zeabur OSS 聚焦应用与模板编排，对象存储与多模型 AI 网关需自行对接第三方',
				winner: 'left',
				winnerLabel: '更优',
			},
		],
	},
	billing: {
		heading: '典型场景月账单对照',
		subtitle: `以下 Sealos 账单严格按 720 小时/月公开单价推导（核价日期 ${COMPARE_VERIFIED_DATE_ZH}）；HTTPS/TLS 证书本身不额外收费，计费项为对外开启的公网访问端口。`,
		regionNote: `Sealos 含 1 个公网访问端口（北京/广东 ¥5.04/月、杭州/新加坡 ¥10.01/月；HTTPS 证书本身免费），不含外网出网流量（${formatCny(liteBja.networkPerGiB)}/GiB），同工作空间内网互访不占公网端口且免流量费。`,
		footnote:
			'注：Zeabur 官方定价页已改版为「管理自有服务器」订阅（Free $0 管 1 台、Dev $5/月管 3 台、Pro $19/月管 10 台），托管云端算力将于 2026-12-31 全面停服且官网不再公开停服前云算力旧价；右列给出自购主流云厂商 VPS 搭配 Zeabur OSS 或控制面的常见月支出区间供参考；Sealos 托管数据库按实际所选实例规格同价计费、无额外软件授权费，暂停实例后算力即停止计费。',
		sealosRegionIds: ['bja', 'sgp'],
		rows: [
			{
				scenario: '轻量常驻单服务',
				spec: '0.2 核 · 512Mi 内存 · 1Gi 卷 · 1 公网端口',
				leftCost: `北京 ${liteBja.formattedMonthly}`,
				leftDetail: `${liteBja.formattedBreakdown}，无月租`,
				rightCost: '约 ¥30–50/月（OSS + 自购 VPS）',
				rightDetail:
					'托管云 12/31 停服；自建 OSS 软件免费但需租用 1C2G 裸机并自运维（控制面管 1 台自有主机 Free $0）',
				winner: 'left',
				winnerLabel: '更省心',
			},
			{
				scenario: '全栈应用 + 托管数据库',
				spec: '应用 + 内网库合计 1 核 · 2Gi 内存 · 10Gi 卷 · 1 公网端口',
				leftCost: `北京 ${fullstackBja.formattedMonthly}`,
				leftDetail: `${fullstackBja.formattedBreakdown}（按应用与内网库合计资源估算，库走内网不占公网端口且免流量费）`,
				rightCost: '约 ¥60–100/月（OSS + 自购 VPS）',
				rightDetail:
					'托管云 12/31 停服；自建需 2C4G 主机并自配数据库备份（官方控制面管多台自有主机 Dev $5/月起）',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				scenario: '海外免备案全栈服务',
				spec: '0.5 核 · 1Gi 内存 · 5Gi 卷 · 1 公网端口',
				leftCost: `新加坡 ${overseasSgp.formattedMonthly}`,
				leftDetail: `${overseasSgp.formattedBreakdown}，免备案全托管`,
				rightCost: '约 $5–$10/月（OSS + 海外 VPS）',
				rightDetail: '纯裸机账单可压至约 ¥36–72/月，但需自行维护系统安全、TLS 证书与数据库备份',
				winner: 'right',
				winnerLabel: '裸机更低',
			},
		],
	},
	deepDives: {
		heading: '关键维度深入拆解',
		subtitle: '把停服时间线、运维隐性成本与数据库迁移风险摊开讲清楚。',
		items: [
			{
				id: 'shutdown-window',
				dimension: '01 · 迁移时间窗',
				headline: '2026-12-31 为最终停服日，不同服务可能更早停机，核心是先并行验收再切流',
				summary:
					'Zeabur 官方提醒「12 月 31 日是全部停止的最终日期，并不代表每项服务都能运行到当天」；12 月 1 日起独立服务器已停续费、共享集群已暂停。',
				leftTitle: 'Sealos 迁移路径',
				leftBody:
					'无需把线上流量直接暴露在风险中：先用 Sealos Desktop Agent 按官方指南只读盘点服务与环境变量，在 Sealos 重建镜像并导入数据库，利用自动签发的临时 HTTPS 域名完整跑通测试后再改 CNAME，原环境在到期前始终可作为回滚保障。',
				rightTitle: 'Zeabur 当前状态与数据删除说明',
				rightBody:
					'共享集群自 12 月 1 日起已暂停（可临时恢复用于备份数据），独立服务器按各自到期日停机。关于数据删除，两份官方公告并存两种表述：停服公告写明数据删除与最晚导出期限「目前尚未最终确定，另行公告」，而发布更晚的退款与安全事件说明则明确写明「2026 年 12 月 31 日｜所有服务停止，服务数据一并删除」（专用服务器于到期日关机并删除数据）。停服后 *.zeabur.app、私有镜像与 .zeabur.internal 均将失效，务必按更早的到期日或 12 月 31 日时间节点完成迁出。',
			},
			{
				id: 'managed-vs-oss',
				dimension: '02 · 全托管 vs OSS 自建',
				headline: 'Zeabur OSS 免去了平台费，但把底层运维重新交回给你',
				summary: '选全托管还是开源面板自建，本质上是在「按量托管费」与「团队运维时间」之间做权衡。',
				leftTitle: 'Sealos 全托管',
				leftBody:
					'底层节点维护、HTTPS 证书续签、容器健康自愈、数据库主从与定时快照均由平台承担。小流量业务按实际资源消耗付费，不需要为了单个小应用提前租一整台闲置服务器。',
				rightTitle: 'Zeabur OSS 自托管',
				rightBody:
					'Apache-2.0 协议允许把 Zeabur 面板装在任意自有 VPS 上，交互习惯零切换成本；但宿主机的内核补丁、磁盘写满告警、数据库定期异地备份与突发故障恢复都需要自己盯盘。',
			},
			{
				id: 'network-and-billing',
				dimension: '03 · 区域与结算',
				headline: '同时覆盖国内低延迟节点与海外免备案，不再折腾外币卡',
				summary: '对国内开发者而言，支付渠道、发票合规与跨境链路延迟往往决定长期使用体验。',
				leftTitle: 'Sealos 区域与支付',
				leftBody:
					'已完成备案的国内业务可选北京、广东、杭州三大云厂商可用区获得稳定低延迟；无备案项目可直接选用新加坡（谷歌云）可用区并绑定自定义域名自动签发 HTTPS。全程支持微信、支付宝及企业对公付款与国内开票。',
				rightTitle: 'Zeabur 与海外 VPS',
				rightBody:
					'Zeabur 历史订阅支持信用卡与支付宝，但云端停服后若转向海外 VPS 自建 Zeabur OSS，往往需要重新处理海外主机商实名、外币信用卡扣款以及国内直连线路抖动问题。',
			},
			{
				id: 'database-persistence',
				dimension: '04 · 数据库与持久卷',
				headline: '数据库迁移最容易踩坑的不是导出，而是凭证覆盖与公网暴露',
				summary: '多数 Zeabur 项目同时包含 Web 服务、关系型数据库与持久化上传目录。',
				leftTitle: 'Sealos 托管数据库',
				leftBody:
					'PostgreSQL、MySQL、Redis、MongoDB 均作为独立托管实例运行在同工作空间内网中，默认不暴露公网数据库端口；Sealos Desktop 通过本地加密隧道按逻辑分库导入数据并逐表校验行数，迁完即可开启自动备份。',
				rightTitle: 'Zeabur OSS 单机部署',
				rightBody:
					'在单台 VPS 上同时跑应用和数据库虽然省去了跨机网络配置，但应用内存峰值与数据库缓存共享同一宿主机资源，一旦磁盘写满或宿主机宕机，应用与数据会同时受影响。',
			},
		],
	},
	contextualLink: {
		label: '已经决定从 Zeabur 迁出？',
		description: '查看完整迁移操作清单：打开 Sealos Desktop 粘贴一句 Prompt，按拓扑自动盘点、重打镜像并无损迁库。',
		ctaLabel: '查看一句 Prompt 迁移实操',
		href: '/use-cases/migrate-from-zeabur',
	},
	faqs: [
		{
			question: 'Zeabur 2026 年 12 月 31 日停服后，原有服务还能继续运行吗？数据何时删除？',
			answer: '不能继续运行。2026 年 12 月 1 日起独立服务器停止续费并按各自到期日关机、共享集群暂停服务，12 月 31 日全部云端集群停止运行。关于数据删除，官方两篇公告并存两种表述：停服公告写明数据删除与最晚导出期限「目前尚未最终确定，另行公告」，而发布更晚的退款与安全事件说明则明确写明「2026 年 12 月 31 日所有服务停止、服务数据一并删除」（专用服务器于各自到期日关机并删除数据）。请务必按更早的时间节点尽早迁出并核对数据。',
		},
		{
			question: '我该迁到 Sealos 全托管，还是直接用 Zeabur OSS 装在自己的 VPS 上？',
			answer: '如果你有闲置海外 VPS 且熟悉 Linux 安全更新、数据库异地备份和故障排查，Zeabur OSS 可以把裸机硬件成本压得很低；如果你希望继续享受全托管免运维、国内直连节点、内网托管数据库定时备份以及按量计费，迁入 Sealos 会更省心。',
		},
		{
			question: '没有国内 ICP 备案，从 Zeabur 迁到 Sealos 可以绑定自定义域名吗？',
			answer: '可以。选择 Sealos 新加坡可用区即可免备案绑定自定义域名，并自动签发与续期 HTTPS 证书；已完成国内备案的业务则可选北京、广东或杭州可用区，获得更低的国内直连延迟。',
		},
		{
			question: 'Sealos 的月账单为什么和某些纯算力估算不太一样？',
			answer: '本页对比表严格对齐 Sealos 官方计价标准（2026 年 12 月 10 日核价）：HTTPS/TLS 证书本身不额外收费，计费项是对外开启的公网访问端口（北京/广东 ¥0.007/端口·小时 ≈ ¥5.04/月，杭州/新加坡 ¥0.0139/端口·小时 ≈ ¥10.01/月）。同工作空间内网托管数据库不暴露公网端口，既无端口费也不产生外网流量费；暂停实例后算力立即停计。',
		},
		{
			question: '迁移过程中，Zeabur 的私有镜像和 .zeabur.internal 地址怎么处理？',
			answer: '不要直接照搬旧镜像地址或 .zeabur.internal 环境变量，停服后两者均会失效。使用 Sealos Desktop Agent 会直接从源码重打 linux/amd64 镜像推送至你的 Sealos 私有仓库，并把内网服务地址替换为同工作空间内部域名。',
		},
	],
	sources: [
		{
			label: 'Zeabur is shutting down: what happens next（官方停服公告）',
			publisher: 'Zeabur 官方博客',
			url: ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL,
			note: '确认 2026-12-01 停续费/暂停共享集群、2026-12-31 全面停服时间表及「另行公告」数据删除说明',
		},
		{
			label: 'Migration, Refunds, and Security Claims（退款与安全事件说明）',
			publisher: 'Zeabur 官方博客',
			url: 'https://zeabur.com/zh-CN/blogs/migration-refunds-and-security-claims',
			note: '确认 2026-12-31 所有服务停止且服务数据一并删除、独服到期删数据及余额退款上限规则',
		},
		{
			label: 'Zeabur OSS: keep using Zeabur on your own server',
			publisher: 'Zeabur 官方博客',
			url: 'https://zeabur.com/blogs/migrate-to-zeabur-oss',
			note: '确认 Zeabur OSS 采用 Apache-2.0 开源协议及用户自管服务器、备份与更新边界',
		},
		{
			label: 'Zeabur Pricing（现行自有服务器管理订阅页）',
			publisher: 'Zeabur 官网',
			url: 'https://zeabur.com/pricing',
			note: '核对已改版的「Manageable own servers」Free / Dev ($5) / Pro ($19) / Team ($79) 订阅档位',
		},
		{
			label: 'Sealos 公有云可用区计价标准',
			publisher: 'Sealos 官方文档',
			url: `${SITE_URL}/docs/billing`,
			note: '核对北京、广东、杭州、新加坡 4 个可用区 CPU、内存、存储卷、公网端口与外网流量单价',
		},
		{
			label: 'Sealos 按量付费实时估算器',
			publisher: 'Sealos 官网',
			url: `${SITE_URL}/pricing/payg`,
			note: '按规格与可用区交互式核对 720 小时/月账单及首次下载登录 Sealos Desktop 并实名赠 ¥10 体验金',
		},
	],
	relatedReads: [
		{
			label: 'Zeabur 停服时间线与备案期限',
			href: '/blog/zeabur-shutdown-icp-filing-deadline-timeline',
			note: '备案审核最多 20 个工作日，先用免备案节点保住线上服务',
		},
		{
			label: 'PostgreSQL 数据迁移实操',
			href: '/blog/migrate-postgresql-from-zeabur-to-sealos',
			note: 'Zeabur 停服前将 PostgreSQL 无损迁入托管数据库的完整流程',
		},
		{
			label: '托管平台 vs 自建 Zeabur OSS',
			href: '/blog/zeabur-shutdown-managed-platform-vs-zeabur-oss',
			note: '停服后去哪：全托管容器平台与自建开源版选型对照',
		},
	],
	relatedSlugs: ['vercel', 'vercel-vs-railway'],
};
