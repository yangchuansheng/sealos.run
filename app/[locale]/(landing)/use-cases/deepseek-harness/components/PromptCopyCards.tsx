'use client';

import React from 'react';
import { CheckIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';
import { copyToClipboard } from '../utils/clipboard';
import type { AgentPromptCard } from '../utils/cluster.config';
import { CopyIcon } from './CopyIcon';

type PromptCopyState = { status: 'idle' } | { status: 'copied'; id: string } | { status: 'failed'; id: string };

export function PromptCopyCards({
	prompts,
	heading,
}: {
	prompts: readonly AgentPromptCard[];
	heading?: string;
	activeIndex?: number;
}) {
	const [copyState, setCopyState] = React.useState<PromptCopyState>({ status: 'idle' });
	const copySeqRef = React.useRef(0);
	const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	React.useEffect(() => () => clearTimeout(resetTimer.current), []);

	const handleCopy = async (card: AgentPromptCard) => {
		const seq = ++copySeqRef.current;
		const ok = await copyToClipboard(card.prompt);
		if (seq !== copySeqRef.current) return;

		clearTimeout(resetTimer.current);
		if (!ok) {
			setCopyState({ status: 'failed', id: card.id });
			resetTimer.current = setTimeout(() => {
				setCopyState((prev) => (prev.status === 'failed' && prev.id === card.id ? { status: 'idle' } : prev));
			}, 3500);
			return;
		}

		setCopyState({ status: 'copied', id: card.id });
		resetTimer.current = setTimeout(() => {
			setCopyState((prev) => (prev.status === 'copied' && prev.id === card.id ? { status: 'idle' } : prev));
		}, 2200);
	};

	return (
		<div className='mt-6 w-full'>
			{heading && <h2 className='mb-2.5 text-left text-xs font-medium tracking-wide text-zinc-600'>{heading}</h2>}
			<ul className='grid w-full grid-cols-1 gap-6 md:grid-cols-3 md:gap-8'>
				{prompts.map((item) => {
					const isCopied = copyState.status === 'copied' && copyState.id === item.id;
					const isFailed = copyState.status === 'failed' && copyState.id === item.id;
					return (
						<li
							key={item.id}
							data-prompt-card={item.id}
							className='group flex flex-col border-t border-zinc-200 pt-3.5'
						>
							<button
								type='button'
								data-prompt-copy-btn={item.id}
								onClick={() => handleCopy(item)}
								aria-label={
									isCopied
										? `已复制：${item.title}`
										: isFailed
											? `复制失败，请手动选中复制：${item.title}`
											: `复制指令：${item.title}`
								}
								title={isCopied ? '已复制' : isFailed ? '复制失败，请手动复制' : '点击复制指令'}
								className='focus-visible:outline-brand group/btn flex h-full w-full cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4'
							>
								<span className='flex w-full items-center justify-between gap-3'>
									<h3
										className={cn(
											'text-foreground group-hover/btn:text-brand text-[15px] leading-snug font-semibold transition-colors',
											isCopied && 'text-brand',
											isFailed && 'text-amber-700',
										)}
									>
										{item.title}
									</h3>
									<span
										className={cn(
											'inline-flex shrink-0 items-center justify-center text-zinc-400 opacity-0 transition-all group-hover/btn:text-brand group-hover/btn:opacity-100 group-focus-visible/btn:opacity-100',
											isCopied && 'text-brand opacity-100',
											isFailed && 'text-amber-700 opacity-100',
										)}
									>
										{isCopied ? (
											<Icon
												src={CheckIcon}
												strokeWidth={1.75}
												className='size-4'
												aria-hidden
											/>
										) : isFailed ? (
											<span className='text-xs font-medium'>请手动复制</span>
										) : (
											<CopyIcon className='size-3.5' />
										)}
									</span>
								</span>
								<p className='mt-1.5 text-[13.5px] leading-[1.65] text-pretty text-zinc-600 select-text'>
									{item.prompt}
								</p>
							</button>
							<span
								className='sr-only'
								aria-live='polite'
							>
								{isCopied ? '已复制' : isFailed ? '复制失败，请手动选中上方指令复制' : ''}
							</span>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
