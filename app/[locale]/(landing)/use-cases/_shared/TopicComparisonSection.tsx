import { ArrowUpRightIcon, CheckIcon, FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import type { TopicActionLink, TopicComparisonConfig } from './types';

function ComparisonAction({ action, variant }: { action: TopicActionLink; variant: 'primary' | 'secondary' }) {
	const isExternal = action.external ?? /^https?:\/\//i.test(action.href);
	const isHash = action.href.startsWith('#');
	const className =
		variant === 'primary'
			? 'group inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#171717] px-5 text-sm font-medium text-white transition-colors hover:bg-black active:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			: 'group inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-zinc-300/90 bg-white px-5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]';

	const trackProps = {
		'data-track': action.trackEvent,
		'data-track-label': action.trackLabel,
		'data-template-slug': action.templateSlug,
	};

	if (isExternal) {
		return (
			<a
				href={action.href}
				target='_blank'
				rel='noopener noreferrer'
				className={className}
				{...trackProps}
			>
				<span>{action.label}</span>
				<Icon
					src={ArrowUpRightIcon}
					className='size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
					aria-hidden
				/>
			</a>
		);
	}

	if (isHash) {
		return (
			<a
				href={action.href}
				className={className}
				{...trackProps}
			>
				<span>{action.label}</span>
			</a>
		);
	}

	return (
		<Link
			href={action.href}
			className={className}
			{...trackProps}
		>
			<span>{action.label}</span>
			<Icon
				src={FlatArrowRightIcon}
				className='size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5'
				aria-hidden
			/>
		</Link>
	);
}

export interface TopicComparisonSectionProps {
	config: TopicComparisonConfig;
}

export function TopicComparisonSection({ config }: TopicComparisonSectionProps) {
	const sectionId = config.id ?? 'comparison';
	const headingId = `${sectionId}-heading`;

	return (
		<section
			id={sectionId}
			aria-labelledby={headingId}
			className='scroll-mt-20 border-t border-zinc-200/70 bg-[#fafafa] py-16 lg:py-22'
		>
			<div className='mx-auto max-w-[1140px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2
						id={headingId}
						className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[34px]'
					>
						{config.heading}
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>{config.subtitle}</p>
				</div>

				{config.cards && config.cards.length > 0 && (
					<div className='mt-10 grid grid-cols-1 gap-5 md:grid-cols-2'>
						{config.cards.map((card) => (
							<article
								key={card.id}
								className={cn(
									'flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]',
									card.highlighted
										? 'border-[#005bff]/35 ring-1 ring-[#005bff]/10'
										: 'border-zinc-200/85',
								)}
							>
								<div>
									<div className='flex flex-wrap items-center justify-between gap-2'>
										<h3 className='text-foreground text-xl font-semibold tracking-tight'>
											{card.title}
										</h3>
										<span
											className={cn(
												'rounded-full px-2.5 py-0.5 text-xs font-medium',
												card.highlighted
													? 'bg-[#005bff]/10 text-[#005bff]'
													: 'bg-zinc-100 text-zinc-600',
											)}
										>
											{card.badge}
										</span>
									</div>
									<p className='mt-2 font-mono text-xs font-medium text-[#005bff]'>
										{card.architecture}
									</p>
									<p className='mt-3 text-sm leading-[1.7] text-zinc-600'>{card.summary}</p>
								</div>

								<div className='mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center'>
									<ComparisonAction
										action={card.primaryCta}
										variant='primary'
									/>
									<ComparisonAction
										action={card.secondaryCta}
										variant='secondary'
									/>
								</div>
							</article>
						))}
					</div>
				)}

				<figure
					// biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable data table container requires keyboard focusability per WCAG
					tabIndex={0}
					aria-label={config.table.caption}
					className='mt-8 w-full overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03),0_10px_28px_-18px_rgba(0,0,0,0.08)]'
				>
					<table className='w-full min-w-[640px] border-collapse text-left text-sm sm:text-[14.5px]'>
						<caption className='sr-only'>{config.table.caption}</caption>
						<thead>
							<tr className='border-b border-zinc-200/80 text-sm font-semibold'>
								<th
									scope='col'
									className='w-[18%] bg-[#fafafa] px-5 py-4 text-xs font-medium text-zinc-500'
								>
									{config.table.dimensionHeader}
								</th>
								{config.table.columns.map((column, colIdx) => (
									<th
										key={column.label}
										scope='col'
										className={cn(
											'relative px-5 py-4 font-semibold',
											column.highlighted
												? 'border-x border-[#005bff]/15 bg-[#f5f8ff] text-[#005bff]'
												: 'bg-[#fafafa] text-zinc-800',
											!column.highlighted &&
												colIdx < config.table.columns.length - 1 &&
												'border-r border-zinc-200/60',
										)}
									>
										{column.highlighted && (
											<span
												aria-hidden='true'
												className='absolute inset-x-0 top-0 h-0.5 bg-[#005bff]'
											/>
										)}
										<span className='inline-flex flex-wrap items-center gap-2'>
											<span>{column.label}</span>
											{column.badge && (
												<span className='rounded-full bg-[#005bff]/10 px-2 py-0.5 text-[11px] font-medium text-[#005bff]'>
													{column.badge}
												</span>
											)}
										</span>
									</th>
								))}
							</tr>
						</thead>
						<tbody className='divide-y divide-zinc-200/70'>
							{config.table.rows.map((row) => (
								<tr
									key={row.dimension}
									className='transition-colors hover:bg-zinc-50/60'
								>
									<th
										scope='row'
										className='px-5 py-4 align-top font-medium text-zinc-700'
									>
										{row.dimension}
									</th>
									{row.cells.map((cell, colIdx) => {
										const column = config.table.columns[colIdx];
										const isHighlighted = column?.highlighted === true;
										const cellText = typeof cell === 'string' ? cell : cell.text;
										const cellTone =
											typeof cell === 'string' ? 'positive' : (cell.tone ?? 'positive');
										const showCheckIcon = isHighlighted && cellTone === 'positive';
										return (
											<td
												key={`${row.dimension}:${column?.label ?? colIdx}`}
												className={cn(
													'px-5 py-4 align-top leading-relaxed',
													isHighlighted
														? cn(
																'border-x border-[#005bff]/15 bg-[#f5f8ff]/65',
																showCheckIcon
																	? 'font-medium text-zinc-900'
																	: 'text-zinc-600',
															)
														: 'text-zinc-600',
													!isHighlighted &&
														colIdx < row.cells.length - 1 &&
														'border-r border-zinc-200/60',
												)}
											>
												{showCheckIcon ? (
													<span className='inline-flex items-start gap-2'>
														<span className='mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-[#005bff]/12 text-[#005bff]'>
															<Icon
																src={CheckIcon}
																className='size-2.5'
																aria-hidden
															/>
														</span>
														<span>{cellText}</span>
													</span>
												) : (
													cellText
												)}
											</td>
										);
									})}
								</tr>
							))}
						</tbody>
					</table>
				</figure>
			</div>
		</section>
	);
}
