import { formatCny } from '../../pricing/payg-prices.ts';
import { ZEABUR_SHUTDOWN_ANNOUNCEMENT_URL } from '../../seo/ad-use-cases.ts';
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

export const COMPARE_ZEABUR_ENTRY: ComparePageEntry = {
	slug: 'zeabur',
	kind: 'vs',
	group: 'overseas-paas',
	brands: ['sealos', 'zeabur'],
	columnLabels: {
		left: 'Sealos',
		right: 'Zeabur 云端 / OSS',
	},
	highlightColumn: 'left',
	seo: {
		title: 'Sealos vs Zeabur：停服前的 Agent 迁移与托管对比 | Sealos',
		description: `Zeabur 云服务将于 2026 年 12 月 31 日永久停服。本文从内置 Agent 自动部署与迁移、全托管运维、国内节点、托管数据库及按量月账单（北京区轻量含端口 ${liteBja.formattedMonthly}）逐项对比 Sealos 与 Zeabur OSS。`,
		keywords: ['Sealos vs Zeabur', 'Zeabur 停服迁移', 'Zeabur 迁移 Sealos', 'Sealos Agent', '全栈云部署平台'],
	},
	card: {
		title: 'Sealos vs Zeabur',
		summary:
			'Zeabur 云端 2026 年 12 月 31 日停服。Sealos 内置 Agent 可自动完成部署、迁库与后续运维，也可继续选择全托管；Zeabur OSS 仅适合自行接管服务器。',
		verdict: {
			label: 'Sealos 7 : 2',
			tone: 'positive',
		},
		priceHook: {
			label: '北京轻量常驻参考',
			value: liteBja.formattedMonthly,
			detail: '0.2C / 512Mi / 1Gi，含 1 个公网访问端口；低负载可暂停停止算力计费。',
			href: '/pricing/payg',
		},
	},
	hero: {
		eyebrow: '平台对比 · 停服迁移',
		h1: 'Sealos vs Zeabur：云端停服前，Agent 迁移与全托管怎么选',
		lead: 'Zeabur 官方已公告 2026 年 12 月 31 日停止全部云端集群运行，并开源 Zeabur OSS 供自建。Sealos 内置 Agent 可自动盘点旧项目、重建镜像、迁移数据库并继续协助运维；本文对照停服迁移、Agent 自动化、数据库灾备、国内访问与真实月账单，帮你判断该迁入 Sealos 还是自行接管服务器。',
	},
	verifiedDate: '2026-12-15',
	verifiedDateZh: '2026 年 12 月 15 日',
	lastModified: '2026-12-15T04:30:00Z',
	disclaimer:
		'本页为独立第三方云平台选型对比，与 Zeabur Inc. 无隶属关系；Zeabur 停服时间表、退款说明、现行自有服务器订阅页与 Zeabur OSS 信息均于 2026-12-15 核对官方公告与文档。',
	conclusions: {
		heading: '先说结论',
		subtitle: 'Zeabur 云端已进入停服倒计时。先看内置 Agent 与全托管能力，再判断是否值得为自建重新组建运维。',
		left: {
			brandId: 'sealos',
			title: '更适合选 Sealos',
			badge: '推荐',
			recommended: true,
			summary: '希望用内置 Agent 一句话完成部署、迁移和后续运维，并保留全托管省心体验的个人及团队。',
			points: [
				'希望用内置 Agent 完成代码识别、依赖创建、镜像构建、部署与迁库，而不是继续手工拼脚本',
				'需要在 2026 年 12 月 31 日停服前平滑迁出现有服务，且不想从全托管退回手工维护 VPS',
				'项目包含 PostgreSQL、MySQL、Redis 与持久卷，希望与业务容器在同工作空间内网互通并开启定时自动备份',
				'偏好北京、广东、杭州国内节点与按量计费，支持微信、支付宝与国内开票',
			],
		},
		right: {
			brandId: 'zeabur',
			title: '仅在已有闲置服务器时考虑 Zeabur OSS',
			summary:
				'Zeabur OSS 不是云端停服后的托管替代品，只适合已有闲置海外服务器且具备独立 Linux 运维能力的开发者。',
			points: [
				'Zeabur OSS 开源免费、软件无许可费，适合已有稳定自有 VPS 采购与 Linux 运维流程的团队，并能沿用熟悉的面板交互与模板习惯',
				'希望自控宿主机与数据，愿意自行负责安全补丁、数据库异地备份、磁盘扩容、监控告警与故障恢复',
				'项目对高可用 SLA 要求不高，更看重面板源码与数据完全自控，把控制面与业务一起装进单台自有服务器、按整机固定费用控制支出，并接受自行承担安全与备份责任',
			],
		},
	},
	matrix: {
		heading: '核心能力速览对比',
		subtitle: '9 个关键选型维度逐项对照，先看云端停服与内置 Agent，再看自建边界和真实月账单。',
		rows: [
			{
				dimension: '云端持续运营状态',
				leftValue: '全托管公有云持续稳定运营，同时支持企业私有化部署',
				rightValue: '云端共享集群 2026-12-01 已暂停、全部集群 2026-12-31 永久停服；后续仅保留自托管 Zeabur OSS',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '内置 Agent 自动部署与迁移',
				leftValue: '用自然语言完成代码识别、依赖创建、镜像构建、部署与迁库；上线后继续协助排障和运维',
				rightValue: 'Zeabur OSS 需自行搭建自动化与 AI 工具链，云端托管服务即将停服',
				winner: 'left',
				winnerLabel: '明显更优',
			},
			{
				dimension: 'Git 零配置自动识别',
				leftValue:
					'支持 Git 仓库、Docker 镜像、应用商店模板与内置 Agent 构建，复杂多语言项目偶尔需确认端口或 Dockerfile',
				rightValue: '原生多语言源码自动探测（ZBP）开箱体验轻量，历史 Git Push 零配置口碑突出',
				winner: 'right',
				winnerLabel: '更优',
			},
			{
				dimension: '国内直连节点',
				leftValue: '提供北京（火山引擎）、广东（腾讯云）、杭州（阿里云）国内节点，支持国内低延迟直连',
				rightValue: '托管云即将下线；改用 Zeabur OSS 需自行在多云购买服务器并配置网络、防火墙与证书',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '托管数据库与自动备份',
				leftValue: '一键部署托管 PostgreSQL / MySQL / Redis / MongoDB，同工作空间内网免流量费，内置定时备份',
				rightValue: '云端托管即将停止；Zeabur OSS 模式下数据库备份、故障恢复与存储扩容需全部自管',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '计费结构与付款方式',
				leftValue: `无固定月租订阅费，按实际资源用量计费，支持微信、支付宝与对公人民币开票，首次下载登录并完成实名，赠 ¥${COMPARE_WELCOME_CREDIT_CNY} 余额`,
				rightValue:
					'官网定价页已改版为「管理自有服务器」订阅（Free $0 / Dev $5 / Pro $19 / Team $79，仅管理自有主机、不含云算力）；Zeabur OSS 软件免费但需自购整机 VPS',
				winner: 'left',
				winnerLabel: '更优',
			},
			{
				dimension: '单台 VPS 轻自托管门槛',
				leftValue: '私有化版本面向完整 Kubernetes 生产集群，在单台极低配 VPS 上运行控制面开销偏高',
				rightValue: 'Zeabur OSS 采用 Apache-2.0 协议，单台轻量 VPS 即可快速启动面板，软件零许可费',
				winner: 'right',
				winnerLabel: '更优',
			},
			{
				dimension: '停服迁出与内网脱钩',
				leftValue: 'Sealos 内置 Agent 可按迁移清单只读盘点、重打私有镜像、经加密隧道迁库并先验临时 HTTPS',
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
		regionNote: `Sealos 含 1 个公网访问端口（北京/广东 ¥5.04/月、杭州 ¥10.01/月；HTTPS 证书本身免费），不含外网出网流量（${formatCny(liteBja.networkPerGiB)}/GiB），同工作空间内网互访不占公网端口且免流量费。`,
		footnote:
			'注：Zeabur 官方定价页已改版为「管理自有服务器」订阅（Free $0 管 1 台、Dev $5/月管 3 台、Pro $19/月管 10 台），托管云端算力将于 2026-12-31 全面停服且官网不再公开停服前云算力旧价；右列给出自购主流云厂商 VPS 搭配 Zeabur OSS 或控制面的常见月支出区间供参考；Sealos 托管数据库按实际所选实例规格同价计费、无额外软件授权费，暂停实例后算力即停止计费。',
		sealosRegionIds: ['bja', 'gzg', 'hzh'],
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
				scenario: '3 人团队生产 SaaS',
				spec: '应用 + 内网库合计 2 核 · 4Gi 内存 · 20Gi 卷 · 1 公网端口',
				leftCost: `北京 ${teamBja.formattedMonthly}`,
				leftDetail: `${teamBja.formattedBreakdown}（应用与内网库合计资源估算，不按成员人头收取席位费）`,
				rightCost: '约 ¥90–160/月（OSS + 自购 VPS）',
				rightDetail: '自建建议从 4C8G 主机评估，并单独核算备份、监控与运维时间；软件本身免费。',
				winner: 'left',
				winnerLabel: '团队更省心',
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
					'无需把线上流量直接暴露在风险中：先用 Sealos 内置 Agent 按官方指南只读盘点服务与环境变量，在 Sealos 重建镜像并导入数据库，利用自动签发的临时 HTTPS 域名完整跑通测试后再改 CNAME，原环境在到期前始终可作为回滚保障。',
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
				dimension: '03 · 国内节点与结算',
				headline: '国内三大云厂商节点与本地支付，不再折腾外币卡',
				summary: '对国内开发者而言，支付渠道、发票合规与国内链路延迟往往决定长期使用体验。',
				leftTitle: 'Sealos 区域与支付',
				leftBody:
					'已完成备案的国内业务可选北京、广东、杭州三大云厂商可用区获得稳定低延迟；全程支持微信、支付宝及企业对公付款与国内开票。',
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
					'PostgreSQL、MySQL、Redis、MongoDB 均作为独立托管实例运行在同工作空间内网中，默认不暴露公网数据库端口；Sealos 通过本地加密隧道按逻辑分库导入数据并逐表校验行数，迁完即可开启自动备份。',
				rightTitle: 'Zeabur OSS 单机部署',
				rightBody:
					'在单台 VPS 上同时跑应用和数据库虽然省去了跨机网络配置，但应用内存峰值与数据库缓存共享同一宿主机资源，一旦磁盘写满或宿主机宕机，应用与数据会同时受影响。',
			},
		],
	},
	contextualLink: {
		label: '已经决定从 Zeabur 迁出？',
		description: '查看完整迁移操作清单：打开 Sealos 粘贴一句 Prompt，按拓扑自动盘点、重打镜像并无损迁库。',
		ctaLabel: '查看一句 Prompt 迁移实操',
		href: '/use-cases/migrate-from-zeabur',
	},
	migration: {
		heading: '怎么从 Zeabur 平滑迁过来',
		subtitle: '先并行验收再切流，原环境在可运行期间保留为回滚路径，避免停服日前仓促切换。',
		steps: [
			{
				title: '盘点服务、镜像与数据',
				detail: '导出源码与 Dockerfile 版本，记录启动命令、端口、环境变量、定时任务、持久卷和数据库版本；旧私有镜像地址不要直接复用。',
			},
			{
				title: '重建镜像并替换密钥',
				detail: '在 Sealos 从源码重打镜像，重新生成数据库与第三方 API 密钥；把旧内网地址替换为新工作空间内部域名，不把生产密钥写进镜像。',
			},
			{
				title: '迁移数据库并做一致性校验',
				detail: '先导出结构与备份，再导入 PostgreSQL、MySQL 或 Redis，逐表核对行数、序列、字符集与关键业务读写。',
			},
			{
				title: '临时域名验收与最终同步',
				detail: '用临时 HTTPS 跑通登录、上传、支付回调和后台任务；正式切换前再做一次增量同步或停写窗口内的最终导出。',
			},
			{
				title: '切流、观察与回滚',
				detail: '先降低 DNS TTL，再切换 CNAME，观察错误率、延迟和账单；出现异常时切回旧环境，数据回写要有明确方案。',
			},
		],
		resourceLinks: [
			{
				label: '一句 Prompt 迁移实操',
				href: '/use-cases/migrate-from-zeabur',
				note: '按现有服务拓扑盘点、重建与迁库。',
			},
			{
				label: 'PostgreSQL 迁移指南',
				href: '/blog/migrate-postgresql-from-zeabur-to-sealos',
				note: '结构、数据、序列与连接串校验。',
			},
		],
	},
	templateSlugs: ['astrbot', 'full-stack-fastapi', 'affine'],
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
			question: 'Sealos 内置 Agent 能帮我从 Zeabur 迁出并继续运维吗？',
			answer: '可以。Agent 可按迁移清单只读盘点服务与环境变量，从源码重建镜像，把 PostgreSQL、MySQL、Redis 等数据导入同工作空间内网实例，并在临时 HTTPS 域名验收后切流；上线后还可继续协助排障和运维。',
		},
		{
			question: 'Sealos 的月账单为什么和某些纯算力估算不太一样？',
			answer: '本页对比表严格对齐 Sealos 官方计价标准（2026 年 12 月 15 日核价）：HTTPS/TLS 证书本身不额外收费，计费项是对外开启的公网访问端口（北京/广东 ¥0.007/端口·小时 ≈ ¥5.04/月，杭州 ¥0.0139/端口·小时 ≈ ¥10.01/月）。同工作空间内网托管数据库不暴露公网端口，既无端口费也不产生外网流量费；暂停实例后算力立即停计。',
		},
		{
			question: '迁移过程中，Zeabur 的私有镜像和 .zeabur.internal 地址怎么处理？',
			answer: '不要直接照搬旧镜像地址或 .zeabur.internal 环境变量，停服后两者均会失效。使用 Sealos 内置 Agent 会直接从源码重打 linux/amd64 镜像推送至你的 Sealos 私有仓库，并把内网服务地址替换为同工作空间内部域名。',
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
			note: '核对北京、广东、杭州 3 个国内可用区 CPU、内存、存储卷、公网端口与外网流量单价',
		},
		{
			label: 'Sealos 按量付费实时估算器',
			publisher: 'Sealos 官网',
			url: `${SITE_URL}/pricing/payg`,
			note: `按规格与可用区交互式核对 720 小时/月账单，首次下载登录并完成实名，赠 ¥${COMPARE_WELCOME_CREDIT_CNY} 余额`,
		},
	],
	relatedReads: [
		{
			label: 'Zeabur 停服时间线与备案期限',
			href: '/blog/zeabur-shutdown-icp-filing-deadline-timeline',
			note: '备案审核最多 20 个工作日，先在目标平台并行验收再切流',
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
	relatedSlugs: ['vercel', 'railway', 'vercel-vs-railway', 'self-hosted-paas'],
};
