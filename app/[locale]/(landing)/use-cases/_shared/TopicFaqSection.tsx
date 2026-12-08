import faqStyles from '@/app/[locale]/(landing)/use-cases/deepseek-harness/sections/FaqAccordion.module.css';
import { ChevronDownIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';
import type { TopicFaqConfig } from './types';

export interface TopicFaqSectionProps {
	config: TopicFaqConfig;
	surface?: 'white' | 'muted';
}

export function TopicFaqSection({ config, surface = 'white' }: TopicFaqSectionProps) {
	const bgClass = surface === 'muted' ? 'bg-[#fafafa]' : 'bg-white';

	return (
		<section
			id='faq'
			aria-labelledby='faq-heading'
			className={cn('scroll-mt-20 border-t border-zinc-200/70 py-16 lg:py-22', bgClass)}
		>
			<div className='mx-auto max-w-[880px] px-6'>
				<div className='mx-auto max-w-xl text-center'>
					<h2
						id='faq-heading'
						className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[34px]'
					>
						{config.heading}
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>{config.subtitle}</p>
				</div>

				<div className='mt-10 w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
					{config.items.map((faq, index) => (
						<details
							key={faq.question}
							open={index === 0}
							className={cn(faqStyles['item'], 'group border-b border-zinc-200/75 last:border-b-0')}
						>
							<summary className='focus-visible:outline-brand text-foreground flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4.5 text-[15px] leading-snug font-medium transition-colors hover:bg-[#fafafa] focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-7 sm:text-[15.5px] [&::-webkit-details-marker]:hidden'>
								<span className='flex min-w-0 items-baseline gap-3 text-pretty sm:gap-3.5'>
									<span className='shrink-0 font-mono text-xs font-medium text-zinc-400 tabular-nums transition-colors group-open:text-[#005bff]'>
										{String(index + 1).padStart(2, '0')}
									</span>
									<span>{faq.question}</span>
								</span>
								<span className='inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-100/80 text-zinc-500 transition-all duration-200 group-open:rotate-180 group-open:bg-[#005bff]/10 group-open:text-[#005bff]'>
									<Icon
										src={ChevronDownIcon}
										className='size-3.5'
										aria-hidden
									/>
								</span>
							</summary>
							<p className='m-0 pr-6 pb-5 pl-[46px] text-sm leading-[1.75] text-zinc-600 sm:pr-8 sm:pl-[56px]'>
								{faq.answer}
							</p>
						</details>
					))}
				</div>
			</div>
		</section>
	);
}
