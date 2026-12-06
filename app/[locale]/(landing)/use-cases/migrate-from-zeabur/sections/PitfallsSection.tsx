import { PainPointIsometricArt } from '@/app/[locale]/(landing)/use-cases/deepseek-harness/components/PainPointIsometricArt';
import { MIGRATION_PITFALLS } from '../utils/migration.config';

export function PitfallsSection() {
	return (
		<section className='border-t border-zinc-200/70 bg-[#fafafa] py-20 lg:py-24'>
			<div className='mx-auto max-w-[1100px] px-6'>
				<div className='mx-auto max-w-2xl text-center'>
					<h2 className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'>
						避开迁出暗坑，一步到位
					</h2>
					<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
						不只是导出备份，直接把镜像、数据库、内网和域名全部接进云端。
					</p>
				</div>

				<ul className='mt-12 grid grid-cols-1 items-end gap-5 sm:grid-cols-2 lg:grid-cols-4'>
					{MIGRATION_PITFALLS.map((item) => (
						<li
							key={item.title}
							className='group relative flex flex-col pb-40'
						>
							<div className='relative z-20 -mb-40 flex flex-col'>
								<div className='flex h-48 shrink-0 items-center justify-center px-5 pt-2 pb-1 transition-transform duration-300 ease-out motion-safe:group-hover:-translate-y-1'>
									<PainPointIsometricArt
										id={item.artId}
										className='h-44 w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.04)]'
									/>
								</div>
								<div className='flex flex-col gap-1.5 px-6 pt-5 pb-6 text-left'>
									<h3 className='text-foreground text-[17px] leading-snug font-semibold tracking-tight'>
										{item.title}
									</h3>
									<p className='text-[13.5px] leading-relaxed text-zinc-500'>{item.summary}</p>
								</div>
							</div>
							<div
								aria-hidden='true'
								className='z-10 -mb-40 h-40 w-full shrink-0 rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03),0_10px_24px_-14px_rgba(0,0,0,0.08)] transition-all duration-300 group-hover:border-zinc-300/90 group-hover:shadow-[0_4px_12px_rgba(0,0,0,0.04),0_14px_28px_-14px_rgba(0,0,0,0.1)]'
							/>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}
