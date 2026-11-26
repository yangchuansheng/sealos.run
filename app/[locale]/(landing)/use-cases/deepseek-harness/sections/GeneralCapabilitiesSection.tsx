import { Link } from '@/libs/i18n/navigation';
import { GENERAL_CAPABILITIES, TRUST_ENDORSEMENTS } from '../utils/cluster.config';

export function GeneralCapabilitiesSection() {
	return (
		<div className='mt-8 rounded-2xl border border-zinc-200/80 bg-[#fafafa] px-4 py-6 sm:px-6'>
			<p className='mb-5 text-center text-xs font-medium tracking-wide text-zinc-500'>
				从个人 AI 伴侣到生产级云交付
			</p>

			<ul className='grid grid-cols-2 gap-y-5 lg:grid-cols-4 lg:divide-x lg:divide-zinc-200/80'>
				{TRUST_ENDORSEMENTS.map((value, index) => {
					const capability = GENERAL_CAPABILITIES[index];
					return (
						<li
							key={value}
							className='flex flex-col items-center justify-center px-4 text-center'
						>
							<span className='text-foreground text-[22px] leading-none font-semibold tracking-tight tabular-nums sm:text-[26px]'>
								{value}
							</span>
							{capability && (
								<Link
									href={capability.href}
									className='group focus-visible:outline-brand hover:text-brand mt-2.5 inline-flex items-center gap-1 rounded-sm text-xs leading-none font-medium text-zinc-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-[13px]'
								>
									<h3>{capability.title}</h3>
									<span
										aria-hidden='true'
										className='text-[11px] opacity-60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:opacity-100'
									>
										→
									</span>
								</Link>
							)}
						</li>
					);
				})}
			</ul>
		</div>
	);
}
