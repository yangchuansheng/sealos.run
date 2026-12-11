'use client';

import React from 'react';
import { CopyIcon } from '@/app/[locale]/(landing)/use-cases/deepseek-harness/components/CopyIcon';
import { copyToClipboard } from '@/app/[locale]/(landing)/use-cases/deepseek-harness/utils/clipboard';
import { CheckIcon, Number01Icon, Number02Icon, Number03Icon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { dispatchAcquisitionEvent } from '@/libs/utils/acquisition-events';
import { cn } from '@/libs/utils/styling';
import type { MigrationStepItem, ZeaburTopologyId, ZeaburTopologyPrompt } from '../utils/migration.config';

const ZEABUR_MIGRATION_DOWNLOADS_HREF = '/downloads?from=/use-cases/migrate-from-zeabur';

const STEP_ICON_MAP = {
	'01': Number01Icon,
	'02': Number02Icon,
	'03': Number03Icon,
} as const;

type CopyState =
	| { status: 'idle' }
	| { status: 'copied'; topologyId: ZeaburTopologyId }
	| { status: 'failed'; topologyId: ZeaburTopologyId };

export interface PromptGuideSectionProps {
	topologies: readonly ZeaburTopologyPrompt[];
	steps: readonly MigrationStepItem[];
}

export function PromptGuideSection({ topologies, steps }: PromptGuideSectionProps) {
	const [topologyId, setTopologyId] = React.useState<ZeaburTopologyId>(topologies[0]?.id ?? 'shared');
	const [copyState, setCopyState] = React.useState<CopyState>({ status: 'idle' });
	const copySeqRef = React.useRef(0);
	const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(resetTimer.current), []);

	const activeTopology = topologies.find((item) => item.id === topologyId) ?? topologies[0];
	if (!activeTopology) return null;

	const isCopied = copyState.status === 'copied' && copyState.topologyId === activeTopology.id;
	const isFailed = copyState.status === 'failed' && copyState.topologyId === activeTopology.id;

	const handleSelectTopology = (nextId: ZeaburTopologyId) => {
		copySeqRef.current += 1;
		clearTimeout(resetTimer.current);
		setTopologyId(nextId);
		setCopyState({ status: 'idle' });
	};

	const handleCopy = async () => {
		const seq = ++copySeqRef.current;
		const targetId = activeTopology.id;
		const ok = await copyToClipboard(activeTopology.prompt);
		if (seq !== copySeqRef.current) return;

		clearTimeout(resetTimer.current);
		if (!ok) {
			setCopyState({ status: 'failed', topologyId: targetId });
			resetTimer.current = setTimeout(() => {
				setCopyState((prev) =>
					prev.status === 'failed' && prev.topologyId === targetId ? { status: 'idle' } : prev,
				);
			}, 3500);
			return;
		}

		setCopyState({ status: 'copied', topologyId: targetId });
		dispatchAcquisitionEvent('migration_prompt_copy', { deployment_type: targetId });
		resetTimer.current = setTimeout(() => {
			setCopyState((prev) =>
				prev.status === 'copied' && prev.topologyId === targetId ? { status: 'idle' } : prev,
			);
		}, 2200);
	};

	return (
		<section
			id='migration-prompt'
			className='scroll-mt-20 border-t border-zinc-200/70 bg-white py-20 lg:py-24'
		>
			<div className='mx-auto max-w-[1100px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2 className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'>
						复制一句 Prompt，3 步平滑迁入
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
						按你的 Zeabur 部署形态选好对应指令，粘贴到 Sealos 对话框即可自动盘点与迁移。
					</p>
				</div>

				{/* Official Charcoal Pill Selector */}
				<fieldset className='m-0 mt-9 flex flex-wrap items-center justify-center gap-2 border-0 p-0'>
					<legend className='sr-only'>选择你的 Zeabur 部署形态</legend>
					{topologies.map((item) => {
						const active = item.id === activeTopology.id;
						return (
							<button
								key={item.id}
								type='button'
								aria-pressed={active}
								onClick={() => handleSelectTopology(item.id)}
								className={cn(
									'cursor-pointer rounded-full border px-4 py-1.5 text-sm font-medium transition-all duration-150',
									active
										? 'border-[#171717] bg-[#171717] text-white shadow-[0_2px_8px_-2px_rgba(0,0,0,0.22)]'
										: 'border-zinc-200/80 bg-[#fafafa] text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100/80 hover:text-zinc-900',
								)}
							>
								{item.label}
							</button>
						);
					})}
				</fieldset>

				{/* Standalone Centered Prompt Card */}
				<div className='mx-auto mt-6 max-w-[880px] rounded-2xl border border-zinc-200/80 bg-[#fafafa] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-7'>
					<div className='flex flex-wrap items-center justify-between gap-3'>
						<div className='flex flex-wrap items-center gap-2.5'>
							<span className='inline-flex items-center gap-1.5 rounded-full border border-zinc-200/85 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700'>
								<span
									aria-hidden='true'
									className='bg-brand size-1.5 rounded-full'
								/>
								<span>{activeTopology.label}</span>
							</span>
							<span className='text-[13px] text-zinc-500'>{activeTopology.hint}</span>
						</div>

						<button
							type='button'
							onClick={handleCopy}
							aria-label={
								isCopied
									? '已复制迁移 Prompt'
									: isFailed
										? '复制失败，请手动选中上方 Prompt 复制'
										: `复制${activeTopology.label}迁移 Prompt`
							}
							className={cn(
								'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-medium whitespace-nowrap text-white transition-colors',
								isCopied
									? 'bg-emerald-600 hover:bg-emerald-600'
									: isFailed
										? 'bg-amber-600 hover:bg-amber-700'
										: 'bg-[#171717] hover:bg-black active:bg-black',
							)}
						>
							{isCopied ? (
								<Icon
									src={CheckIcon}
									className='size-3.5'
									aria-hidden
								/>
							) : (
								<CopyIcon className='size-3.5' />
							)}
							<span aria-live='polite'>
								{isCopied ? '已复制 Prompt' : isFailed ? '复制失败，请手动选中' : '复制 Prompt'}
							</span>
						</button>
					</div>

					<p className='mt-4 rounded-xl border border-zinc-200/90 bg-white px-5 py-4.5 text-[14.5px] leading-[1.75] text-zinc-800 select-all sm:text-[15px]'>
						{activeTopology.prompt}
					</p>

					<div className='mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-zinc-500'>
						<span className='inline-flex items-center gap-1.5'>
							<svg
								aria-hidden='true'
								viewBox='0 0 24 24'
								width='14'
								height='14'
								fill='none'
								stroke='#005bff'
								strokeWidth='1.8'
								strokeLinecap='round'
								strokeLinejoin='round'
								className='shrink-0'
							>
								<path d='M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' />
								<path d='m9 12 2 2 4-4' />
							</svg>
							<span>密钥仅存本地 0600 文件，绝不粘贴进聊天 · 每次云端变更前均需你确认</span>
						</span>
						<Link
							href={ZEABUR_MIGRATION_DOWNLOADS_HREF}
							className='group inline-flex items-center gap-1 font-medium text-[#005bff] transition-colors hover:text-[#004ce0]'
						>
							<span>还没有安装 Sealos？前往下载</span>
							<span
								aria-hidden='true'
								className='transition-transform duration-150 group-hover:translate-x-0.5'
							>
								→
							</span>
						</Link>
					</div>
				</div>

				{/* Official 3-Step Dashed Horizontal Stepper */}
				<div className='relative mt-13'>
					<span
						aria-hidden='true'
						className='border-border pointer-events-none absolute top-3.5 right-1/6 left-1/6 hidden border-t border-dashed md:block'
					/>
					<ol
						aria-label='三步平滑迁移流程'
						className='relative grid grid-cols-1 gap-7 md:grid-cols-3 md:gap-0'
					>
						{steps.map((step) => {
							const StepIcon = STEP_ICON_MAP[step.stepNumber];
							return (
								<li
									key={step.stepNumber}
									className='relative flex flex-col items-start text-left md:items-center md:px-6 md:text-center'
								>
									<span className='relative z-10 inline-flex shrink-0 items-center justify-center bg-white md:px-3'>
										<Icon
											src={StepIcon}
											className='text-brand size-7'
											aria-hidden
										/>
									</span>
									<h3 className='text-foreground mt-3 text-base leading-snug font-semibold'>
										{step.title}
									</h3>
									<span className='mt-1 text-xs text-zinc-400 tabular-nums'>{step.duration}</span>
									<p className='mt-2 max-w-[300px] text-[13.5px] leading-relaxed text-zinc-500'>
										{step.summary}
									</p>
								</li>
							);
						})}
					</ol>
				</div>
			</div>
		</section>
	);
}
