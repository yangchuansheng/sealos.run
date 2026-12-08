import { DesktopConversionCta } from '@/libs/components/DesktopConversionCta';
import { Link } from '@/libs/i18n/navigation';
import { TEMPLATE_CENTER_URL } from '@/libs/utils/console-links';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';

export function DocsConversionCta({ downloads, enabled }: { downloads: DesktopDownloads; enabled: boolean }) {
	return (
		<DesktopConversionCta
			ariaLabel='开始使用 Sealos'
			className='mt-12'
			title='下载 Sealos Desktop，或一键部署开源应用模板'
			description={
				<>
					下载桌面端首登实名即赠 <strong className='text-foreground font-semibold'>¥10</strong>{' '}
					永久体验金；也可直接在应用商店从 300+ 开源应用模板一键启动。
				</>
			}
			downloads={downloads}
			enabled={enabled}
			templateSlug='docs-bottom-cta'
			appStoreTrackLabel='docs_bottom_appstore'
			appStoreButtonText='浏览 300+ 应用商店模板'
		/>
	);
}

export function DocsTocCta({ downloads, enabled }: { downloads: DesktopDownloads; enabled: boolean }) {
	const directLinks = enabled
		? [
				{ label: 'Mac (Apple 芯片)', href: downloads.macArm64 },
				{ label: 'Mac (Intel)', href: downloads.macX64 },
				{ label: 'Windows 版下载', href: downloads.windows },
			].filter((item): item is { label: string; href: string } => Boolean(item.href))
		: [];

	return (
		<aside
			aria-label='快速上手 Sealos'
			className='border-border bg-muted/30 mt-6 rounded-xl border p-3.5 text-xs'
		>
			<p className='text-foreground font-semibold'>快速上手 Sealos</p>
			<p className='text-muted-foreground mt-1 leading-relaxed'>下载桌面端首登实名赠 ¥10 体验金</p>

			{enabled &&
				(directLinks.length > 0 ? (
					<div className='mt-3 flex flex-col gap-1.5'>
						{directLinks.map((item) => (
							<a
								key={item.label}
								href={item.href}
								download
								className='bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center rounded-full px-3 py-1.5 font-medium transition-colors'
							>
								{item.label}
							</a>
						))}
					</div>
				) : (
					<p className='text-muted-foreground mt-2'>下载地址暂时不可用，请稍后刷新重试。</p>
				))}

			<div className='border-border mt-3 flex flex-col gap-1.5 border-t pt-2.5'>
				<a
					href={TEMPLATE_CENTER_URL}
					target='_blank'
					rel='noopener noreferrer'
					data-track='template_click'
					data-template-slug='docs-toc-cta'
					className='text-brand hover:underline font-medium'
				>
					应用模板一键部署 ↗
				</a>
				<Link
					href='/products/app-store'
					data-track='cta_click'
					data-track-label='docs_toc_appstore'
					className='text-muted-foreground hover:text-foreground transition-colors'
				>
					浏览 300+ 应用商店模板 →
				</Link>
			</div>
		</aside>
	);
}
