'use client';

import Image from 'next/image';
import React from 'react';
import { OpenaiIcon } from '@/assets/aiproxy-models';
import { CheckIcon, CloudDatabaseIcon, CubeIcon, FramedPrivateIcon, RocketIcon, SearchIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { SimpleIcon } from '@/libs/components/ui/simple-icon';
import { cn } from '@/libs/utils/styling';
import { AntigravityIcon, CodebuddyIcon, KimiIcon, QoderIcon, TraeLogoImage, WorkbuddyIcon } from '../assets';

const CLAUDE_ICON_PATH =
	'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z';

const CURSOR_ICON_PATH =
	'M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23';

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
	await navigator.clipboard.writeText(text);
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
					d={CLAUDE_ICON_PATH}
					className='size-4'
				/>
			</span>
		);
	}
	if (id === 'cursor') {
		return (
			<span className='text-zinc-900'>
				<SimpleIcon
					d={CURSOR_ICON_PATH}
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
	const [copyErrorKey, setCopyErrorKey] = React.useState<string | null>(null);
	const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(timeoutRef.current), []);

	const activeAgent = AGENT_OPTIONS.find((item) => item.id === activeAgentId) ?? AGENT_OPTIONS[0];
	const activeScenario = SCENARIOS.find((item) => item.id === activeScenarioId) ?? SCENARIOS[0];

	const handleCopy = async (key: string, text: string) => {
		clearTimeout(timeoutRef.current);
		setCopyErrorKey(null);
		try {
			await copyTextToClipboard(text);
			setCopiedKey(key);
			timeoutRef.current = setTimeout(() => {
				setCopiedKey(null);
				setCopyErrorKey(null);
			}, 2000);
		} catch {
			setCopiedKey(null);
			setCopyErrorKey(key);
			timeoutRef.current = setTimeout(() => setCopyErrorKey(null), 2400);
		}
	};

	return (
		<section
			aria-label='Sealos 客户端外部 Agent 提示词演示'
			className='mx-auto max-w-[1100px]'
		>
			<div className='mb-5 flex justify-center'>
				<fieldset
					aria-label='切换 Agent 示例'
					className='inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-zinc-200/90 bg-zinc-50 p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
				>
					{AGENT_OPTIONS.map((item) => (
						<button
							key={item.id}
							type='button'
							aria-pressed={activeAgentId === item.id}
							onClick={() => {
								setActiveAgentId(item.id);
								setActiveScenarioId(item.defaultScenario);
							}}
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
				</fieldset>
			</div>

			<div className='rounded-3xl border border-zinc-200/80 bg-[#f6f6f7] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.05)] sm:p-5'>
				<div className='grid gap-4 lg:grid-cols-[290px_minmax(0,1fr)]'>
					<fieldset
						aria-label='切换使用场景'
						className='flex flex-col gap-2'
					>
						{SCENARIOS.map((scenario) => {
							const isSelected = activeScenarioId === scenario.id;
							return (
								<button
									key={scenario.id}
									type='button'
									aria-pressed={isSelected}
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
					</fieldset>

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
									const isError = copyErrorKey === itemKey;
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
													<span aria-live='polite'>
														{isError
															? '复制失败，请手动选择'
															: isCopied
																? '已复制'
																: '复制提示词'}
													</span>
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
	const [copyErrorKey, setCopyErrorKey] = React.useState<string | null>(null);
	const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(timeoutRef.current), []);

	const activeScenario = SCENARIOS.find((item) => item.id === activeScenarioId) ?? SCENARIOS[0];

	const handleCopy = async (key: string, text: string) => {
		clearTimeout(timeoutRef.current);
		setCopyErrorKey(null);
		try {
			await copyTextToClipboard(text);
			setCopiedKey(key);
			timeoutRef.current = setTimeout(() => {
				setCopiedKey(null);
				setCopyErrorKey(null);
			}, 2000);
		} catch {
			setCopiedKey(null);
			setCopyErrorKey(key);
			timeoutRef.current = setTimeout(() => setCopyErrorKey(null), 2400);
		}
	};

	return (
		<div className='overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs'>
			<div className='flex items-center justify-between border-b border-hairline bg-zinc-50 px-5 py-3.5'>
				<span className='text-sm font-semibold'>{agentName} 对话示例</span>
				<span className='text-xs text-zinc-500'>点击任意提示词即可复制</span>
			</div>
			<div className='border-b border-hairline bg-zinc-50/50 px-4 py-2.5'>
				<fieldset
					aria-label={`${agentName} 场景提示词`}
					className='flex flex-wrap gap-1.5'
				>
					{SCENARIOS.map((scenario) => {
						const isSelected = activeScenarioId === scenario.id;
						return (
							<button
								key={scenario.id}
								type='button'
								aria-pressed={isSelected}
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
				</fieldset>
			</div>
			<div className='flex min-h-[410px] flex-col justify-between gap-3 p-5'>
				<div className='space-y-3'>
					{activeScenario.prompts.map((item) => {
						const itemKey = `${activeScenario.id}-${item.label}`;
						const isCopied = copiedKey === itemKey;
						const isError = copyErrorKey === itemKey;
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
										<span aria-live='polite'>
											{isError ? '复制失败，请手动选择' : isCopied ? '已复制' : '复制提示词'}
										</span>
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
