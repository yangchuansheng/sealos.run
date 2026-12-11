import { DesktopConversionCta } from '@/libs/components/DesktopConversionCta';
import { Link } from '@/libs/i18n/navigation';

const EXACT_REWARD_COPY = '首次下载登录并完成实名，赠 ¥10 余额';

export function DocsMobileDownloadBar() {
	return (
		<aside
			aria-label='下载 Sealos 快速入口'
			className='border-border mb-6 flex items-center justify-between gap-3 rounded-xl border bg-zinc-50/90 px-4 py-3 lg:hidden'
		>
			<div className='min-w-0 flex-1'>
				<p className='text-foreground text-sm font-semibold'>下载 Sealos</p>
				<p className='text-muted-foreground mt-0.5 text-xs leading-relaxed'>{EXACT_REWARD_COPY}</p>
			</div>
			<Link
				href='/downloads?from=/docs'
				data-track='cta_click'
				data-track-label='docs_mobile_top_download'
				className='bg-[#171717] hover:bg-black active:bg-black inline-flex shrink-0 items-center justify-center rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			>
				下载 Sealos
			</Link>
		</aside>
	);
}

export function DocsConversionCta() {
	return (
		<DesktopConversionCta
			ariaLabel='开始使用 Sealos'
			className='mt-12'
			title='下载 Sealos，或一键部署开源应用模板'
			description={
				<>
					首次下载登录并完成实名，赠 <strong className='text-foreground font-semibold'>¥10</strong>{' '}
					余额；也可前往应用商店挑选开源应用模板一键部署。
				</>
			}
			templateSlug='docs-bottom-cta'
			downloadsHref='/downloads?from=/docs'
			appStoreTrackLabel='docs_bottom_appstore'
			appStoreButtonText='浏览应用商店模板'
		/>
	);
}

export function DocsTocCta() {
	return (
		<aside
			aria-label='快速上手 Sealos'
			className='border-border bg-muted/30 mt-6 rounded-xl border p-3.5 text-xs'
		>
			<p className='text-foreground font-semibold'>下载 Sealos</p>
			<p className='text-muted-foreground mt-1 leading-relaxed'>{EXACT_REWARD_COPY}</p>

			<div className='mt-3 flex flex-col gap-2'>
				<Link
					href='/downloads?from=/docs'
					data-track='cta_click'
					data-track-label='docs_toc_download'
					className='bg-[#171717] hover:bg-black active:bg-black inline-flex items-center justify-center rounded-full px-3.5 py-2 text-xs font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				>
					下载 Sealos
				</Link>
			</div>

			<div className='border-border mt-3 border-t pt-2.5'>
				<Link
					href='/products/app-store'
					data-track='cta_click'
					data-track-label='docs_toc_appstore'
					className='text-muted-foreground hover:text-foreground block transition-colors'
				>
					浏览应用商店模板 →
				</Link>
			</div>
		</aside>
	);
}
