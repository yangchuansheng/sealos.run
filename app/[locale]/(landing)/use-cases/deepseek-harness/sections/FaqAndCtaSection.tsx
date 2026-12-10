import { ChevronDownIcon, FlatArrowRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { USE_CASES_PATH } from '@/libs/seo/deepseek-harness';
import { type DesktopDownloads, getDirectDesktopDownloadItems } from '@/libs/utils/desktop-downloads';
import { cn } from '@/libs/utils/styling';
import { DEEPSEEK_HARNESS_FAQS, INDEPENDENT_DISCLAIMER } from '../utils/cluster.config';
import faqStyles from './FaqAccordion.module.css';

export function FaqAndCtaSection({ downloads = {} }: { downloads?: DesktopDownloads }) {
	const directDownloads = getDirectDesktopDownloadItems(downloads);

	return (
		<>
			<section
				aria-labelledby='faq-heading'
				className='border-t border-zinc-200/70 bg-[#fafafa] py-20 lg:py-24'
			>
				<div className='mx-auto max-w-[880px] px-6'>
					<div className='mx-auto max-w-xl text-center'>
						<h2
							id='faq-heading'
							className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'
						>
							常见问题
						</h2>
						<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
							关于 24 小时常驻、费用减免、防风控与记忆持久化的常见解答。
						</p>
					</div>

					<div className='mt-10 w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]'>
						{DEEPSEEK_HARNESS_FAQS.map((faq, index) => (
							<details
								key={faq.question}
								open={index === 0}
								className={cn(faqStyles['item'], 'group border-b border-zinc-200/75 last:border-b-0')}
							>
								<summary className='focus-visible:outline-brand text-foreground flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4.5 text-[15.5px] leading-snug font-medium transition-colors hover:bg-[#fafafa] focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-7 [&::-webkit-details-marker]:hidden'>
									<span className='flex min-w-0 items-baseline gap-3.5 text-pretty'>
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
								<p className='m-0 pr-8 pb-5 pl-[52px] text-sm leading-[1.75] text-zinc-600 sm:pl-[56px]'>
									{faq.answer}
								</p>
							</details>
						))}
					</div>
				</div>
			</section>

			<section className='border-t border-zinc-200/70 bg-white py-16 lg:py-20'>
				<div className='mx-auto max-w-[1100px] px-6'>
					<div className='relative isolate overflow-hidden rounded-3xl border border-zinc-200/85 bg-[#fafafa] px-7 py-10 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_12px_32px_-20px_rgba(0,0,0,0.08)] sm:px-10 sm:py-12'>
						<div
							aria-hidden='true'
							className='pointer-events-none absolute inset-0 -z-10 opacity-45'
							style={{
								backgroundImage:
									'radial-gradient(circle at 85% 20%, rgba(0, 91, 255, 0.08), transparent 46%), linear-gradient(rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.04) 1px, transparent 1px)',
								backgroundSize: '100% 100%, 36px 36px, 36px 36px',
							}}
						/>

						<div className='flex w-full flex-col items-start justify-between gap-8 lg:flex-row lg:items-center'>
							<div className='flex flex-col items-start gap-2.5'>
								<h2 className='text-foreground max-w-2xl text-2xl leading-snug font-semibold tracking-tight text-balance sm:text-[32px]'>
									首登送 <span className='text-brand'>¥10 体验金</span>，邀同学几乎 0 元养鱼
								</h2>
								<p className='text-sm text-zinc-500'>{INDEPENDENT_DISCLAIMER}</p>
							</div>

							<div className='flex w-full shrink-0 flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center'>
								<Link
									href={USE_CASES_PATH}
									className='inline-flex h-11 items-center justify-center rounded-full border border-zinc-300/90 bg-white px-6 text-sm font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-zinc-400 hover:text-zinc-950'
								>
									更多场景
								</Link>
								<a
									href='https://cloud.sealos.run/'
									target='_blank'
									rel='noopener noreferrer'
									data-track-label='dafeiyu_bottom_web_console'
									className='inline-flex h-11 items-center justify-center rounded-full border border-zinc-300/90 bg-white px-6 text-sm font-medium text-zinc-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-[#005bff]/50 hover:text-[#005bff]'
								>
									网页端直接部署
								</a>
								<a
									href='#download'
									className='group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] px-6 text-sm font-medium text-white shadow-[0_2px_10px_-2px_rgba(0,0,0,0.28)] transition-all hover:bg-zinc-800'
								>
									<span>下载 Sealos Desktop</span>
									<Icon
										src={FlatArrowRightIcon}
										className='size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5'
										aria-hidden
									/>
								</a>
							</div>
						</div>

						{directDownloads.length > 0 && (
							<div className='mt-6 flex flex-wrap items-center gap-2 border-t border-zinc-200/80 pt-5'>
								<span className='text-xs font-medium text-zinc-500 sm:text-sm'>
									直接下载 Sealos Desktop 安装包：
								</span>
								{directDownloads.map((item) => (
									<a
										key={item.key}
										href={item.href}
										download
										data-desktop-download=''
										data-track-label={`dafeiyu_bottom_download_${item.key}`}
										className='inline-flex items-center rounded-full border border-zinc-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:border-[#005bff]/50 hover:text-[#005bff] sm:text-sm'
									>
										{item.label}
									</a>
								))}
							</div>
						)}
					</div>
				</div>
			</section>
		</>
	);
}
