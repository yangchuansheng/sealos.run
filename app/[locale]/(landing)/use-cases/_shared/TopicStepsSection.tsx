import { Number01Icon, Number02Icon, Number03Icon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { cn } from '@/libs/utils/styling';
import type { TopicStepItem, TopicStepsConfig } from './types';

const STEP_ICON_MAP: Record<TopicStepItem['stepNumber'], typeof Number01Icon> = {
	'01': Number01Icon,
	'02': Number02Icon,
	'03': Number03Icon,
};

export interface TopicStepsSectionProps {
	config: TopicStepsConfig;
	surface?: 'white' | 'muted';
}

export function TopicStepsSection({ config, surface = 'white' }: TopicStepsSectionProps) {
	const sectionId = config.id ?? 'steps';
	const headingId = `${sectionId}-heading`;
	const bgClass = surface === 'muted' ? 'bg-[#fafafa]' : 'bg-white';
	const iconBackdropClass = surface === 'muted' ? 'bg-[#fafafa]' : 'bg-white';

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
				</div>

				<div className='relative mt-12'>
					<span
						aria-hidden='true'
						className='border-border pointer-events-none absolute top-3.5 right-1/6 left-1/6 hidden border-t border-dashed md:block'
					/>
					<ol
						aria-label={config.ariaLabel}
						className='relative grid grid-cols-1 gap-7 md:grid-cols-3 md:gap-0'
					>
						{config.steps.map((step) => {
							const StepIcon = STEP_ICON_MAP[step.stepNumber];
							return (
								<li
									key={step.stepNumber}
									className='relative flex flex-col items-start text-left md:items-center md:px-6 md:text-center'
								>
									<span
										className={cn(
											'relative z-10 inline-flex shrink-0 items-center justify-center md:px-3',
											iconBackdropClass,
										)}
									>
										<Icon
											src={StepIcon}
											className='text-brand size-7'
											aria-hidden
										/>
									</span>
									<h3 className='text-foreground mt-3 text-base leading-snug font-semibold'>
										{step.title}
									</h3>
									{step.duration && (
										<span className='mt-1 text-xs text-zinc-400 tabular-nums'>{step.duration}</span>
									)}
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
