import { ArrowUpRightIcon } from '@/assets/icons';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import type { BlogConversionTarget } from '@/libs/utils/console-links';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';

interface DirectDownloadItem {
	label: string;
	shortLabel: string;
	href: string;
}

export function getDirectDesktopDownloadItems(downloads: DesktopDownloads, enabled: boolean): DirectDownloadItem[] {
	if (!enabled) {
		return [];
	}

	return [
		{ label: 'Mac (Apple 芯片)', shortLabel: 'Mac Apple', href: downloads.macArm64 },
		{ label: 'Mac (Intel)', shortLabel: 'Mac Intel', href: downloads.macX64 },
		{ label: 'Windows 版下载', shortLabel: 'Windows', href: downloads.windows },
	].filter((item): item is DirectDownloadItem => Boolean(item.href));
}

export function BlogTopActionBar({
	target,
	downloads,
	enabled,
}: {
	target: BlogConversionTarget;
	downloads: DesktopDownloads;
	enabled: boolean;
}) {
	const directLinks = getDirectDesktopDownloadItems(downloads, enabled);

	return (
		<aside
			aria-label='快速体验 Sealos'
			className='border-border mb-10 rounded-xl border bg-zinc-50/90 p-4 sm:p-5'
		>
			<div className='flex flex-col gap-3.5'>
				<div className='flex flex-col gap-1'>
					<p className='text-foreground text-sm font-semibold sm:text-base'>{target.headline}</p>
					<p className='text-muted-foreground text-xs leading-relaxed sm:text-sm'>{target.summary}</p>
				</div>

				<div className='flex flex-wrap items-center gap-2.5'>
					<a
						href={target.deployUrl}
						target='_blank'
						rel='noopener noreferrer'
						data-track='template_click'
						data-template-slug={target.trackTemplateSlug}
						className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
					>
						<span>{target.primaryCtaLabel}（首登赠 ¥10）</span>
						<Icon
							src={ArrowUpRightIcon}
							className='size-3.5 shrink-0'
							aria-hidden
						/>
					</a>

					{enabled && directLinks.length > 0 && (
						<div className='flex flex-wrap items-center gap-1.5'>
							<span className='text-muted-foreground text-xs'>或下载 Sealos Desktop：</span>
							{directLinks.map((item) => (
								<a
									key={item.label}
									href={item.href}
									download
									className='border-border text-foreground hover:border-brand hover:text-brand inline-flex items-center rounded-full border bg-white px-3 py-1.5 text-xs font-medium transition-colors'
								>
									{item.shortLabel}
								</a>
							))}
						</div>
					)}
				</div>
			</div>
		</aside>
	);
}

export function BlogSidebarConversionCard({
	target,
	downloads,
	enabled,
}: {
	target: BlogConversionTarget;
	downloads: DesktopDownloads;
	enabled: boolean;
}) {
	const directLinks = getDirectDesktopDownloadItems(downloads, enabled);

	return (
		<section
			aria-label='立即在 Sealos 部署'
			className='border-border rounded-xl border bg-zinc-50/90 p-4'
		>
			<p className='text-brand text-xs font-medium'>零安装上手 · 首登赠 ¥10</p>
			<p className='text-foreground mt-1 text-base leading-snug font-semibold'>{target.headline}</p>
			<p className='text-muted-foreground mt-1.5 text-xs leading-relaxed'>{target.summary}</p>

			<div className='mt-3.5 flex flex-col gap-2'>
				<a
					href={target.deployUrl}
					target='_blank'
					rel='noopener noreferrer'
					data-track='template_click'
					data-template-slug={target.trackTemplateSlug}
					className='bg-brand hover:bg-brand/90 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-white transition-colors'
				>
					<span>{target.primaryCtaLabel}</span>
					<Icon
						src={ArrowUpRightIcon}
						className='size-3.5 shrink-0'
						aria-hidden
					/>
				</a>

				{enabled &&
					(directLinks.length > 0 ? (
						<div className='border-border mt-1 flex flex-col gap-1.5 border-t pt-2.5'>
							<p className='text-muted-foreground text-[11px] font-medium'>下载 Sealos Desktop</p>
							{directLinks.map((item) => (
								<a
									key={item.label}
									href={item.href}
									download
									className='border-border text-foreground hover:border-brand hover:text-brand inline-flex w-full items-center justify-center rounded-full border bg-white px-3 py-1.5 text-xs font-medium transition-colors'
								>
									{item.label}
								</a>
							))}
						</div>
					) : (
						<p className='text-muted-foreground mt-1 text-[11px]'>下载地址暂时不可用，请稍后刷新重试。</p>
					))}
			</div>

			<div className='border-border mt-3 border-t pt-2.5'>
				<Link
					href='/products/app-store'
					data-track='cta_click'
					data-track-label='blog_sidebar_appstore'
					className='text-muted-foreground hover:text-foreground block text-xs transition-colors'
				>
					浏览 300+ 应用商店模板 →
				</Link>
			</div>
		</section>
	);
}
