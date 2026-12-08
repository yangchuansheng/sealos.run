import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';

const TEMPLATE_CENTER_HREF = 'https://cloud.sealos.run/?openapp=system-template';

export function DocsConversionCta({ downloads, enabled }: { downloads: DesktopDownloads; enabled: boolean }) {
	return (
		<section
			aria-label='开始使用 Sealos'
			className='border-border bg-muted/40 mt-12 rounded-2xl border p-6 sm:p-8'
		>
			<div className='flex flex-col gap-5'>
				<div className='flex flex-col gap-2'>
					<p className='text-brand text-xs font-medium tracking-wide'>立即上手 Sealos</p>
					<h2 className='text-foreground text-xl font-semibold sm:text-2xl'>
						下载 Sealos Desktop，或一键部署开源应用模板
					</h2>
					<p className='text-muted-foreground text-sm leading-relaxed sm:text-base'>
						下载桌面端首登实名即赠 <strong className='text-foreground font-semibold'>¥10</strong>{' '}
						永久体验金；也可直接在应用商店从 300+ 开源应用模板一键启动。
					</p>
				</div>

				<div className='flex flex-col items-start gap-3'>
					<DownloadButtons
						downloads={downloads}
						enabled={enabled}
						align='start'
					/>
					<div className='flex flex-wrap items-center gap-3'>
						<LandingOutlineButton
							href={TEMPLATE_CENTER_HREF}
							target='_blank'
							rel='noopener noreferrer'
							size='md'
							data-track='template_click'
							data-template-slug='docs-bottom-cta'
						>
							应用模板一键部署
						</LandingOutlineButton>
						<LandingOutlineButton
							href='/products/app-store'
							size='md'
							borderStyle='dashed'
							showIcon={false}
							data-track='cta_click'
							data-track-label='docs_bottom_appstore'
						>
							浏览 300+ 应用商店模板
						</LandingOutlineButton>
					</div>
				</div>
			</div>
		</section>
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
					href={TEMPLATE_CENTER_HREF}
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
