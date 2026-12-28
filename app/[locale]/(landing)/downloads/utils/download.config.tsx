import { Link } from '@/libs/i18n/navigation';
import { buildComputeCostComparison, formatUnitPriceCny, unitPricesByRegion } from '@/libs/pricing/payg-prices';

export const appDownloadsEnabled = true;

export const DOWNLOAD_4C16G_VENDOR_A_MONTHLY = 720;
export const DOWNLOAD_4C16G_VENDOR_B_MONTHLY = 487;

export const DOWNLOAD_4C16G_COST_COMPARISON = buildComputeCostComparison({
	regionId: 'hzh',
	cpuCores: 4,
	memoryGiB: 16,
	sealosLabel: 'Sealos · 按量计费',
	benchmarks: [
		{ label: '某云厂商 A · 包月', monthlyPrice: DOWNLOAD_4C16G_VENDOR_A_MONTHLY },
		{ label: '某云厂商 B · 包月', monthlyPrice: DOWNLOAD_4C16G_VENDOR_B_MONTHLY },
	],
});

export const scenarios = [
	'当你用 Vibe Coding 写完一段代码，想让它跑到线上的时候。',
	'当你本地目录有一份源代码，想要部署的时候。',
	'当你看到一个不错的 GitHub 开源项目，想把它运行起来的时候。',
	'当你想使用一个已经封装好的服务端项目的时候。',
	'当你的业务想要运行在生产环境中的时候。',
] as const;

export const desktopBenefits = [
	{
		image: 'local-development',
		title: '交给 Sealos 内置 Agent 上线运维',
		description: (
			<>
				在本地写好代码，下载安装并登录 Sealos，把项目交给客户端里的<strong>内置 Agent</strong>
				，由它完成依赖准备、构建镜像、部署上线与后续运维。
			</>
		),
	},
	{
		image: 'local-agents',
		title: '留在 Claude Code / Cursor 里部署',
		description: (
			<>
				想留在 Claude Code、Cursor 等编程工具里继续写代码，不必搬进 Sealos 对话：安装并打开 Sealos
				客户端、登录并授权当前工作区后，你的 Agent 就能通过 Sealos Skill 和 <strong>sealos-cli</strong>{' '}
				直接完成部署与运维。安装条件与步骤，
				<Link
					href='/skills'
					className='text-brand underline underline-offset-4'
					data-track='cta_click'
					data-track-label='home_benefits_skills'
				>
					查看 Sealos Skills 指引
				</Link>
				。
			</>
		),
	},
	{
		image: 'dependencies',
		title: '解决项目所有依赖',
		description: (
			<>
				别的 Agent 只帮你写代码，但 Sealos 可以帮你把项目依赖的
				<strong>所有数据库、对象存储、缓存、网络出口、域名、网关</strong>等问题全部解决。
			</>
		),
	},
] as const;

export const features = [
	{
		image: 'launch',
		title: '轻松上线',
		description: (
			<>
				从代码到上线，<strong>Agent 自动分析</strong>，一键生成访问链接
			</>
		),
	},
	{
		image: 'debug',
		title: '持续运维与 Debug',
		description: (
			<>
				Agent 智能排查故障，提供解决方案并<strong>自动执行安全操作</strong>。
			</>
		),
	},
	{
		image: 'agents',
		title: '调用本地 Agent 能力',
		description: (
			<>
				灵活调用<strong>主流 AI 工具</strong>，内置 Agent 开箱即用
			</>
		),
	},
	{
		image: 'topology',
		title: '资源拓扑',
		description: (
			<>
				<strong>一张拓扑图掌握</strong>项目架构与资源关系。
			</>
		),
	},
	{
		image: 'marketplace',
		title: '应用商店',
		description: (
			<>
				覆盖主流 AI、数据库、自动化与开发工具模板，<strong>免写 YAML 一键部署</strong>。
			</>
		),
	},
] as const;

export const specialistBenefits = [
	{
		title: '专用，而非泛化',
		description:
			'一个专注于你的业务上线与后续运维的专用 Agent。在上线和运维这件事上，我们做了大量细节处理，确保效率、稳定性和使用体验。',
	},
	{
		title: '原生自研，更懂生产环境',
		description:
			'线上运维容不得半点试错。我们自研专属Agent，深度融合 Sealos 底层架构与云原生运维规则，比通用泛化模型更精准、更懂实际运行环境。',
	},
	{
		title: '只做上线与运维',
		description:
			'制作 PPT、写文案这类办公场景不是我们要做的。我们会把全部精力，花在业务如何上线、以及后续如何持续稳定运行上。',
	},
] as const;

export const workflows = [
	{
		image: 'deploy-flow',
		title: '上线你的业务系统',
		description:
			'无论是本地代码、Git 仓库，还是复杂的微服务系统，Sealos Agent 都能自主完成分析、构建镜像并一键推送到线上，直接交付可访问的公网链接。',
		detail: '业务系统依赖再多，Agent 也能逐一分析，并在云端自动解决全部依赖。',
		alt: '分析项目、创建依赖、构建镜像、部署上线，返回应用访问链接。',
	},
	{
		image: 'debug-flow',
		title: '维护与 Debug',
		description: '网络不通、容器异常、错误日志、数据库故障，通通可以直接问 Agent。',
		detail: '它分析原因、给出合理方案，非危险操作直接帮你执行。',
		alt: '从日志、网络、容器与数据库收集现象，分析原因、给出方案、执行修复并验证恢复。',
	},
	{
		image: 'agent-flow',
		title: '运行你自己的 Agent',
		description:
			'把 Sealos 当成 Agent 的运行平台。针对 Agent 需要调用大模型的特性，Sealos 直接为你创建 API 访问密钥并自动挂载到应用中。',
		alt: '为 Agent 创建 AI Token，将其挂载到应用环境变量，并在云端运行。',
	},
] as const;

export const values = [
	['化繁为简', '全生命周期几乎无需人为干预。'],
	['资源成本', '按量计费，比包月更省。'],
	['人力成本', '不招基础设施人员，专注业务。'],
	['时间成本', '上线压缩到分钟级。'],
	['稳定安全', 'Sealos 团队是你的基础设施团队。'],
] as const;

export const milestones = [
	{
		stage: '起点',
		title: '把云端上线变简单',
		description:
			'云计算本该让技术更简单，却因繁复的概念和配置让人望而却步。我们的初心很简单：把复杂的事情变简单，做一个安全、稳定、极低运维门槛的应用上线平台。',
	},
	{
		stage: '探索',
		title: '在实践中复盘',
		description: 'Sealos 花了我们很多的精力、思考和探索，才做出今天我们相当满意的产品。',
	},
	{
		stage: '今天',
		title: 'AI 拼上最后一块拼图',
		description:
			'AI 可以把整个用户界面简化到极致。Sealos 的诞生，把整个拼图的最后一块完整拼上了——这是里程碑意义的一步。',
	},
	{
		stage: '未来',
		title: '持续优化',
		description: '我们还有做得不完善的地方：稳定性、安全性、性价比、应用生态，都会持续去优化。希望你也会喜欢。',
	},
] as const;

export const faqs = [
	[
		'最小计费单位是什么？',
		<>
			Sealos 按量付费，按实际分配的量与用量计费；不同可用区单价不同，单价不等于项目总价——例如核/小时单价只是 1
			核资源运行 1 小时的价格。计算按分配的 CPU（核/小时）与内存（GiB/小时）计；存储卷按分配的容量以
			GiB/小时计，卷保留期间可能持续计费；公网端口按端口个数计（个/小时）；出网流量按实际用量计费（公开单价单位
			M，按流量计费、不按小时），同一集群内部互访不计外网流量费。以杭州可用区为例：CPU{' '}
			{formatUnitPriceCny(unitPricesByRegion.hzh.cpuCoreHour)}/核·小时、内存{' '}
			{formatUnitPriceCny(unitPricesByRegion.hzh.memoryGiBHour)}/GiB·小时、存储卷{' '}
			{formatUnitPriceCny(unitPricesByRegion.hzh.storageGiBHour)}/GiB·小时、公网端口{' '}
			{formatUnitPriceCny(unitPricesByRegion.hzh.portHour)}/个·小时、出网流量{' '}
			{formatUnitPriceCny(unitPricesByRegion.hzh.networkGiB)}/M；北京、广东等其他可用区价格不同，可在
			<Link
				href='/pricing/payg'
				className='text-brand underline underline-offset-4'
				data-track='cta_click'
				data-track-label='home_faq_pricing'
			>
				按量定价
			</Link>
			页对比，详细计费口径见
			<Link
				href='/docs/billing'
				className='text-brand underline underline-offset-4'
				data-track='cta_click'
				data-track-label='home_faq_billing_doc'
			>
				计价规则说明
			</Link>
			。个人实际扣费明细以控制台费用中心为准。
		</>,
	],
	['新用户有什么优惠？', '首次下载登录并完成实名，赠 ¥10 余额，按量付费，计算按运行时长计费。'],
	['如何控制成本？', '根据业务负载选择资源规格，设置弹性伸缩，并在费用中心关注资源用量与账单。'],
	['支持哪些付款方式？', '请在控制台的费用中心查看当前区域可用的充值与付款方式。'],
	[
		'有源码仓库或已有镜像，分别怎么开始部署？',
		<>
			只有 GitHub 上的源码仓库，不必先自己制作镜像：下载 Sealos 后可直接交给内置 Agent
			分析仓库、构建并上线，想按步骤自己操作可看{' '}
			<Link
				href='/docs/getting-started/deploy-github-repo'
				className='text-brand underline underline-offset-4'
				data-track='cta_click'
				data-track-label='home_faq_github_repo_doc'
			>
				GitHub 仓库部署文档
			</Link>
			；手头已有容器镜像则无需再从源码构建，直接用现成镜像部署，参考
			<Link
				href='/docs/getting-started/deploy-docker-image'
				className='text-brand underline underline-offset-4'
				data-track='cta_click'
				data-track-label='home_faq_docker_image_doc'
			>
				容器镜像部署文档
			</Link>
			。
		</>,
	],
] as const;
