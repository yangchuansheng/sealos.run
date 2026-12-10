import { COMPARE_CONSOLE_HREF, COMPARE_DOWNLOAD_HREF, COMPARE_WELCOME_CREDIT_CNY } from '@/libs/compare/constants';
import { Link } from '@/libs/i18n/navigation';

export function CompareBottomCta({ trackSource }: { trackSource: string }) {
	return (
		<div className='rounded-2xl border border-zinc-200/85 bg-white px-6 py-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:px-8 sm:py-7'>
			<div className='flex flex-col items-start justify-between gap-5 md:flex-row md:items-center'>
				<div className='min-w-0'>
					<h2 className='text-lg leading-snug font-semibold tracking-tight text-[#171717] sm:text-xl'>
						先用一个项目试跑真实小时账单
					</h2>
					<p className='mt-1.5 text-sm leading-relaxed text-zinc-600'>
						首次下载登录 Sealos Desktop 并完成实名即赠{' '}
						<span className='font-semibold text-[#005bff]'>¥{COMPARE_WELCOME_CREDIT_CNY}</span>{' '}
						永久有效体验金，按实际资源用量计费、无固定月租，暂停即停算力扣费。
					</p>
				</div>

				<div className='flex shrink-0 flex-wrap items-center gap-3'>
					<Link
						href={COMPARE_DOWNLOAD_HREF}
						data-track='cta_click'
						data-track-label={`compare_${trackSource}_download`}
						className='inline-flex h-10 items-center justify-center rounded-full bg-[#171717] px-5 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-zinc-800'
					>
						下载 Sealos Desktop
					</Link>
					<a
						href={COMPARE_CONSOLE_HREF}
						target='_blank'
						rel='noopener noreferrer'
						data-track='console_click'
						data-track-label={`compare_${trackSource}_console`}
						className='inline-flex h-10 items-center justify-center rounded-full border border-zinc-300 bg-white px-5 text-sm font-medium whitespace-nowrap text-zinc-700 transition-colors hover:border-zinc-400 hover:text-[#171717]'
					>
						打开网页端 ↗
					</a>
				</div>
			</div>
		</div>
	);
}
