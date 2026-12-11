'use client';

import React from 'react';
import { cn } from '@/libs/utils/styling';

export interface TopicChecklistClientProps {
	title: string;
	subtitle: string;
	items: readonly string[];
}

export function TopicChecklistClient({ title, subtitle, items }: TopicChecklistClientProps) {
	const [checkedIndices, setCheckedIndices] = React.useState<ReadonlySet<number>>(() => new Set());
	const firstCheckboxRef = React.useRef<HTMLInputElement | null>(null);
	const totalCount = items.length;
	const completedCount = checkedIndices.size;
	const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

	const toggleItem = (index: number) => {
		setCheckedIndices((prev) => {
			const next = new Set(prev);
			if (next.has(index)) {
				next.delete(index);
			} else {
				next.add(index);
			}
			return next;
		});
	};

	const resetAll = () => {
		setCheckedIndices(new Set());
		firstCheckboxRef.current?.focus();
	};

	return (
		<section
			id='checklist'
			aria-labelledby='topic-checklist-heading'
			className='scroll-mt-20 border-t border-zinc-200/70 bg-white py-16 lg:py-22'
		>
			<div className='mx-auto max-w-[920px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2
						id='topic-checklist-heading'
						className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[34px]'
					>
						{title}
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>{subtitle}</p>
				</div>

				<div className='mt-10 rounded-2xl border border-zinc-200/85 bg-[#fafafa]/70 p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] sm:p-7'>
					<div className='flex flex-wrap items-center justify-between gap-3'>
						<output
							aria-live='polite'
							aria-atomic='true'
							className='flex items-center gap-2.5'
						>
							<span className='text-foreground text-sm font-semibold tabular-nums'>
								已完成 {completedCount} / {totalCount} 项
							</span>
							{completedCount === totalCount && totalCount > 0 && (
								<span className='rounded-full bg-[#005bff]/10 px-2.5 py-0.5 text-xs font-medium text-[#005bff]'>
									全部就绪
								</span>
							)}
						</output>

						{completedCount > 0 && (
							<button
								type='button'
								onClick={resetAll}
								className='focus-visible:outline-brand text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2'
							>
								重置勾选
							</button>
						)}
					</div>

					<div
						role='progressbar'
						aria-label='验收进度'
						aria-valuemin={0}
						aria-valuemax={totalCount}
						aria-valuenow={completedCount}
						aria-valuetext={`已完成 ${completedCount} / ${totalCount} 项（${progressPercent}%）`}
						className='mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200/80'
					>
						<div
							className='h-full rounded-full bg-[#005bff] transition-[width] duration-200'
							style={{ width: `${progressPercent}%` }}
						/>
					</div>

					<ul className='mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2'>
						{items.map((item, index) => {
							const isChecked = checkedIndices.has(index);
							return (
								<li key={item}>
									<label
										className={cn(
											'focus-within:outline-brand flex w-full cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-sm leading-relaxed transition-all focus-within:outline-2 focus-within:outline-offset-2',
											isChecked
												? 'border-[#005bff]/35 bg-[#f5f8ff] text-zinc-900'
												: 'border-zinc-200/85 bg-white text-zinc-700 hover:border-zinc-300',
										)}
									>
										<input
											ref={index === 0 ? firstCheckboxRef : undefined}
											type='checkbox'
											checked={isChecked}
											onChange={() => toggleItem(index)}
											className='sr-only'
										/>
										<span
											aria-hidden='true'
											className={cn(
												'mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors',
												isChecked
													? 'border-[#005bff] bg-[#171717] text-white'
													: 'border-zinc-300 bg-white text-transparent',
											)}
										>
											<svg
												aria-hidden='true'
												viewBox='0 0 12 12'
												width='12'
												height='12'
												fill='none'
												stroke='currentColor'
												strokeWidth='2'
												strokeLinecap='round'
												strokeLinejoin='round'
											>
												<path d='M2.5 6.2 5 8.7 9.5 3.5' />
											</svg>
										</span>
										<span className={cn('min-w-0 flex-1', isChecked && 'text-zinc-900')}>
											{item}
										</span>
									</label>
								</li>
							);
						})}
					</ul>
				</div>
			</div>
		</section>
	);
}
