import { COMPARE_BRAND_VISUALS } from '@/libs/compare/constants';
import { getComparePagePath } from '@/libs/compare/registry';
import type { ComparePageEntry } from '@/libs/compare/types';
import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import { CompareBrandMark } from './CompareBrandMark';

export function CompareCard({
	entry,
	variant = 'default',
}: {
	entry: ComparePageEntry;
	variant?: 'default' | 'wide' | 'horizontal';
}) {
	const leftBrandId = entry.brands[0];
	const rightBrandId = entry.brands[1];
	if (!leftBrandId || !rightBrandId) {
		throw new Error(`Compare card ${entry.slug} must define at least two brands`);
	}
	const leftBrand = COMPARE_BRAND_VISUALS[leftBrandId];
	const rightBrand = COMPARE_BRAND_VISUALS[rightBrandId];
	const href = getComparePagePath(entry.slug);
	const isPositive = entry.card.verdict.tone === 'positive';
	const isHorizontal = variant === 'horizontal';

	return (
		<Link
			href={href}
			className={cn(
				'group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200/85 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-[0_10px_28px_rgba(0,0,0,0.045)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]',
				isHorizontal && 'md:flex-row',
			)}
		>
			<div
				className={cn(
					'relative flex items-center justify-center overflow-hidden border-b border-zinc-200/65 px-6',
					isHorizontal
						? 'h-[118px] md:h-auto md:w-[340px] md:shrink-0 md:border-r md:border-b-0'
						: variant === 'wide'
							? 'h-[118px]'
							: 'h-[112px]',
				)}
				style={{
					backgroundImage: `radial-gradient(circle at 18% 20%, ${leftBrand.gradientFrom}, transparent 62%), radial-gradient(circle at 82% 80%, ${rightBrand.gradientFrom}, transparent 62%), linear-gradient(135deg, ${leftBrand.gradientTo}, ${rightBrand.gradientTo})`,
				}}
			>
				<div
					aria-hidden='true'
					className='pointer-events-none absolute inset-0 opacity-45'
					style={{
						backgroundImage: 'radial-gradient(rgba(23,23,23,0.08) 1px, transparent 1px)',
						backgroundSize: '18px 18px',
					}}
				/>

				<div className='relative inline-flex items-center gap-3 rounded-full border border-white/95 bg-white/90 px-3.5 py-2 shadow-[0_2px_10px_rgba(0,0,0,0.045)] backdrop-blur-xs transition-transform duration-200 group-hover:scale-[1.02]'>
					{entry.brands.map((brandId, index) => (
						<span
							key={brandId}
							className='inline-flex items-center gap-3'
						>
							{index > 0 && (
								<span
									aria-hidden='true'
									className='h-4 w-px bg-zinc-200/90'
								/>
							)}
							<span
								aria-hidden='true'
								className='inline-flex size-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
							>
								<CompareBrandMark
									brandId={brandId}
									size={19}
								/>
							</span>
						</span>
					))}
				</div>
			</div>

			<div className={cn('flex flex-1 flex-col p-6', isHorizontal && 'md:justify-between md:px-7 md:py-6')}>
				<div className='flex items-start justify-between gap-3'>
					<h3 className='text-[18px] leading-snug font-semibold tracking-tight text-[#171717] transition-colors group-hover:text-[#005bff]'>
						{entry.card.title}
					</h3>
					<span
						aria-hidden='true'
						className='mt-0.5 shrink-0 text-sm text-zinc-400 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-[#005bff]'
					>
						→
					</span>
				</div>

				<p className='mt-2.5 flex-1 text-sm leading-[1.68] text-zinc-600'>{entry.card.summary}</p>

				{entry.card.priceHook && (
					<div className='mt-4 rounded-xl border border-zinc-200/75 bg-[#fafafa] px-3.5 py-3'>
						<div className='flex flex-wrap items-baseline justify-between gap-2'>
							<span className='text-xs font-medium text-zinc-500'>{entry.card.priceHook.label}</span>
							<span className='text-sm font-semibold text-[#171717] tabular-nums'>
								{entry.card.priceHook.value}
							</span>
						</div>
						<p className='mt-1 text-xs leading-relaxed text-zinc-500'>{entry.card.priceHook.detail}</p>
					</div>
				)}

				<div className='mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4'>
					<span
						className={cn(
							'inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
							isPositive
								? 'bg-[#f5f8ff] text-[#005bff] ring-1 ring-[#005bff]/15 ring-inset'
								: 'bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200/85 ring-inset',
						)}
					>
						{entry.card.verdict.label}
					</span>
					<span className='shrink-0 font-mono text-xs whitespace-nowrap text-zinc-400 tabular-nums'>
						{entry.verifiedDate}
					</span>
				</div>
			</div>
		</Link>
	);
}
