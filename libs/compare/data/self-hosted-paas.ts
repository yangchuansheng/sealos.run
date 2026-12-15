import { formatCny } from '../../pricing/payg-prices.ts';
import { SITE_URL } from '../../seo/site.ts';
import { calculateCompareSealosMonthlyCost } from '../pricing.ts';
import type { ComparePageEntry } from '../types.ts';
import { getCompareRoundupToolHref } from './migration.ts';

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

export const COMPARE_SELF_HOSTED_PAAS_ENTRY: ComparePageEntry = {
	slug: 'self-hosted-paas',
	kind: 'roundup',
	group: 'self-hosted-and-open-paas',
	brands: ['sealos', 'self-hosted-paas'],
	columnLabels: {
		left: 'Sealos 全托管容器平台',
		right: '宝塔 / 1Panel / Coolify / Dokploy / Rainbond / KubeSphere / Portainer',
	},
	highlightColumn: 'left',
	seo: {
		title: '自建面板与开源 PaaS 对比：宝塔、Coolify、Dokploy 怎么选 | Sealos',
		description: `用一篇家族横评讲清宝塔、1Panel、Coolify、Dokploy、Rainbond、KubeSphere、Portainer 的真实定位、许可边界与运维成本，并对照 Sealos 全托管容器与国内按量账单（北京全栈含端口 ${fullstackBja.formattedMonthly}）。`,
		keywords: [
			'自建面板对比',
			'宝塔 vs 1Panel',
			'Coolify vs Dokploy',
			'开源 PaaS 对比',
			'自托管应用平台',
			'Portainer 节点许可',
		],
	},
	card: {
		title: '自建面板与开源 PaaS 家族横评',
		summary:
			'宝塔与 1Panel 偏服务器运维，Coolify 与 Dokploy 偏单机应用编排，Rainbond 偏应用交付，KubeSphere 与 Portainer 偏集群管理；先选品类，再谈替代。',
		verdict: { label: '七种工具，四类需求', tone: 'neutral' },
		priceHook: {
			label: '北京全栈月估参考',
			value: fullstackBja.formattedMonthly,
			detail: '1C / 2Gi / 20Gi，含 1 个公网访问端口；自建还需另付整机与运维成本。',
			href: '/pricing/payg',
		},
	},
	hero: {
		eyebrow: '家族横评 · 自建面板与开源 PaaS',
		h1: '宝塔、1Panel、Coolify、Dokploy、Rainbond、KubeSphere、Portainer 怎么选',
		lead: '这七个名字经常被放进同一份「开源面板清单」，但它们并不是同一类产品：有的管理服务器，有的编排单机 Docker，有的交付应用，有的管理 Kubernetes 集群。本文先讲清「自备并维护 VPS」与「全托管容器平台」的品类差异，再逐个保留每个工具的真实优势、许可边界与运维代价，不拆出六篇互相蚕食的薄页。',
	},
	verifiedDate: '2026-12-15',
	verifiedDateZh: '2026 年 12 月 15 日',
	lastModified: '2026-12-15T04:15:00Z',
	disclaimer:
		'本页为独立家族横评，与文中产品及厂商无隶属关系。各工具定位、安装方式、许可与定价边界于 2026-12-15 核对官方文档或仓库；开源不等于无商业限制，部署前应以对应版本 LICENSE 与购买条款为准。',
	conclusions: {
		heading: '先说结论',
		subtitle: '先确定你要管理的是「服务器」「单机应用」「应用交付」还是「Kubernetes 集群」，再决定是否需要全托管。',
		left: {
			brandId: 'sealos',
			title: '更适合选全托管容器平台',
			summary: '想把时间花在业务代码上，不想维护宿主机、控制面、证书、备份与集群升级。',
			points: [
				'需要标准 Docker/Web/API 上线，但不想为单个应用维护整台 VPS 与 Docker 宿主机',
				'希望应用、PostgreSQL / MySQL / Redis、对象存储与 AI 网关在同一工作空间管理',
				'需要国内可用区、人民币按量、微信/支付宝与国内发票，不按成员人数收席位费',
				'能接受托管平台的运行时与配额边界，不需要宿主机 root 或完全离线部署',
			],
		},
		right: {
			brandId: 'self-hosted-paas',
			title: '更适合选自建面板或开源 PaaS',
			summary: '已有服务器与运维能力，重视数据自控、离线环境、系统级权限或特殊部署拓扑。',
			points: [
				'需要数据完全留在自有机器、离线安装或与现有监控/备份/身份系统深度集成',
				'团队具备 Linux、Docker 或 Kubernetes 运维能力，能负责补丁、升级、备份与故障恢复',
				'需要宝塔式网站/数据库运维、Coolify/Dokploy 式单机应用编排，或 KubeSphere/Portainer 式集群管理',
				'愿意把硬件、备份、域名、许可证与人力时间一起计入总拥有成本',
			],
		},
	},
	matrix: {
		heading: '9 个维度看清自建与托管边界',
		subtitle: '不是「七个工具谁第一」，而是七种工具分别解决哪一层问题，以及你是否愿意承担对应运维。',
		rows: [
			{
				dimension: '产品层级与核心对象',
				leftValue: '以应用容器、托管数据库与云资源为对象，提供从镜像到 HTTPS 的托管路径',
				rightValue:
					'宝塔/1Panel 管服务器；Coolify/Dokploy 管单机应用；Rainbond 管应用交付；KubeSphere/Portainer 管集群',
				winner: 'tie',
				winnerLabel: '先选品类',
			},
			{
				dimension: '首次上线门槛',
				leftValue: 'Git/镜像/模板直接部署，自动 HTTPS、健康检查与日志，无需先准备宿主机',
				rightValue: '先购买 VPS、配置安全组与 Docker/Kubernetes，再安装面板；宝塔对已有服务器的最低门槛更友好',
				winner: 'left',
				winnerLabel: '托管更省心',
			},
			{
				dimension: '数据自控与离线部署',
				leftValue: '数据由托管平台承载，可结合备份策略；不支持把平台装进完全离线自有环境',
				rightValue:
					'Coolify、1Panel、Dokploy、Rainbond、KubeSphere、Portainer 均可围绕自有服务器部署，适合数据自控与离线场景',
				winner: 'right',
				winnerLabel: '自建更自主',
			},
			{
				dimension: '系统级权限与定制',
				leftValue: '控制镜像、端口、卷、环境变量与容器进程，不提供宿主机 root',
				rightValue: '可控制操作系统、网络、存储与插件；越接近底层，自定义空间越大，安全责任也越大',
				winner: 'right',
				winnerLabel: '自建更自由',
			},
			{
				dimension: '补丁、升级与故障恢复',
				leftValue: '平台负责底层节点与容器运行时维护，用户负责应用配置、数据备份与业务监控',
				rightValue: '面板升级、Docker/Kubernetes 补丁、磁盘、备份恢复与高可用都要自己负责',
				winner: 'left',
				winnerLabel: '托管更省运维',
			},
			{
				dimension: '数据库与持久卷',
				leftValue: 'PostgreSQL、MySQL、Redis 同工作空间内网托管，不占公网端口且免流量费，可配置定时备份',
				rightValue: '可在 VPS 自建数据库，也可挂外部托管库；备份、主从、扩容与恢复演练需要自行设计',
				winner: 'left',
				winnerLabel: '托管边界更清晰',
			},
			{
				dimension: '许可证与商业使用',
				leftValue: '按云服务订阅与资源用量付费，无自建控制面许可证维护成本',
				rightValue:
					'Coolify/1Panel 为 Apache-2.0/GPLv3；Dokploy 含 DSAL proprietary 生产限制；Rainbond/KubeSphere 有附加商业条件；宝塔/Portainer 有收费版本',
				winner: 'tie',
				winnerLabel: '逐项核对 LICENSE',
			},
			{
				dimension: '多节点与集群管理',
				leftValue: '平台管理底层集群，用户通过工作空间使用应用与云资源，不直接面对节点控制面',
				rightValue:
					'KubeSphere 与 Portainer 最适合已有 Kubernetes/Swarm 团队；单机面板扩展为多节点时会引入新的编排与运维复杂度',
				winner: 'tie',
				winnerLabel: '看团队能力',
			},
			{
				dimension: '低负载成本结构',
				leftValue: `0.2C/512Mi/1Gi/1 公网端口北京约 ${liteBja.formattedMonthly}，可暂停停止算力计费`,
				rightValue: '整机与备份通常按固定月费持续支付，即使应用闲置；软件免费不等于总拥有成本为零',
				winner: 'left',
				winnerLabel: '低负载更灵活',
			},
		],
	},
	billing: {
		heading: '自建成本 = 整机 + 备份 + 许可证 + 人力',
		subtitle: '软件价格只是自建账单的一小部分。以下用结构对照，不编造一个不存在的「面板统一月费」。',
		regionNote: `Sealos 账单含 1 个公网访问端口（北京/广东 ¥0.007/个·小时 ≈ ¥5.04/月，杭州/新加坡 ¥0.0139/个·小时 ≈ ¥10.01/月），这是公网端口费，不是 HTTPS 证书费；不含出网流量（${formatCny(liteBja.networkPerGiB)}/GiB）。`,
		footnote:
			'自建列没有统一标价：VPS、快照、对象备份、域名、流量、商业许可证与值班人力按你的实际采购计算。Coolify 自托管软件可免费使用，但官方也提供云服务；宝塔基础面板与 1Panel 开源版可免费起步，专业/企业功能另计；Dokploy、Rainbond、KubeSphere、Portainer 的生产与商业使用必须按对应版本许可逐条核对。',
		sealosRegionIds: ['bja'],
		rows: [
			{
				scenario: '个人轻量 Web / 自动化脚本',
				spec: '0.2C / 512Mi / 1Gi / 1 公网端口',
				leftCost: `北京 ${liteBja.formattedMonthly}`,
				leftDetail: `${liteBja.formattedBreakdown}，可暂停停止算力计费`,
				rightCost: '整机月费 + 备份 + 运维时间',
				rightDetail: 'Coolify/1Panel 软件可免费起步，但宿主机闲置时仍持续付费',
				winner: 'left',
				winnerLabel: '低负载更省',
			},
			{
				scenario: '全栈应用 + 数据库',
				spec: '1C / 2Gi / 20Gi / 1 公网端口',
				leftCost: `北京 ${fullstackBja.formattedMonthly}`,
				leftDetail: '应用与内网托管库合计资源估算，库不占公网端口且免流量费',
				rightCost: '2C4G 级整机 + 数据库备份（示例结构）',
				rightDetail: '具体金额以 VPS、备份与许可证账单为准，应用与数据库共享故障域',
				winner: 'tie',
				winnerLabel: '看总拥有成本',
			},
			{
				scenario: '小团队多服务生产环境',
				spec: '2C / 4Gi / 40Gi / 1 公网端口',
				leftCost: `北京 ${teamBja.formattedMonthly}`,
				leftDetail: `${teamBja.formattedBreakdown}，不按成员收席位费`,
				rightCost: '更高规格整机 + 监控/备份 + 值班',
				rightDetail: '若使用商业面板、集群管理或托管数据库，需另计许可证与服务费用',
				winner: 'tie',
				winnerLabel: '看运维能力',
			},
			{
				scenario: '已有 Kubernetes 集群',
				spec: '集群已存在，需要管理控制面与多团队权限',
				leftCost: '不适合直接替代已有集群控制面',
				leftDetail: 'Sealos 管理托管平台底层，不负责接管你现有 Kubernetes 集群',
				rightCost: 'Portainer / KubeSphere 许可 + 集群运维',
				rightDetail:
					'Portainer 当前官方提供 Business Edition 最多 3 节点免费许可；KubeSphere 4.x 有附加商业条件',
				winner: 'right',
				winnerLabel: '自建控制面更合适',
			},
		],
	},
	deepDives: {
		heading: '关键维度深入拆解',
		subtitle: '从产品层级、许可证、数据与运维四个角度，把家族横评做成可执行的选型路径。',
		items: [
			{
				id: 'choose-category',
				dimension: '01 · 先选产品层级',
				headline: '服务器面板、单机 PaaS、应用交付平台与集群管理不能互换',
				summary: '先确定核心对象，再比较功能清单，能避免装了 Kubernetes 却只想部署一个博客。',
				leftTitle: '全托管容器平台的边界',
				leftBody:
					'Sealos 面向应用容器与云资源，提供镜像部署、HTTPS、托管数据库与按量计费。它不接管你的整机或现有集群，也不提供宿主 root。',
				rightTitle: '七种自建工具的真实分层',
				rightBody:
					'宝塔与 1Panel 更偏服务器、网站与数据库运维；Coolify 与 Dokploy 更偏单机 Docker 应用与 Compose 编排；Rainbond 强调应用交付与微服务治理；KubeSphere 与 Portainer 面向 Kubernetes/Swarm 等多节点环境。',
			},
			{
				id: 'license-boundary',
				dimension: '02 · 开源与商业许可',
				headline: '「GitHub 上能下载」不等于「生产环境可以随便商用」',
				summary: '同一个项目可能同时包含宽松许可、源代码可用许可与收费企业版，必须看具体目录和版本。',
				leftTitle: '托管服务的许可方式',
				leftBody:
					'Sealos 以云服务条款、资源用量与套餐计费，用户不需要维护自建控制面的 LICENSE；但数据导出、备份与平台使用边界仍需阅读服务协议。',
				rightTitle: '必须逐项核对的许可边界',
				rightBody:
					'Coolify 自托管软件为 Apache-2.0；1Panel 开源版为 GPLv3；Dokploy 仓库主体为 Apache-2.0，但 /proprietary 部分采用 DSAL，生产使用需要有效商业协议；Rainbond 与 KubeSphere 4.x 在 Apache-2.0 之外还有商业使用附加条件；宝塔与 Portainer 有免费与收费版本。',
			},
			{
				id: 'ops-cost',
				dimension: '03 · 隐性运维成本',
				headline: '自建省下的是订阅费，付出的是整机、备份与故障值守',
				summary: '把面板界面当成「零运维」是常见误区，控制面本身也需要升级和恢复。',
				leftTitle: '托管平台承担的部分',
				leftBody:
					'平台负责底层节点、容器运行时、公网入口与托管数据库基础设施；用户仍要管理应用版本、环境变量、业务备份与权限。',
				rightTitle: '自建团队真正要做的事',
				rightBody:
					'VPS 采购与扩容、系统补丁、Docker/Kubernetes 升级、面板备份、证书续期、磁盘告警、数据库恢复演练与安全响应都需要明确负责人。单台 VPS 上应用与数据库还会共享资源争抢和故障域。',
				roundupNotes: [
					{
						name: 'Coolify',
						href: 'https://coolify.io/docs/',
						summary: '单机应用编排与数据库模板开箱即用，适合愿意维护 Docker 宿主的团队。',
					},
					{
						name: 'Dokploy',
						href: 'https://docs.dokploy.com/docs/core',
						summary: '支持 Docker Compose、应用与数据库部署；生产使用需核对 proprietary 部分的 DSAL。',
					},
					{
						name: 'Portainer',
						href: 'https://docs.portainer.io/',
						summary: '适合已有 Docker/Swarm/Kubernetes 环境，当前 BE 提供最多 3 节点免费许可。',
					},
					{
						name: 'KubeSphere',
						href: 'https://kubesphere.io/',
						summary: '面向多团队 Kubernetes 管理，4.x 对独立商业产品与 SaaS 有附加许可条件。',
					},
				],
			},
			{
				id: 'data-and-migration',
				dimension: '04 · 数据自控与迁移',
				headline: '自建的数据自主权有价值，但迁移出口要提前设计',
				summary: '数据在自己服务器上不代表天然安全，能恢复、能导出、能演练才是真正的可控。',
				leftTitle: 'Sealos 的标准数据路径',
				leftBody:
					'PostgreSQL、MySQL、Redis 使用标准协议，应用通过内网连接；可结合独立备份、导出与恢复演练降低数据风险。',
				rightTitle: '自建的数据与出口',
				rightBody:
					'自建面板通常直接操作自有磁盘或数据库，数据位置更直观；但面板升级、宿主故障与误操作同样可能影响数据。应把数据库备份、卷快照、配置导出与恢复演练写入迁移清单。',
			},
		],
	},
	contextualLink: {
		label: '不想继续维护宿主机与控制面？',
		description: '先按实际 CPU、内存、存储与公网端口核对托管账单，再决定保留哪些自建能力。',
		ctaLabel: '打开按量算价器',
		href: '/pricing/payg',
	},
	migration: {
		heading: '怎么从自建面板平滑迁入托管',
		subtitle: '先迁一个无状态服务验证镜像与网络，再处理数据库、卷和系统级依赖；面板配置不要原样照搬。',
		steps: [
			{
				title: '盘点服务与系统级依赖',
				detail: '列出容器、Compose 服务、端口、卷、环境变量、Cron、反向代理、系统包与固定 IP 访问控制；确认哪些功能必须保留在 VPS。',
			},
			{
				title: '重建镜像与密钥',
				detail: '使用同一 Git 提交或镜像摘要构建 linux/amd64 镜像；重新生成面板、数据库与第三方密钥，私有镜像推送至 Sealos 仓库。',
			},
			{
				title: '迁移数据库、卷与上传文件',
				detail: '数据库做逻辑导出导入并校验行数、序列与权限；上传文件同步到对象存储或持久卷，不把本地磁盘当作唯一副本。',
			},
			{
				title: '临时域名完成全链路验收',
				detail: '验证 HTTPS、登录、上传、支付回调、定时任务、日志与备份恢复，同时记录 P95 延迟、错误率与按量账单。',
			},
			{
				title: '灰度切流与下线自建控制面',
				detail: '先切部分流量并保留 VPS 回滚；确认数据回写与恢复方案后，再撤销旧 DNS、关闭面板、轮换密钥并释放服务器。',
			},
		],
		resourceLinks: [
			{
				label: 'Docker 镜像可视化部署',
				href: '/blog/launchpad-visual-docker-deploy-https-payg',
				note: '镜像、端口、HTTPS 与按量验收。',
			},
			{
				label: '包月云服务器 vs 按量托管成本对比',
				href: '/blog/payg-cloud-vs-monthly-ecs-cost-comparison',
				note: '把整机、备份与在线时长一起计算。',
			},
		],
	},
	templateSlugs: ['full-stack-fastapi', 'affine', 'new-api'],
	roundupTools: [
		{
			id: 'baota',
			name: '宝塔面板',
			positioning: 'Linux/Windows 服务器运维面板，覆盖网站、FTP、数据库、SSL、监控与安全插件。',
			strength: '已有服务器的团队上手快，中文文档与运维功能齐全，适合快速搭建传统网站环境。',
			constraint: '基础面板免费但部分专业/企业插件收费；系统补丁、备份与安全策略仍由服务器负责人承担。',
			href: getCompareRoundupToolHref('baota'),
		},
		{
			id: '1panel',
			name: '1Panel',
			positioning: '现代化 Linux 服务器运维面板，强调应用、网站、数据库、容器与备份管理。',
			strength: '开源版采用 GPLv3，界面现代，适合希望自管单机并保留数据与系统控制权的团队。',
			constraint: '开源版与专业版功能不同；高可用、集群与生产备份仍需额外设计和可能付费。',
			href: getCompareRoundupToolHref('1panel'),
		},
		{
			id: 'coolify',
			name: 'Coolify',
			positioning: '自托管应用与数据库平台，支持 Git、Docker、Compose 与一键服务模板。',
			strength: '自托管软件采用 Apache-2.0，数据自控且无按成员订阅费，适合单机 PaaS 与 Side Project。',
			constraint: '需要自己维护 VPS、Docker、备份与升级；单机故障会同时影响面板、应用与数据。',
			href: getCompareRoundupToolHref('coolify'),
		},
		{
			id: 'dokploy',
			name: 'Dokploy',
			positioning: '面向应用、数据库与 Compose 的部署平台，也提供 Cloud 形态。',
			strength: '应用、数据库、预览环境与回滚集中管理，适合希望接近 Heroku/Vercel 工作流但自建控制面的团队。',
			constraint:
				'仓库主体为 Apache-2.0，但 /proprietary 部分采用 DSAL，生产使用需要有效商业协议，不能简单称为全开源免费用。',
			href: getCompareRoundupToolHref('dokploy'),
		},
		{
			id: 'rainbond',
			name: 'Rainbond',
			positioning: '面向代码、开源软件与复杂应用持续交付的开源应用交付平台。',
			strength: '适合需要微服务治理、应用模板、私有化与信创环境的企业团队。',
			constraint:
				'采用 Apache-2.0 加附加条款；多租户 SaaS 与商标使用有商业许可限制，部署与治理复杂度高于单机面板。',
			href: getCompareRoundupToolHref('rainbond'),
		},
		{
			id: 'kubesphere',
			name: 'KubeSphere',
			positioning: '面向多团队与多集群的 Kubernetes 管理平台。',
			strength: '适合已有 Kubernetes 团队统一权限、可观测性与应用生命周期管理。',
			constraint:
				'4.x 在 Apache-2.0 基础上增加商业条件，独立商业产品、SaaS 与商标修改需授权；需要专业 K8s 运维能力。',
			href: getCompareRoundupToolHref('kubesphere'),
		},
		{
			id: 'portainer',
			name: 'Portainer',
			positioning: '面向 Docker、Swarm 与 Kubernetes 的容器管理控制面。',
			strength:
				'适合已有容器环境的企业集中管理节点、权限与编排，当前官方提供 Business Edition 最多 3 节点免费许可。',
			constraint:
				'不要把 BE 免费 3 节点与 CE 功能混同；更多节点、vCPU 与企业支持按商业许可计费，且仍需负责集群本身。',
			href: getCompareRoundupToolHref('portainer'),
		},
	],
	faqs: [
		{
			question: '宝塔、1Panel、Coolify、Dokploy 可以直接互相替代吗？',
			answer: '不能简单互换。宝塔与 1Panel 更偏服务器、网站与数据库运维；Coolify 与 Dokploy 更偏单机 Docker 应用与 Compose 编排。先确定你要管理服务器还是应用，再比较部署、备份、权限与升级体验。',
		},
		{
			question: 'Coolify 是开源免费的吗？',
			answer: 'Coolify 自托管软件仓库采用 Apache-2.0，可以下载并部署在自己的服务器上；官方也提供云服务。免费软件不等于零成本，你仍要支付 VPS、备份、流量与运维时间。',
		},
		{
			question: 'Dokploy 可以免费用于生产环境吗？',
			answer: '需要按目录和版本核对。仓库主体内容采用 Apache-2.0，但 /proprietary 部分采用 Dokploy Source Available License（DSAL），生产使用要求有效的商业协议；开发测试可修改，但不能把整项目描述为无条件免费开源。',
		},
		{
			question: 'Portainer 的免费节点限制是什么？',
			answer: '截至 2026-12-15，Portainer 官方定价页写的是 Business Edition 最多 3 节点免费许可，并提供 Starter、Scale 与 Enterprise 商业档位。不要把 BE 免费节点与 Community Edition 的功能、生产适用性混为一谈；部署前以官方许可与 FAQ 为准。',
		},
		{
			question: '已有 Kubernetes 集群应该选 KubeSphere、Portainer 还是 Sealos？',
			answer: '如果要接管并管理已有 Kubernetes/Docker 集群，应在 KubeSphere 与 Portainer 等控制面中选型，并核对商业许可。Sealos 是托管容器平台，不负责接管你的现有集群；如果业务要迁到托管平台，则按应用、数据库与卷分阶段迁移。',
		},
		{
			question: '自建面板真的比全托管更省钱吗？',
			answer: '不一定。自建需要把整机、快照、备份、流量、商业许可证与运维人力一起计入。低负载个人项目可能托管按量更灵活；已有服务器与专职运维的团队则可能更看重数据自控和系统级定制。',
		},
	],
	sources: [
		{
			label: '宝塔 Linux 面板',
			publisher: '宝塔官方',
			url: 'https://www.bt.cn/',
			note: '核对服务器面板定位、免费基础版与专业/企业版本入口。',
		},
		{
			label: '1Panel 官网与开源版',
			publisher: '1Panel 官方',
			url: 'https://1panel.cn/',
			note: '核对现代服务器运维面板定位与开源/专业版本边界。',
		},
		{
			label: '1Panel LICENSE',
			publisher: '1Panel 官方仓库',
			url: 'https://github.com/1Panel-dev/1Panel/blob/dev-v2/LICENSE',
			note: '核对开源版 GPLv3 许可。',
		},
		{
			label: 'Coolify 文档',
			publisher: 'Coolify 官方',
			url: 'https://coolify.io/docs/',
			note: '核对自托管、Git、Docker、数据库与一键服务能力。',
		},
		{
			label: 'Coolify LICENSE',
			publisher: 'Coolify 官方仓库',
			url: 'https://github.com/coollabsio/coolify/blob/main/LICENSE',
			note: '核对自托管软件 Apache-2.0 许可。',
		},
		{
			label: 'Dokploy 文档',
			publisher: 'Dokploy 官方',
			url: 'https://docs.dokploy.com/docs/core',
			note: '核对应用、数据库、Compose 与部署工作流。',
		},
		{
			label: 'Dokploy LICENSE',
			publisher: 'Dokploy 官方仓库',
			url: 'https://github.com/Dokploy/dokploy/blob/canary/LICENSE.MD',
			note: '核对 Apache-2.0 主体与 proprietary 目录的 DSAL 生产限制。',
		},
		{
			label: 'Rainbond LICENSE',
			publisher: 'Rainbond 官方仓库',
			url: 'https://github.com/goodrain/rainbond/blob/main/LICENSE',
			note: '核对 Apache-2.0 之外的附加商业条件。',
		},
		{
			label: 'KubeSphere LICENSE',
			publisher: 'KubeSphere 官方仓库',
			url: 'https://github.com/kubesphere/kubesphere/blob/master/LICENSE',
			note: '核对 4.x 起商业产品、SaaS 与商标使用附加条件。',
		},
		{
			label: 'Portainer Pricing',
			publisher: 'Portainer 官方',
			url: 'https://www.portainer.io/pricing',
			note: '核对 BE 最多 3 节点免费、Starter/Scale/Enterprise 与节点计费方式。',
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
			note: '把整机、备份、在线时长与迁移成本一起计算。',
		},
		{
			label: 'Docker 镜像可视化部署',
			href: '/blog/launchpad-visual-docker-deploy-https-payg',
			note: '从自建面板迁入托管容器的上线路径。',
		},
		{
			label: '应用 + 数据库月账单逐项算',
			href: '/blog/multi-module-stack-payg-cost-breakdown-region',
			note: '核算应用、数据库、存储与流量支出。',
		},
	],
	relatedSlugs: ['lightweight-server', 'railway', 'cloudbase', 'vercel'],
};
