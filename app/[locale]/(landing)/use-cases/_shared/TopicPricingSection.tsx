import { ArrowUpRightIcon, FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { formatCny } from '@/libs/pricing/payg-prices';
import { cn } from '@/libs/utils/styling';
import { EstimatePriceBadge } from './EstimatePriceBadge';
import type { TopicActionLink, TopicPricingConfig } from './types';

function PricingLink({ action }: { action: TopicActionLink }) {
	const isExternal = action.external ?? /^https?:\/\//i.test(action.href);
	const isHash = action.href.startsWith('#');
	const className =
		'group inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-[#005bff]/40 hover:text-[#005bff] sm:text-sm';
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

export interface TopicPricingSectionProps {
	config: TopicPricingConfig;
	surface?: 'white' | 'muted';
}

export function TopicPricingSection({ config, surface = 'muted' }: TopicPricingSectionProps) {
	const sectionId = config.id ?? 'pricing';
	const headingId = `${sectionId}-heading`;
	const bgClass = surface === 'muted' ? 'bg-[#fafafa]' : 'bg-white';
	const isSingleCard = config.cards.length === 1;

	return (
		<section
			id={sectionId}
			aria-labelledby={headingId}
			className={cn('scroll-mt-20 border-t border-zinc-200/70 py-16 lg:py-22', bgClass)}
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
					<p className='mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-[#005bff]/20 bg-[#f5f8ff] px-4 py-1.5 text-xs font-medium text-[#005bff] sm:text-[13px]'>
						{config.creditBanner}
					</p>
				</div>

				<div
					className={cn(
						'mt-10 grid gap-5',
						isSingleCard ? 'mx-auto max-w-2xl grid-cols-1' : 'grid-cols-1 md:grid-cols-2',
					)}
				>
					{config.cards.map((card) => (
						<article
							key={card.id}
							className={cn(
								'flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-7',
								card.highlighted
									? 'border-[#005bff]/35 ring-1 ring-[#005bff]/10'
									: 'border-zinc-200/85',
							)}
						>
							<div>
								<div className='flex flex-wrap items-center justify-between gap-2'>
									<h3 className='text-foreground text-lg font-semibold'>{card.title}</h3>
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

								<p className='mt-2 text-xs leading-relaxed text-zinc-500'>{card.specSummary}</p>

								<div className='mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5 border-b border-zinc-200/75 pb-5'>
									<span className='inline-flex items-baseline gap-1.5'>
										<EstimatePriceBadge className='bg-zinc-100 px-1.5' />
										<span className='text-foreground text-3xl font-semibold tracking-tight tabular-nums sm:text-[34px]'>
											{formatCny(card.monthlyAmountCny)}/月起
										</span>
									</span>
									<span className='text-sm text-zinc-500 tabular-nums'>
										预估 {formatCny(card.dailyAmountCny)} / 天
									</span>
									<span className='rounded-full bg-[#f5f8ff] px-2.5 py-0.5 text-xs font-medium text-[#005bff] tabular-nums'>
										{card.creditCoverageText}
									</span>
								</div>

								<dl className='mt-4 space-y-2.5'>
									{card.breakdown.map((line) => (
										<div
											key={line.label}
											className='flex items-baseline justify-between gap-4 text-sm'
										>
											<dt className='text-zinc-500'>{line.label}</dt>
											<dd className='font-medium text-zinc-900 tabular-nums'>{line.value}</dd>
										</div>
									))}
								</dl>
							</div>

							{card.note && (
								<p className='mt-5 rounded-xl bg-[#fafafa] px-3.5 py-2.5 text-xs leading-relaxed text-zinc-600'>
									{card.note}
								</p>
							)}
						</article>
					))}
				</div>

				{config.trafficNote && (
					<div className='mx-auto mt-6 max-w-4xl rounded-xl border border-zinc-200/80 bg-white px-4 py-3 text-center text-xs leading-relaxed text-zinc-600 sm:text-sm'>
						{config.trafficNote}
					</div>
				)}

				<div className='mx-auto mt-6 max-w-4xl text-center'>
					<p className='text-xs leading-relaxed text-zinc-500'>{config.footnote}</p>
					{config.links.length > 0 && (
						<div className='mt-5 flex flex-wrap items-center justify-center gap-3'>
							{config.links.map((action) => (
								<PricingLink
									key={`${action.href}:${action.label}`}
									action={action}
								/>
							))}
						</div>
					)}
				</div>
			</div>
		</section>
	);
}
