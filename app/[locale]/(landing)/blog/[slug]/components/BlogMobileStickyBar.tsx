'use client';

import React from 'react';
import { Link } from '@/libs/i18n/navigation';
import type { BlogConversionTarget } from '@/libs/utils/console-links';
import { buildDownloadsHrefForIntercept } from '@/libs/utils/sealos-deeplink';
import { cn } from '@/libs/utils/styling';

export function BlogMobileStickyBar({ target, sourcePath }: { target: BlogConversionTarget; sourcePath?: string }) {
	const downloadsHref = buildDownloadsHrefForIntercept(sourcePath, target.templateName ?? null);
	const [isVisible, setIsVisible] = React.useState(false);

	React.useEffect(() => {
		const topCta = document.querySelector('[data-blog-top-cta]');
		if (!topCta || typeof IntersectionObserver === 'undefined') {
			return;
		}

		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries[0];
				if (!entry) return;
				setIsVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
			},
			{ threshold: 0 },
		);

		observer.observe(topCta);
		return () => observer.disconnect();
	}, []);

	return (
		<aside
			aria-label='下载 Sealos 悬浮栏'
			aria-hidden={!isVisible}
			data-mobile-sticky-bar=''
			data-visible={isVisible ? 'true' : 'false'}
			className={cn(
				'border-border fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-md transition-all duration-200 lg:hidden',
				isVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0',
			)}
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
					tabIndex={isVisible ? undefined : -1}
					data-track='cta_click'
					data-track-label='blog_mobile_sticky_download'
					className='bg-[#171717] hover:bg-black active:bg-black inline-flex shrink-0 items-center rounded-full px-4 py-2 text-xs font-medium text-white transition-colors sm:text-sm'
				>
					下载 Sealos
				</Link>
			</div>
		</aside>
	);
}
