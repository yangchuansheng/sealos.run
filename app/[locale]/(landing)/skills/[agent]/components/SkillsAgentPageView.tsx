import { ArrowUpRightIcon, CheckIcon, ChevronDownIcon, FramedPrivateIcon } from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import {
	getSkillsAgentPath,
	getSkillsDownloadHref,
	SKILLS_HUB_PATH,
	type SkillsAgentEntry,
} from '@/libs/skills/agents';
import { AgentMark } from '../../components/AgentMark';
import { CopyPromptButton } from '../../components/CopyPromptButton';
import { AgentScenarioPromptsCard } from '../../components/SkillsClientDemo';
import { SKILLS_SAFETY } from '../../utils/skills.config';

const downloadButtonClassName =
	'bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]';

export function SkillsAgentPageView({
	entry,
	relatedAgents,
}: {
	entry: SkillsAgentEntry;
	relatedAgents: ReadonlyArray<SkillsAgentEntry>;
}) {
	const currentPath = getSkillsAgentPath(entry.slug);
	const downloadHref = getSkillsDownloadHref(currentPath);
	const primaryPrompt = entry.prompts[0]?.prompt ?? '把这个项目部署到 Sealos，并给我访问地址';

	return (
		<div className='w-full bg-white text-[#171717]'>
			<section
				aria-labelledby='agent-skills-title'
				className='relative isolate overflow-hidden px-5 pt-8 pb-14 sm:px-8 sm:pt-10 lg:pt-12 lg:pb-16'
			>
				<div
					aria-hidden='true'
					className='pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.04)_1px,transparent_1px)] bg-[size:58px_58px] bg-top [mask-image:linear-gradient(to_bottom,#000_55%,transparent)]'
				/>
				<div className='relative mx-auto flex max-w-[900px] flex-col items-center text-center'>
					<nav
						aria-label='面包屑导航'
						className='mb-5 flex items-center gap-2 text-xs text-zinc-500'
					>
						<Link
							href={SKILLS_HUB_PATH}
							className='transition-colors hover:text-zinc-900'
						>
							Sealos Skills
						</Link>
						<span aria-hidden='true'>/</span>
						<span className='font-medium text-zinc-900'>{entry.name}</span>
					</nav>

					<div className='inline-flex items-center gap-2 rounded-full border border-zinc-200/85 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
						<span
							aria-hidden='true'
							className='size-1.5 rounded-full bg-zinc-900'
						/>
						{entry.category} · {entry.integrationBadge}
					</div>

					<div className='mt-5 flex items-center gap-3'>
						<AgentMark agent={entry} />
						<span className='text-sm font-medium text-zinc-600'>× Sealos Skills</span>
					</div>

					<h1
						id='agent-skills-title'
						className='mt-4 max-w-[860px] text-[32px] leading-[1.15] font-semibold tracking-[-0.025em] text-balance sm:text-[44px] lg:text-[50px]'
					>
						{entry.hero.headline}
					</h1>
					<p className='text-muted-foreground mt-4 max-w-[700px] text-[15.5px] leading-relaxed text-balance sm:text-[17px]'>
						{entry.hero.lead}
					</p>

					<div className='mt-7 flex flex-wrap items-center justify-center gap-3'>
						<Link
							href={downloadHref}
							className={downloadButtonClassName}
							data-track='cta_click'
							data-track-label={`skills_${entry.slug}_download`}
						>
							下载 Sealos 客户端
							<Icon
								src={ArrowUpRightIcon}
								className='size-4'
								aria-hidden
							/>
						</Link>
						<LandingOutlineButton
							href='#agent-setup'
							borderStyle='dashed'
							showIcon={false}
							className='px-5 text-sm font-medium'
							data-track='cta_click'
							data-track-label={`skills_${entry.slug}_setup`}
						>
							查看接入步骤
						</LandingOutlineButton>
					</div>

					<ul className='mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500'>
						{entry.hero.highlights.map((highlight) => (
							<li
								key={highlight}
								className='inline-flex items-center gap-1.5'
							>
								<Icon
									src={CheckIcon}
									className='size-3.5 text-zinc-700'
									aria-hidden
								/>
								{highlight}
							</li>
						))}
					</ul>
				</div>
			</section>

			<section
				id='agent-setup'
				aria-labelledby='agent-setup-title'
				className='scroll-mt-20 bg-white px-6 py-16 lg:py-20'
			>
				<div className='mx-auto grid max-w-[1100px] items-start gap-12 lg:grid-cols-[0.95fr_1.05fr]'>
					<div>
						<h2
							id='agent-setup-title'
							className='text-foreground text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-4xl'
						>
							如何在 {entry.name} 中启用 Sealos Skills
						</h2>
						<p className='text-muted-foreground mt-4 text-[15px] leading-relaxed sm:text-base'>
							{entry.setup.summary}
						</p>
						<div className='mt-8 grid gap-5'>
							{entry.setup.steps.map((step) => (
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
						<p className='mt-6 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-600'>
							验证方法：{entry.setup.verifyTip}
						</p>
					</div>

					<AgentScenarioPromptsCard agentName={entry.name} />
				</div>
			</section>

			<section
				aria-labelledby='agent-prompts-title'
				className='bg-white px-6 py-16 lg:py-20'
			>
				<div className='mx-auto max-w-[1100px]'>
					<div className='mx-auto max-w-[760px] text-center'>
						<h2
							id='agent-prompts-title'
							className='text-foreground text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-4xl'
						>
							{entry.name} 常用部署与运维提示词
						</h2>
						<p className='text-muted-foreground mt-4 text-[15px] leading-relaxed sm:text-base'>
							复制任意提示词发送给 {entry.name}，即可通过 sealos-cli 完成部署、建库或线上排障
						</p>
					</div>
					<div className='mt-8 grid gap-4 md:grid-cols-3'>
						{entry.prompts.map((item) => (
							<article
								key={item.title}
								className='flex flex-col rounded-lg border border-zinc-200 bg-white p-5'
							>
								<h3 className='text-[15px] font-semibold'>{item.title}</h3>
								<p className='mt-3 rounded-lg border border-zinc-200/80 bg-zinc-50 p-3 text-sm leading-relaxed text-zinc-800'>
									「{item.prompt}」
								</p>
								<p className='text-muted-foreground mt-3 text-xs leading-relaxed'>{item.outcome}</p>
								<div className='mt-auto pt-4'>
									<CopyPromptButton prompt={item.prompt} />
								</div>
							</article>
						))}
					</div>
				</div>
			</section>

			<section
				aria-labelledby='agent-safety-title'
				className='bg-white px-6 py-16 lg:py-20'
			>
				<div className='mx-auto max-w-[1100px]'>
					<div className='flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end'>
						<div className='max-w-[760px]'>
							<h2
								id='agent-safety-title'
								className='text-foreground text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-4xl'
							>
								能力开放，安全边界清楚
							</h2>
							<p className='text-muted-foreground mt-4 text-[15px] leading-relaxed sm:text-base'>
								{entry.name} 获得完整的 Sealos 操作能力，同时沿用 Sealos 客户端的授权、确认与脱敏护栏
							</p>
						</div>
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
				aria-labelledby='agent-faq-title'
				className='bg-white px-6 py-16 lg:py-20'
			>
				<div className='mx-auto grid max-w-[1100px] items-start gap-12 lg:grid-cols-[1.05fr_0.95fr]'>
					<div className='overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50'>
						<div className='flex items-center gap-2 border-b border-hairline bg-white px-5 py-4'>
							<h2
								id='agent-faq-title'
								className='text-[15px] font-semibold'
							>
								{entry.name} 接入常见问题
							</h2>
						</div>
						{entry.faqs.map((faq, index) => (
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

					<div>
						<h2 className='text-foreground text-2xl leading-tight font-semibold tracking-tight'>
							查看其他兼容 Agent 接入指南
						</h2>
						<p className='text-muted-foreground mt-3 text-sm leading-relaxed'>
							同一份 Sealos Skill 与 sealos-cli 支持多款主流编码 Agent，点击查看对应配置说明
						</p>
						<div className='mt-6 grid gap-3 sm:grid-cols-2'>
							{relatedAgents.map((agent) => (
								<Link
									key={agent.slug}
									href={getSkillsAgentPath(agent.slug)}
									className='group flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-3.5 transition-colors hover:border-zinc-400 hover:shadow-xs'
								>
									<AgentMark agent={agent} />
									<div className='min-w-0'>
										<span className='block text-sm font-semibold'>{agent.name}</span>
										<span className='text-muted-foreground mt-0.5 block truncate text-xs'>
											{agent.shortDescription}
										</span>
									</div>
								</Link>
							))}
						</div>
						<Link
							href={SKILLS_HUB_PATH}
							className='mt-5 inline-flex items-center gap-1 text-sm font-medium text-zinc-900 hover:underline'
						>
							返回 Sealos Skills 总览 →
						</Link>
					</div>
				</div>
			</section>

			<section className='bg-zinc-100 px-6 py-12'>
				<div className='mx-auto flex max-w-[1100px] flex-col items-start justify-between gap-10 lg:flex-row lg:items-end'>
					<div>
						<h2 className='text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl lg:text-4xl'>
							马上让 {entry.name} 接上 Sealos
						</h2>
						<p className='text-muted-foreground mt-3 text-[15px] leading-relaxed'>
							安装 Sealos 客户端，无需配置 MCP，直接用自然语言部署和运维云端应用
						</p>
					</div>
					<div className='flex w-full flex-col items-start gap-2.5 sm:w-auto'>
						<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center'>
							<Link
								href={downloadHref}
								className={downloadButtonClassName}
								data-track='cta_click'
								data-track-label={`skills_${entry.slug}_bottom_download`}
							>
								免费下载 Sealos 客户端
								<Icon
									src={ArrowUpRightIcon}
									className='size-4'
									aria-hidden
								/>
							</Link>
							<CopyPromptButton prompt={primaryPrompt} />
						</div>
						<p className='text-muted-foreground text-xs'>支持 macOS 与 Windows · 云资源按量计费</p>
					</div>
				</div>
			</section>
		</div>
	);
}
