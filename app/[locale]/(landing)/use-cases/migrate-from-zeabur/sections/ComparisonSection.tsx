import { CheckIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import {
	MIGRATION_COMPARISON_COLUMNS,
	MIGRATION_COMPARISON_ROWS,
	MIGRATION_TRUST_METRICS,
} from '../utils/migration.config';
import styles from './ComparisonTable.module.css';

export function ComparisonSection() {
	return (
		<section
			id='comparison'
			className='scroll-mt-20 border-t border-zinc-200/70 bg-[#fafafa] py-20 lg:py-24'
		>
			<div className='mx-auto max-w-[1100px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2
						id='comparison-heading'
						className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'
					>
						Zeabur 迁出方案横评
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
						对比原 Zeabur 与主流替代去向，看清迁移省心度、网络体验与长期成本。
					</p>
				</div>

				<section
					// biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable data table region requires keyboard focusability per WCAG
					tabIndex={0}
					aria-labelledby='comparison-heading'
					className={cn(
						styles['wrapper'],
						'relative mt-10 w-full rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03),0_10px_28px_-18px_rgba(0,0,0,0.08)]',
					)}
				>
					<table className={cn(styles['table'], 'w-full text-left text-sm md:table-fixed sm:text-[14.5px]')}>
						<caption className='sr-only'>Zeabur 迁出至 Sealos 与其他方案横向对比</caption>
						<colgroup>
							<col className='w-[15%]' />
							<col className='w-[28%]' />
							<col className='w-[19%]' />
							<col className='w-[19%]' />
							<col className='w-[19%]' />
						</colgroup>
						<thead>
							<tr className='border-b border-zinc-200/80 text-sm font-semibold sm:text-[15px]'>
								<th
									scope='col'
									className='bg-[#fafafa] px-5 py-4.5 text-xs font-medium text-zinc-500'
								>
									对比维度
								</th>
								<th
									scope='col'
									className='relative border-x border-[#005bff]/15 bg-[#f5f8ff] px-6 py-4.5 text-base font-semibold text-[#005bff]'
								>
									<span
										aria-hidden='true'
										className='absolute inset-x-0 top-0 h-0.5 bg-[#005bff]'
									/>
									<span className='inline-flex items-center gap-2'>
										<span>Sealos</span>
										<span className='rounded-full bg-[#005bff]/10 px-2 py-0.5 text-[11px] font-medium text-[#005bff]'>
											推荐
										</span>
									</span>
								</th>
								{MIGRATION_COMPARISON_COLUMNS.map((column, colIdx) => (
									<th
										key={column}
										scope='col'
										className={cn(
											'bg-[#fafafa] px-5 py-4.5 font-medium text-zinc-700',
											colIdx < MIGRATION_COMPARISON_COLUMNS.length - 1 &&
												'border-r border-zinc-200/60',
										)}
									>
										{column}
									</th>
								))}
							</tr>
						</thead>
						<tbody className='divide-y divide-zinc-200/70'>
							{MIGRATION_COMPARISON_ROWS.map((row) => (
								<tr
									key={row.dimension}
									className='group text-sm transition-colors hover:bg-zinc-50/60 sm:text-[14.5px]'
								>
									<th
										scope='row'
										className='px-5 py-4 align-middle font-medium text-zinc-600'
									>
										{row.dimension}
									</th>
									<td className='border-x border-[#005bff]/15 bg-[#f5f8ff]/65 px-6 py-4 align-middle font-medium text-zinc-900'>
										<span className={cn(styles['mobileLabel'], styles['mobileLabelBrand'])}>
											Sealos
										</span>
										<span className='inline-flex items-center gap-2'>
											<span className='inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-[#005bff]/12 text-[#005bff]'>
												<Icon
													src={CheckIcon}
													className='size-2.5'
													aria-hidden
												/>
											</span>
											<span>{row.sealos}</span>
										</span>
									</td>
									{[
										{ label: MIGRATION_COMPARISON_COLUMNS[0], value: row.zeabur },
										{ label: MIGRATION_COMPARISON_COLUMNS[1], value: row.overseasPaas },
										{ label: MIGRATION_COMPARISON_COLUMNS[2], value: row.selfVps },
									].map((cell, colIdx) => (
										<td
											key={cell.label}
											className={cn(
												'px-5 py-4 align-middle text-pretty text-zinc-500',
												colIdx < 2 && 'border-r border-zinc-200/60',
											)}
										>
											<span className={styles['mobileLabel']}>{cell.label}</span>
											<span>{cell.value}</span>
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</section>

				{/* Official 4-Col Trust Endorsement Strip */}
				<div className='mt-8 rounded-2xl border border-zinc-200/80 bg-white px-4 py-6 sm:px-6'>
					<p className='mb-5 text-center text-xs font-medium tracking-wide text-zinc-500'>
						从个人全栈项目到生产级云交付
					</p>

					<ul className='grid grid-cols-2 gap-y-5 lg:grid-cols-4 lg:divide-x lg:divide-zinc-200/80'>
						{MIGRATION_TRUST_METRICS.map((metric) => (
							<li
								key={metric.value}
								className='flex flex-col items-center justify-center px-4 text-center'
							>
								<span className='text-foreground text-[22px] leading-none font-semibold tracking-tight tabular-nums sm:text-[26px]'>
									{metric.value}
								</span>
								<Link
									href={metric.href}
									className='group focus-visible:outline-brand hover:text-brand mt-2.5 inline-flex items-center gap-1 rounded-sm text-xs leading-none font-medium text-zinc-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-[13px]'
								>
									<h3>{metric.title}</h3>
									<span
										aria-hidden='true'
										className='text-[11px] opacity-60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:opacity-100'
									>
										→
									</span>
								</Link>
							</li>
						))}
					</ul>
				</div>
			</div>
		</section>
	);
}
