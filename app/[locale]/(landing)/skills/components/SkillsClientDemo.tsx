'use client';

import Image from 'next/image';
import React from 'react';
import { siClaude, siCursor } from 'simple-icons';
import { OpenaiIcon } from '@/assets/aiproxy-models';
import { CheckIcon, CloudDatabaseIcon, CubeIcon, FramedPrivateIcon, RocketIcon, SearchIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { SimpleIcon } from '@/libs/components/ui/simple-icon';
import { cn } from '@/libs/utils/styling';
import { AntigravityIcon, CodebuddyIcon, KimiIcon, QoderIcon, TraeLogoImage, WorkbuddyIcon } from '../assets';

type AgentShowcaseId =
	| 'qoder'
	| 'trae'
	| 'workbuddy'
	| 'codebuddy'
	| 'kimi'
	| 'codex'
	| 'claude'
	| 'cursor'
	| 'antigravity';

type ScenarioId = 'deploy' | 'logs' | 'scale' | 'database' | 'storage';

const AGENT_OPTIONS = [
	{ id: 'qoder', name: 'Qoder', defaultScenario: 'deploy' },
	{ id: 'trae', name: 'Trae', defaultScenario: 'deploy' },
	{ id: 'workbuddy', name: 'WorkBuddy', defaultScenario: 'deploy' },
	{ id: 'codebuddy', name: 'CodeBuddy', defaultScenario: 'database' },
	{ id: 'kimi', name: 'Kimi Code', defaultScenario: 'logs' },
	{ id: 'codex', name: 'Codex', defaultScenario: 'deploy' },
	{ id: 'claude', name: 'Claude Code', defaultScenario: 'logs' },
	{ id: 'cursor', name: 'Cursor', defaultScenario: 'storage' },
	{ id: 'antigravity', name: 'Antigravity', defaultScenario: 'scale' },
] as const;

const SCENARIOS = [
	{
		id: 'deploy',
		title: '一键部署上线',
		subtitle: '识别框架并发布 HTTPS 地址',
		icon: RocketIcon,
		prompts: [
			{
				label: '首次上线',
				text: '把这个项目部署到 Sealos，自动识别启动端口、开启公网 HTTPS 访问，并把最终可访问地址和健康检查状态发给我',
			},
			{
				label: '全栈部署 + 建库',
				text: '把当前全栈仓库部署到 Sealos，顺便创建托管 PostgreSQL 并自动注入内网连接配置，不要在回复中打印明文密码',
			},
			{
				label: '代码更新重发',
				text: '把刚才改好的代码重新构建并滚动发布到 Sealos 现有应用，确认新实例全部就绪且线上无报错',
			},
		],
	},
	{
		id: 'logs',
		title: '查日志与排障',
		subtitle: '定位线上重启或接口报错',
		icon: SearchIcon,
		prompts: [
			{
				label: '定位重启原因',
				text: 'order-api 在 Sealos 一直在重启，帮我拉取最近日志和容器事件，定位根因后给出修复方案并重新发布验证',
			},
			{
				label: '排查接口 500',
				text: '查看 my-app 在 Sealos 最近 200 行运行日志，找出导致接口返回 500 的报错堆栈并对应到项目代码位置',
			},
			{
				label: '巡检工作区状态',
				text: '检查当前 Sealos 工作区里所有应用和数据库的运行状态，把异常实例、重启次数和最近日志摘要整理给我',
			},
		],
	},
	{
		id: 'scale',
		title: '弹性升降配置',
		subtitle: '按需调整 CPU、内存与副本数',
		icon: CubeIcon,
		prompts: [
			{
				label: '大促前扩容',
				text: '活动流量马上到来，把 api-gateway 在 Sealos 升配到 2 核 4G 并扩容到 3 个副本，确认滚动更新平滑完成',
			},
			{
				label: '闲时降配省费',
				text: '测试环境流量已经降下来了，把 staging-web 缩容回 1 核 1G 单副本，确认服务依然正常可访问',
			},
			{
				label: '核对资源规格',
				text: '帮我查看当前工作区各个服务的 CPU、内存配额与副本数，并把高占用服务列出来',
			},
		],
	},
	{
		id: 'database',
		title: '创建托管数据库',
		subtitle: '建库并注入脱敏内网连接',
		icon: CloudDatabaseIcon,
		prompts: [
			{
				label: '创建 PostgreSQL',
				text: '在 Sealos 创建一个托管 PostgreSQL 数据库并把内网连接信息注入当前应用环境变量，不要输出明文密码',
			},
			{
				label: '补充 Redis 缓存',
				text: '给当前项目新增一个 Sealos 托管 Redis 实例，自动配置连接地址并验证应用内网读写连通',
			},
			{
				label: '查看数据库状态',
				text: '检查当前工作区里 pg-main 数据库的运行状态、存储占用与内网连接健康情况',
			},
		],
	},
	{
		id: 'storage',
		title: '配置对象存储',
		subtitle: '创建私有存储桶并验证读写',
		icon: FramedPrivateIcon,
		prompts: [
			{
				label: '私有存储桶',
				text: '在 Sealos 创建一个私有对象存储桶用来存放账单与导出文件，注入访问凭据并验证上传和读取链路',
			},
			{
				label: '静态资源桶',
				text: '创建一个用于存放用户头像和图片的对象存储桶，配置好存储访问参数并帮我更新应用配置',
			},
			{
				label: '校验存储读写',
				text: '检查当前应用关联的对象存储桶权限和连接配置，执行一次最小读写校验并回报结果',
			},
		],
	},
] as const;

async function copyTextToClipboard(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		return;
	} catch {
		const textarea = document.createElement('textarea');
		textarea.value = text;
		textarea.readOnly = true;
		textarea.style.opacity = '0';
		textarea.style.position = 'fixed';
		document.body.append(textarea);
		textarea.select();
		const copied = document.execCommand('copy');
		textarea.remove();
		if (!copied) throw new Error('Clipboard is unavailable');
	}
}

function ShowcaseAgentIcon({ id }: { id: AgentShowcaseId }) {
	if (id === 'trae') {
		return (
			<Image
				src={TraeLogoImage}
				alt=''
				className='size-4 rounded-[3px] object-contain'
			/>
		);
	}
	if (id === 'codex') {
		return (
			<Icon
				src={OpenaiIcon}
				className='size-4'
				aria-hidden
			/>
		);
	}
	if (id === 'claude') {
		return (
			<span style={{ color: '#d77655' }}>
				<SimpleIcon
					d={siClaude.path}
					className='size-4'
				/>
			</span>
		);
	}
	if (id === 'cursor') {
		return (
			<span className='text-zinc-900'>
				<SimpleIcon
					d={siCursor.path}
					className='size-4'
				/>
			</span>
		);
	}
	const iconMap = {
		qoder: QoderIcon,
		workbuddy: WorkbuddyIcon,
		codebuddy: CodebuddyIcon,
		kimi: KimiIcon,
		antigravity: AntigravityIcon,
	} as const;
	return (
		<Icon
			src={iconMap[id]}
			className='size-4'
			aria-hidden
		/>
	);
}

export function SkillsClientDemo() {
	const [activeAgentId, setActiveAgentId] = React.useState<AgentShowcaseId>('qoder');
	const [activeScenarioId, setActiveScenarioId] = React.useState<ScenarioId>('deploy');
	const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
	const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(timeoutRef.current), []);

	const activeAgent = AGENT_OPTIONS.find((item) => item.id === activeAgentId) ?? AGENT_OPTIONS[0];
	const activeScenario = SCENARIOS.find((item) => item.id === activeScenarioId) ?? SCENARIOS[0];

	const handleCopy = async (key: string, text: string) => {
		clearTimeout(timeoutRef.current);
		try {
			await copyTextToClipboard(text);
			setCopiedKey(key);
			timeoutRef.current = setTimeout(() => setCopiedKey(null), 2000);
		} catch {
			setCopiedKey(null);
		}
	};

	return (
		<section
			aria-label='Sealos 客户端外部 Agent 提示词演示'
			className='mx-auto max-w-[1100px]'
		>
			<div className='mb-5 flex justify-center'>
				<div
					role='tablist'
					aria-label='切换 Agent 示例'
					className='inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-zinc-200/90 bg-zinc-50 p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
				>
					{AGENT_OPTIONS.map((item) => (
						<button
							key={item.id}
							type='button'
							role='tab'
							aria-selected={activeAgentId === item.id}
							onClick={() => setActiveAgentId(item.id)}
							className={cn(
								'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all',
								activeAgentId === item.id
									? 'bg-white text-zinc-950 shadow-xs ring-1 ring-zinc-200/90'
									: 'text-zinc-600 hover:text-zinc-950',
							)}
						>
							<ShowcaseAgentIcon id={item.id} />
							<span>{item.name}</span>
						</button>
					))}
				</div>
			</div>

			<div className='rounded-3xl border border-zinc-200/80 bg-[#f6f6f7] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.05)] sm:p-5'>
				<div className='grid gap-4 lg:grid-cols-[290px_minmax(0,1fr)]'>
					<div
						role='tablist'
						aria-label='切换使用场景'
						className='flex flex-col gap-2'
					>
						{SCENARIOS.map((scenario) => {
							const isSelected = activeScenarioId === scenario.id;
							return (
								<button
									key={scenario.id}
									type='button'
									role='tab'
									aria-selected={isSelected}
									onClick={() => setActiveScenarioId(scenario.id)}
									className={cn(
										'flex cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all',
										isSelected
											? 'border-zinc-300 bg-white text-zinc-950 shadow-xs'
											: 'border-transparent bg-transparent text-zinc-600 hover:border-zinc-200/80 hover:bg-white/70 hover:text-zinc-950',
									)}
								>
									<span
										className={cn(
											'flex size-8 shrink-0 items-center justify-center rounded-xl border transition-colors',
											isSelected
												? 'border-zinc-900 bg-[#171717] text-white'
												: 'border-zinc-200 bg-white text-zinc-600',
										)}
									>
										<Icon
											src={scenario.icon}
											className='size-4'
											aria-hidden
										/>
									</span>
									<div className='min-w-0'>
										<p className='text-sm font-semibold'>{scenario.title}</p>
										<p className='mt-0.5 truncate text-xs text-zinc-500'>{scenario.subtitle}</p>
									</div>
								</button>
							);
						})}
					</div>

					<div className='flex flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-xs lg:min-h-[468px]'>
						<div className='flex items-center justify-between border-b border-zinc-200/80 bg-zinc-50/80 px-5 py-3.5'>
							<div className='flex items-center gap-2.5'>
								<span className='flex size-7 items-center justify-center rounded-lg border border-zinc-200 bg-white'>
									<ShowcaseAgentIcon id={activeAgent.id} />
								</span>
								<div className='flex items-center gap-2'>
									<p className='text-xs font-semibold text-zinc-950'>{activeAgent.name}</p>
									<span className='rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-600'>
										{activeScenario.title}
									</span>
								</div>
							</div>
							<span className='inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700'>
								<span className='size-1.5 rounded-full bg-emerald-600' />
								Sealos Skill 已就绪
							</span>
						</div>

						<div className='flex flex-1 flex-col justify-between gap-5 p-5 sm:p-6'>
							<div className='space-y-3'>
								{activeScenario.prompts.map((item) => {
									const itemKey = `${activeScenario.id}-${item.label}`;
									const isCopied = copiedKey === itemKey;
									return (
										<button
											key={itemKey}
											type='button'
											onClick={() => handleCopy(itemKey, item.text)}
											className='group flex min-h-[104px] w-full cursor-pointer flex-col justify-between gap-2 rounded-2xl border border-zinc-200/90 bg-zinc-50/70 p-4 text-left transition-all hover:border-zinc-400 hover:bg-white hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
										>
											<div className='flex items-center justify-between gap-3'>
												<span className='text-xs font-semibold text-zinc-900'>
													{item.label}
												</span>
												<span
													className={cn(
														'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
														isCopied
															? 'border-emerald-200 bg-emerald-50 text-emerald-700'
															: 'border-zinc-200 bg-white text-zinc-600 group-hover:border-zinc-900 group-hover:bg-[#171717] group-hover:text-white',
													)}
												>
													{isCopied && (
														<Icon
															src={CheckIcon}
															className='size-3'
															aria-hidden
														/>
													)}
													<span aria-live='polite'>{isCopied ? '已复制' : '复制提示词'}</span>
												</span>
											</div>
											<p className='text-sm leading-relaxed text-zinc-700'>{item.text}</p>
										</button>
									);
								})}
							</div>

							<div className='flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3.5 text-xs text-zinc-500'>
								<span>点击任意提示词即可复制，粘贴到 {activeAgent.name} 直接运行</span>
								<span>无需配置 MCP · 删除前需确认</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

export function AgentScenarioPromptsCard({ agentName }: { agentName: string }) {
	const [activeScenarioId, setActiveScenarioId] = React.useState<ScenarioId>('deploy');
	const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
	const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(timeoutRef.current), []);

	const activeScenario = SCENARIOS.find((item) => item.id === activeScenarioId) ?? SCENARIOS[0];

	const handleCopy = async (key: string, text: string) => {
		clearTimeout(timeoutRef.current);
		try {
			await copyTextToClipboard(text);
			setCopiedKey(key);
			timeoutRef.current = setTimeout(() => setCopiedKey(null), 2000);
		} catch {
			setCopiedKey(null);
		}
	};

	return (
		<div className='overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs'>
			<div className='flex items-center justify-between border-b border-hairline bg-zinc-50 px-5 py-3.5'>
				<span className='text-sm font-semibold'>{agentName} 对话示例</span>
				<span className='text-xs text-zinc-500'>点击任意提示词即可复制</span>
			</div>
			<div className='border-b border-hairline bg-zinc-50/50 px-4 py-2.5'>
				<div
					role='tablist'
					aria-label={`${agentName} 场景提示词`}
					className='flex flex-wrap gap-1.5'
				>
					{SCENARIOS.map((scenario) => {
						const isSelected = activeScenarioId === scenario.id;
						return (
							<button
								key={scenario.id}
								type='button'
								role='tab'
								aria-selected={isSelected}
								onClick={() => setActiveScenarioId(scenario.id)}
								className={cn(
									'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
									isSelected
										? 'border-zinc-900 bg-[#171717] text-white'
										: 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-950',
								)}
							>
								<Icon
									src={scenario.icon}
									className='size-3.5'
									aria-hidden
								/>
								<span>{scenario.title}</span>
							</button>
						);
					})}
				</div>
			</div>
			<div className='flex min-h-[410px] flex-col justify-between gap-3 p-5'>
				<div className='space-y-3'>
					{activeScenario.prompts.map((item) => {
						const itemKey = `${activeScenario.id}-${item.label}`;
						const isCopied = copiedKey === itemKey;
						return (
							<button
								key={itemKey}
								type='button'
								onClick={() => handleCopy(itemKey, item.text)}
								className='group flex min-h-[104px] w-full cursor-pointer flex-col justify-between gap-2 rounded-xl border border-zinc-200/90 bg-zinc-50/70 p-3.5 text-left transition-all hover:border-zinc-400 hover:bg-white hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
							>
								<div className='flex items-center justify-between gap-3'>
									<span className='text-xs font-semibold text-zinc-900'>{item.label}</span>
									<span
										className={cn(
											'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
											isCopied
												? 'border-emerald-200 bg-emerald-50 text-emerald-700'
												: 'border-zinc-200 bg-white text-zinc-600 group-hover:border-zinc-900 group-hover:bg-[#171717] group-hover:text-white',
										)}
									>
										{isCopied && (
											<Icon
												src={CheckIcon}
												className='size-3'
												aria-hidden
											/>
										)}
										<span aria-live='polite'>{isCopied ? '已复制' : '复制提示词'}</span>
									</span>
								</div>
								<p className='text-sm leading-relaxed text-zinc-700'>{item.text}</p>
							</button>
						);
					})}
				</div>
				<p className='pt-1 text-xs text-zinc-500'>粘贴到 {agentName} 对话框即可直接运行，无需配置 MCP</p>
			</div>
		</div>
	);
}
