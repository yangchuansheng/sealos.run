import { ArrowUpRightIcon } from '@/assets/icons';
import { SealosTemplateDeeplinkAnchor } from '@/libs/components/SealosTemplateDeeplinkAnchor';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import type { BlogConversionTarget } from '@/libs/utils/console-links';
import { type DesktopDownloads, getDirectDesktopDownloadItems } from '@/libs/utils/desktop-downloads';
import { buildDownloadsHrefForIntercept, buildSealosTemplateDeeplink } from '@/libs/utils/sealos-deeplink';

export { getDirectDesktopDownloadItems };

function resolveBlogConversionLinks(target: BlogConversionTarget, sourcePath?: string) {
	const templateDeeplink = target.templateName ? buildSealosTemplateDeeplink(target.templateName) : null;
	const downloadsHref = buildDownloadsHrefForIntercept(sourcePath, target.templateName ?? null);
	const deeplinkLabel = target.templateLabel
		? `在 Sealos 中一键部署 ${target.templateLabel}`
		: '在 Sealos 中一键部署';
	return { templateDeeplink, downloadsHref, deeplinkLabel };
}

export function BlogTopActionBar({
	target,
	sourcePath,
	downloads,
	enabled,
}: {
	target: BlogConversionTarget;
	sourcePath?: string;
	downloads: DesktopDownloads;
	enabled: boolean;
}) {
	const directLinks = getDirectDesktopDownloadItems(downloads, enabled);
	const { templateDeeplink, downloadsHref, deeplinkLabel } = resolveBlogConversionLinks(target, sourcePath);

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
					{templateDeeplink ? (
						<>
							<SealosTemplateDeeplinkAnchor
								deeplinkHref={templateDeeplink}
								mobileHref={target.deployUrl}
								data-track='template_click'
								data-template-slug={target.trackTemplateSlug}
								data-track-label='blog_top_deeplink'
								className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
							>
								<span>{deeplinkLabel}</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-3.5 shrink-0'
									aria-hidden
								/>
							</SealosTemplateDeeplinkAnchor>
							<Link
								href={downloadsHref}
								data-track='cta_click'
								data-track-label='blog_top_download_guide'
								className='border-brand/40 text-brand hover:bg-blue-50/70 inline-flex items-center rounded-full border bg-white px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm'
							>
								还没安装？立即下载 Sealos
							</Link>
						</>
					) : (
						<>
							<Link
								href={downloadsHref}
								data-track='cta_click'
								data-track-label='blog_top_download'
								className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
							>
								<span>下载 Sealos</span>
							</Link>
							<a
								href={target.deployUrl}
								target='_blank'
								rel='noopener noreferrer'
								data-track='template_click'
								data-template-slug={target.trackTemplateSlug}
								data-web-intercept='bypass'
								className='border-border text-foreground hover:border-brand hover:text-brand inline-flex items-center gap-1.5 rounded-full border bg-white px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm'
							>
								<span>{target.primaryCtaLabel}</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-3.5 shrink-0'
									aria-hidden
								/>
							</a>
						</>
					)}

					{enabled && directLinks.length > 0 && (
						<div className='flex flex-wrap items-center gap-1.5'>
							<span className='text-muted-foreground text-xs'>直接下载：</span>
							{directLinks.map((item) => (
								<a
									key={item.label}
									href={item.href}
									download
									data-desktop-download=''
									className='border-border text-foreground hover:border-brand hover:text-brand inline-flex items-center rounded-full border bg-white px-3 py-1.5 text-xs font-medium transition-colors'
								>
									{item.shortLabel}
								</a>
							))}
						</div>
					)}
				</div>

				{templateDeeplink && (
					<p className='text-muted-foreground text-xs'>
						已安装 Sealos 可直接唤起部署计划页；也可{' '}
						<a
							href={target.deployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='console_click'
							data-template-slug={target.trackTemplateSlug}
							data-track-label='blog_top_web_deploy'
							data-web-intercept='bypass'
							className='hover:text-foreground underline underline-offset-4 transition-colors'
						>
							继续在网页控制台部署 →
						</a>
					</p>
				)}
			</div>
		</aside>
	);
}

export function BlogSidebarConversionCard({
	target,
	sourcePath,
	downloads,
	enabled,
}: {
	target: BlogConversionTarget;
	sourcePath?: string;
	downloads: DesktopDownloads;
	enabled: boolean;
}) {
	const directLinks = getDirectDesktopDownloadItems(downloads, enabled);
	const { templateDeeplink, downloadsHref, deeplinkLabel } = resolveBlogConversionLinks(target, sourcePath);

	return (
		<section
			aria-label='立即在 Sealos 部署'
			className='border-border rounded-xl border bg-zinc-50/90 p-4'
		>
			<p className='text-brand text-xs font-medium'>首次下载登录并完成实名，赠 ¥10 余额</p>
			<p className='text-foreground mt-1 text-base leading-snug font-semibold'>{target.headline}</p>
			<p className='text-muted-foreground mt-1.5 text-xs leading-relaxed'>{target.summary}</p>

			<div className='mt-3.5 flex flex-col gap-2'>
				{templateDeeplink ? (
					<>
						<SealosTemplateDeeplinkAnchor
							deeplinkHref={templateDeeplink}
							mobileHref={target.deployUrl}
							data-track='template_click'
							data-template-slug={target.trackTemplateSlug}
							data-track-label='blog_sidebar_deeplink'
							className='bg-brand hover:bg-brand/90 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-white transition-colors'
						>
							<span>{deeplinkLabel}</span>
							<Icon
								src={ArrowUpRightIcon}
								className='size-3.5 shrink-0'
								aria-hidden
							/>
						</SealosTemplateDeeplinkAnchor>
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='blog_sidebar_download_guide'
							className='border-brand/40 text-brand hover:bg-blue-50/70 inline-flex w-full items-center justify-center rounded-full border bg-white px-3.5 py-1.5 text-xs font-medium transition-colors'
						>
							还没安装？立即下载 Sealos
						</Link>
						<a
							href={target.deployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='console_click'
							data-template-slug={target.trackTemplateSlug}
							data-track-label='blog_sidebar_web_deploy'
							data-web-intercept='bypass'
							className='text-muted-foreground hover:text-foreground pt-0.5 text-center text-xs underline-offset-4 transition-colors hover:underline'
						>
							继续在网页控制台部署 →
						</a>
					</>
				) : (
					<>
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='blog_sidebar_download'
							className='bg-brand hover:bg-brand/90 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-white transition-colors'
						>
							<span>下载 Sealos</span>
						</Link>
						<a
							href={target.deployUrl}
							target='_blank'
							rel='noopener noreferrer'
							data-track='template_click'
							data-template-slug={target.trackTemplateSlug}
							data-web-intercept='bypass'
							className='border-border text-foreground hover:border-brand hover:text-brand inline-flex w-full items-center justify-center gap-1.5 rounded-full border bg-white px-3.5 py-1.5 text-xs font-medium transition-colors'
						>
							<span>{target.primaryCtaLabel}</span>
							<Icon
								src={ArrowUpRightIcon}
								className='size-3.5 shrink-0'
								aria-hidden
							/>
						</a>
					</>
				)}

				{enabled &&
					(directLinks.length > 0 ? (
						<div className='border-border mt-1 flex flex-col gap-1.5 border-t pt-2.5'>
							<p className='text-muted-foreground text-[11px] font-medium'>直接下载 Sealos</p>
							{directLinks.map((item) => (
								<a
									key={item.label}
									href={item.href}
									download
									data-desktop-download=''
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

export function BlogMobileStickyBar({ target, sourcePath }: { target: BlogConversionTarget; sourcePath?: string }) {
	const downloadsHref = buildDownloadsHrefForIntercept(sourcePath, target.templateName ?? null);

	return (
		<aside
			aria-label='下载 Sealos 悬浮栏'
			data-mobile-sticky-bar=''
			className='border-border fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-md lg:hidden'
		>
			<div className='mx-auto flex max-w-3xl items-center justify-between gap-3'>
				<div className='min-w-0 flex-1'>
					<p className='text-foreground truncate text-xs font-semibold sm:text-sm'>
						{target.templateLabel ? `下载 Sealos 部署 ${target.templateLabel}` : '下载 Sealos 体验本文方案'}
					</p>
					<p className='text-muted-foreground truncate text-[11px] sm:text-xs'>
						首次下载登录并完成实名，赠 ¥10 余额
					</p>
				</div>
				<Link
					href={downloadsHref}
					data-track='cta_click'
					data-track-label='blog_mobile_sticky_download'
					className='bg-brand hover:bg-brand/90 inline-flex shrink-0 items-center rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
				>
					下载 Sealos
				</Link>
			</div>
		</aside>
	);
}
