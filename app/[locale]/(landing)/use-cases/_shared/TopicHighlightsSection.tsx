import type { TopicHighlightsConfig } from './types';

export interface TopicHighlightsSectionProps {
	config: TopicHighlightsConfig;
}

export function TopicHighlightsSection({ config }: TopicHighlightsSectionProps) {
	return (
		<section
			aria-labelledby='topic-highlights-heading'
			className='border-t border-zinc-200/70 bg-white py-16 lg:py-22'
		>
			<div className='mx-auto max-w-[1140px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2
						id='topic-highlights-heading'
						className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[34px]'
					>
						{config.heading}
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>{config.subtitle}</p>
				</div>

				<div className='mt-10 grid grid-cols-1 gap-5 md:grid-cols-3'>
					{config.items.map((item) => (
						<article
							key={item.number}
							className='flex flex-col rounded-2xl border border-zinc-200/80 bg-[#fafafa]/60 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
						>
							<span className='inline-flex w-fit items-center rounded-lg border border-[#005bff]/18 bg-[#f5f8ff] px-2.5 py-1 font-mono text-xs font-semibold text-[#005bff] tabular-nums'>
								{item.number}
							</span>
							<h3 className='text-foreground mt-4 text-[17px] leading-snug font-semibold'>
								{item.title}
							</h3>
							<p className='mt-2.5 text-sm leading-[1.7] text-zinc-600'>{item.description}</p>
						</article>
					))}
				</div>
			</div>
		</section>
	);
}
