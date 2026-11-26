import { CheckIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';
import { COMPARISON_ROWS } from '../utils/cluster.config';
import styles from './ComparisonTable.module.css';
import { GeneralCapabilitiesSection } from './GeneralCapabilitiesSection';

const COMPARISON_COLUMNS = ['本地电脑', '闲置手机', '云服务器包月'] as const;

export function CostAndComparisonSection() {
	return (
		<section
			id='comparison'
			className='scroll-mt-20 border-t border-zinc-200/70 bg-white py-20 lg:py-24'
		>
			<div className='mx-auto max-w-[1100px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2
						id='comparison-heading'
						className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'
					>
						四种挂机方案横评
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
						对比常见大肥鱼常驻方式，看清稳定性、省心度与长期成本。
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
						<caption className='sr-only'>四种 DeepSeek 大肥鱼挂机部署方案横向对比</caption>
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
								{COMPARISON_COLUMNS.map((column, colIdx) => (
									<th
										key={column}
										scope='col'
										className={cn(
											'bg-[#fafafa] px-5 py-4.5 font-medium text-zinc-700',
											colIdx < COMPARISON_COLUMNS.length - 1 && 'border-r border-zinc-200/60',
										)}
									>
										{column}
									</th>
								))}
							</tr>
						</thead>
						<tbody className='divide-y divide-zinc-200/70'>
							{COMPARISON_ROWS.map((row) => (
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
									{[row.localPc, row.oldAndroid, row.traditionalVps].map((cell, colIdx) => (
										<td
											key={cell}
											className={cn(
												'px-5 py-4 align-middle text-pretty text-zinc-500',
												colIdx < 2 && 'border-r border-zinc-200/60',
											)}
										>
											{cell}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</section>

				<GeneralCapabilitiesSection />
			</div>
		</section>
	);
}
