import {
	ArrowUpRightIcon,
	CheckIcon,
	ChevronDownIcon,
	CloudDatabaseIcon,
	CubeIcon,
	FramedPrivateIcon,
	LayersIcon,
	RocketIcon,
	SearchIcon,
} from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { getSkillsAgentPath } from '@/libs/skills/agents';
import { cn } from '@/libs/utils/styling';
import {
	SKILLS_AGENTS,
	SKILLS_CAPABILITIES,
	SKILLS_DOWNLOADS_HREF,
	SKILLS_FAQS,
	SKILLS_SAFETY,
	SKILLS_SETUP,
} from '../utils/skills.config';
import { AgentMark } from './AgentMark';
import { CopyPromptButton } from './CopyPromptButton';
import { SkillsClientDemo } from './SkillsClientDemo';

const capabilityIcons = {
	deploy: RocketIcon,
	database: CloudDatabaseIcon,
	storage: FramedPrivateIcon,
	logs: SearchIcon,
	resources: CubeIcon,
	workspace: LayersIcon,
} as const;

const downloadButtonClassName =
	'bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]';

function SectionHeading({
	id,
	title,
	description,
	align = 'left',
}: {
	id: string;
	title: string;
	description: string;
	align?: 'left' | 'center';
}) {
	return (
		<div className={cn('max-w-[760px]', align === 'center' && 'mx-auto text-center')}>
			<h2
				id={id}
				className='text-foreground text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-4xl'
			>
				{title}
			</h2>
			<p className='text-muted-foreground mt-4 text-[15px] leading-relaxed sm:text-base'>{description}</p>
		</div>
	);
}

export function SkillsPageView() {
	return (
		<div className='w-full bg-white text-[#171717]'>
			<section
				aria-labelledby='skills-title'
				className='relative isolate overflow-hidden px-5 pt-8 sm:px-8 sm:pt-10 lg:pt-12'
			>
				<div
					aria-hidden='true'
					className='pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.04)_1px,transparent_1px)] bg-[size:58px_58px] bg-top [mask-image:linear-gradient(to_bottom,#000_55%,transparent)]'
				/>
				<div className='relative mx-auto flex max-w-[900px] flex-col items-center text-center'>
					<div className='inline-flex items-center gap-2 rounded-full border border-zinc-200/85 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] tabular-nums'>
						<span
							aria-hidden='true'
							className='size-1.5 rounded-full bg-zinc-900'
						/>
						Sealos Skills · 为外部 Agent 装上云端技能
					</div>
					<h1
						id='skills-title'
						className='mt-5 max-w-[960px] text-[34px] leading-[1.15] font-semibold tracking-[-0.025em] text-balance sm:text-[46px] lg:text-[52px]'
					>
						Sealos Skills
						<br />
						让你现有的 Agent 学会操作云端
					</h1>
					<p className='text-muted-foreground mt-4 max-w-[700px] text-[15.5px] leading-relaxed text-balance sm:text-[17px]'>
						安装并打开 Sealos 客户端，即可为兼容 Skills 的第三方 Agent 自动装好 Sealos Skill 与
						sealos-cli，无需配置 MCP，用自然语言完成部署、数据库创建和持续运维
					</p>
					<div className='mt-7 flex flex-wrap items-center justify-center gap-3'>
						<Link
							href={SKILLS_DOWNLOADS_HREF}
							className={downloadButtonClassName}
							data-track='cta_click'
							data-track-label='skills_download'
						>
							下载 Sealos 客户端
							<Icon
								src={ArrowUpRightIcon}
								className='size-4'
								aria-hidden
							/>
						</Link>
						<LandingOutlineButton
							href='#how-it-works'
							borderStyle='dashed'
							showIcon={false}
							className='px-5 text-sm font-medium'
							data-track='cta_click'
							data-track-label='skills_how_it_works'
						>
							看看如何工作
						</LandingOutlineButton>
					</div>
				</div>
			</section>

			<section className='bg-white px-6 pt-4 pb-12 lg:pb-16'>
				<div className='mx-auto max-w-[1100px]'>
					<SkillsClientDemo />
				</div>
			</section>

			<section
				aria-labelledby='agents-title'
				className='bg-white px-6 py-16 lg:py-24'
			>
				<div className='mx-auto max-w-[1100px]'>
					<SectionHeading
						id='agents-title'
						title='不必更换顺手的 Agent，只需接上 Sealos'
						description='安装后自动接通本机主流 AI 编程工具，点选任意 Agent 查看专属接入与用法'
						align='center'
					/>
					<div className='mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
						{SKILLS_AGENTS.map((agent) => (
							<Link
								key={agent.slug}
								href={getSkillsAgentPath(agent.slug)}
								className='group flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-400 hover:shadow-xs'
							>
								<AgentMark agent={agent} />
								<div className='min-w-0'>
									<h3 className='text-sm font-semibold group-hover:text-black'>{agent.name}</h3>
									<p className='text-muted-foreground mt-1 text-xs'>{agent.shortDescription}</p>
								</div>
								<Icon
									src={ArrowUpRightIcon}
									className='ml-auto size-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-900'
									aria-hidden
								/>
							</Link>
						))}
					</div>
					<p className='text-muted-foreground mt-5 text-center text-xs leading-relaxed'>
						还覆盖 GitHub Copilot、Kiro、通义灵码、Continue、Goose 等 24 个常见工具入口
					</p>
				</div>
			</section>

			<section
				id='how-it-works'
				aria-labelledby='workflow-title'
				className='scroll-mt-20 bg-white px-6 py-16 lg:py-24'
			>
				<div className='mx-auto max-w-[1100px]'>
					<div className='flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-end'>
						<SectionHeading
							id='workflow-title'
							title='Sealos Skills 如何让 Agent 学会上云'
							description='把部署规范、数据库配置与安全护栏封装成标准 Skill，让外部 Agent 按最佳实践调用 sealos-cli，比手动配 MCP 更轻、更稳'
						/>
						<Link
							href='/docs'
							className='shrink-0 text-sm font-medium text-zinc-900 hover:underline'
						>
							查看 Sealos 使用文档 →
						</Link>
					</div>
					<div className='mt-8 grid gap-4 md:grid-cols-3'>
						{[
							{
								number: '01',
								title: '标准 Skill 规范，开箱即用',
								text: '打开 Sealos 客户端后自动将受管 Sealos Skill 写入本机兼容 Agent 的 Skills 目录与 CLI 入口，关闭开关即干净移除',
								tag: '标准 Skills 目录 · 自动同步',
							},
							{
								number: '02',
								title: 'Skill 教会 Agent 云端最佳实践',
								text: 'Sealos Skill 内置构建检查、数据库内网注入、凭据脱敏与排障路径，Agent 按既定规范规划操作，不靠猜参数',
								tag: '封装工作流 · 无需配置 MCP',
							},
							{
								number: '03',
								title: '本地桥接执行，结果实时回传',
								text: 'Agent 依据 Skill 调用 sealos-cli 经客户端本地桥接操作当前授权工作区，结果直返会话，删除前必须人工确认',
								tag: '本地安全桥接 · 删除前确认',
							},
						].map((step) => (
							<article
								key={step.number}
								className='flex flex-col rounded-xl border border-zinc-200 bg-zinc-50/50 p-6'
							>
								<span className='text-sm font-semibold text-zinc-400'>{step.number}</span>
								<h3 className='mt-4 text-base font-semibold text-zinc-950'>{step.title}</h3>
								<p className='text-muted-foreground mt-2 text-sm leading-relaxed'>{step.text}</p>
								<p className='mt-auto pt-5 text-xs font-medium text-zinc-600'>{step.tag}</p>
							</article>
						))}
					</div>
				</div>
			</section>

			<section
				aria-labelledby='capabilities-title'
				className='bg-white px-6 py-16 lg:py-24'
			>
				<div className='mx-auto max-w-[1100px]'>
					<SectionHeading
						id='capabilities-title'
						title='把上线之后的事情也交给 Agent'
						description='不只是部署一次，数据库、存储、日志、更新与资源管理，都在同一条工作流里'
						align='center'
					/>
					<div className='mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
						{SKILLS_CAPABILITIES.map((capability) => {
							const CapabilityIcon = capabilityIcons[capability.icon];
							return (
								<article
									key={capability.title}
									className='flex flex-col rounded-lg border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400 hover:shadow-xs'
								>
									<span className='flex size-10 items-center justify-center text-zinc-800'>
										<Icon
											src={CapabilityIcon}
											className='size-6'
											aria-hidden
										/>
									</span>
									<h3 className='mt-4 text-[15px] font-semibold'>{capability.title}</h3>
									<p className='text-muted-foreground mt-2 text-sm leading-relaxed'>
										{capability.description}
									</p>
									<div className='text-muted-foreground mt-auto flex items-center gap-1.5 pt-4 text-xs'>
										<Icon
											src={CheckIcon}
											className='size-3.5 text-zinc-700'
											aria-hidden
										/>
										{capability.outcome}
									</div>
								</article>
							);
						})}
					</div>
				</div>
			</section>

			<section
				aria-labelledby='safety-title'
				className='bg-white px-6 py-16 lg:py-24'
			>
				<div className='mx-auto max-w-[1100px]'>
					<div className='flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end'>
						<SectionHeading
							id='safety-title'
							title='能力开放，边界清楚'
							description='外部 Agent 获得的是完整的 Sealos 操作能力，也沿用 Sealos 客户端的授权、确认与安全护栏'
						/>
						<div className='flex shrink-0 items-center gap-3 rounded-xl border border-zinc-200 bg-white p-4'>
							<Icon
								src={FramedPrivateIcon}
								className='size-6 text-zinc-800'
								aria-hidden
							/>
							<div>
								<strong className='block text-sm font-semibold'>删除操作需确认</strong>
								<span className='text-muted-foreground mt-1 block text-xs'>你始终拥有最终决定权</span>
							</div>
						</div>
					</div>
					<div className='mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
						{SKILLS_SAFETY.map((item) => (
							<article
								key={item.number}
								className='rounded-lg border border-zinc-200 bg-white p-5'
							>
								<span className='text-sm font-semibold text-zinc-400'>{item.number}</span>
								<h3 className='mt-4 text-sm font-semibold'>{item.title}</h3>
								<p className='text-muted-foreground mt-2 text-sm leading-relaxed'>{item.description}</p>
							</article>
						))}
					</div>
				</div>
			</section>

			<section
				aria-labelledby='setup-title'
				className='bg-white px-6 py-16 lg:py-24'
			>
				<div className='mx-auto grid max-w-[1100px] items-start gap-12 lg:grid-cols-[0.9fr_1.1fr]'>
					<div>
						<SectionHeading
							id='setup-title'
							title='四步开始'
							description='不需要研究命令，安装、开启，然后像平时一样告诉 Agent 你想做什么'
						/>
						<div className='mt-8 grid gap-5'>
							{SKILLS_SETUP.map((step) => (
								<article
									key={step.number}
									className='grid grid-cols-[32px_minmax(0,1fr)] gap-3'
								>
									<span className='pt-0.5 text-sm font-semibold text-zinc-400'>{step.number}</span>
									<div>
										<h3 className='text-[15px] font-semibold'>{step.title}</h3>
										<p className='text-muted-foreground mt-1.5 text-sm leading-relaxed'>
											{step.description}
										</p>
									</div>
								</article>
							))}
						</div>
						<Link
							href={SKILLS_DOWNLOADS_HREF}
							className={cn(downloadButtonClassName, 'mt-7')}
							data-track='cta_click'
							data-track-label='skills_setup_download'
						>
							下载 Sealos 客户端
							<Icon
								src={ArrowUpRightIcon}
								className='size-4'
								aria-hidden
							/>
						</Link>
					</div>

					<div
						id='faq'
						className='scroll-mt-20 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50'
					>
						<div className='flex items-center gap-2 border-b border-hairline bg-white px-5 py-4'>
							<h3 className='text-[15px] font-semibold'>常见问题</h3>
						</div>
						{SKILLS_FAQS.map((faq, index) => (
							<details
								key={faq.question}
								className='group border-b border-hairline last:border-b-0'
								open={index === 0}
							>
								<summary className='flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium transition-colors hover:bg-white [&::-webkit-details-marker]:hidden'>
									<span>{faq.question}</span>
									<Icon
										src={ChevronDownIcon}
										className='size-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-180'
										aria-hidden
									/>
								</summary>
								<p className='text-muted-foreground px-5 pb-5 text-sm leading-relaxed'>{faq.answer}</p>
							</details>
						))}
					</div>
				</div>
			</section>

			<section className='bg-zinc-100 px-6 py-12'>
				<div className='mx-auto flex max-w-[1100px] flex-col items-start justify-between gap-10 lg:flex-row lg:items-end'>
					<div>
						<h2 className='text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl lg:text-4xl'>
							你的下一个应用，从一句话开始
						</h2>
						<p className='text-muted-foreground mt-3 text-[15px] leading-relaxed'>
							安装 Sealos 客户端，让你已有的 Agent 拥有部署与运维云端应用的能力
						</p>
					</div>
					<div className='flex w-full flex-col items-start gap-2.5 sm:w-auto'>
						<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center'>
							<Link
								href={SKILLS_DOWNLOADS_HREF}
								className={downloadButtonClassName}
								data-track='cta_click'
								data-track-label='skills_bottom_download'
							>
								免费下载 Sealos 客户端
								<Icon
									src={ArrowUpRightIcon}
									className='size-4'
									aria-hidden
								/>
							</Link>
							<CopyPromptButton prompt='把这个项目部署到 Sealos，并给我访问地址' />
						</div>
						<p className='text-muted-foreground text-xs'>支持 macOS 与 Windows · 云资源按量计费</p>
					</div>
				</div>
			</section>
		</div>
	);
}
