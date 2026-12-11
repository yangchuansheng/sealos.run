import type React from 'react';
import { ArrowUpRightIcon } from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';

type DesktopConversionCtaProps = {
	ariaLabel: string;
	title: string;
	description: React.ReactNode;
	templateSlug?: string;
	deeplinkHref?: string | null;
	deeplinkButtonText?: string;
	downloadsHref?: string;
	downloadsButtonText?: string;
	downloadsTrackLabel?: string;
	appStoreTrackLabel: string;
	appStoreButtonText: string;
	className?: string;
};

export function DesktopConversionCta({
	ariaLabel,
	title,
	description,
	templateSlug,
	deeplinkHref,
	deeplinkButtonText = '已安装？直接打开 Sealos',
	downloadsHref = '/downloads',
	downloadsButtonText = '下载 Sealos',
	downloadsTrackLabel = 'conversion_cta_downloads',
	appStoreTrackLabel,
	appStoreButtonText,
	className,
}: DesktopConversionCtaProps) {
	return (
		<section
			aria-label={ariaLabel}
			className={cn('border-border bg-muted/40 rounded-2xl border p-6 sm:p-8', className)}
		>
			<div className='flex flex-col gap-5'>
				<div className='flex flex-col gap-2'>
					<p className='text-brand text-xs font-medium tracking-wide'>立即上手 Sealos</p>
					<h2 className='text-foreground text-xl font-semibold sm:text-2xl'>{title}</h2>
					<p className='text-muted-foreground text-sm leading-relaxed sm:text-base'>{description}</p>
				</div>

				<div className='flex flex-col items-start gap-3'>
					<div className='flex flex-wrap items-center gap-3'>
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label={downloadsTrackLabel}
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							{downloadsButtonText}
						</Link>
						{deeplinkHref && templateSlug && (
							<a
								href={deeplinkHref}
								data-track='template_click'
								data-template-slug={templateSlug}
								data-track-label='conversion_cta_deeplink'
								className='desktop-deeplink border-brand/40 text-brand hover:bg-blue-50/70 hidden h-11 items-center gap-1.5 rounded-full border bg-white px-5 text-sm font-medium transition-colors lg:inline-flex'
							>
								<span>{deeplinkButtonText}</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-4 shrink-0'
									aria-hidden
								/>
							</a>
						)}
						<LandingOutlineButton
							href='/products/app-store'
							size='md'
							borderStyle='dashed'
							showIcon={false}
							data-track='cta_click'
							data-track-label={appStoreTrackLabel}
						>
							{appStoreButtonText}
						</LandingOutlineButton>
					</div>
					<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
				</div>
			</div>
		</section>
	);
}
