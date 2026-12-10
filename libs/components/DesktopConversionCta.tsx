import type React from 'react';
import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { ArrowUpRightIcon } from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { SealosTemplateDeeplinkAnchor } from '@/libs/components/SealosTemplateDeeplinkAnchor';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';
import { TEMPLATE_CENTER_URL } from '@/libs/utils/console-links';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { cn } from '@/libs/utils/styling';

type DesktopConversionCtaProps = {
	ariaLabel: string;
	title: string;
	description: React.ReactNode;
	downloads: DesktopDownloads;
	enabled: boolean;
	templateSlug?: string;
	deeplinkHref?: string | null;
	deeplinkButtonText?: string;
	downloadsHref?: string;
	downloadsButtonText?: string;
	deployHref?: string | null;
	deployButtonText?: string;
	appStoreTrackLabel: string;
	appStoreButtonText: string;
	className?: string;
};

export function DesktopConversionCta({
	ariaLabel,
	title,
	description,
	downloads,
	enabled,
	templateSlug,
	deeplinkHref,
	deeplinkButtonText = '在 Sealos 中一键部署',
	downloadsHref,
	downloadsButtonText = '还没安装？立即下载 Sealos',
	deployHref = TEMPLATE_CENTER_URL,
	deployButtonText = '应用模板一键部署',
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
					{deeplinkHref && templateSlug && (
						<div className='flex flex-wrap items-center gap-3'>
							<SealosTemplateDeeplinkAnchor
								deeplinkHref={deeplinkHref}
								mobileHref={deployHref ?? downloadsHref ?? '/downloads'}
								data-track='template_click'
								data-template-slug={templateSlug}
								data-track-label='conversion_cta_deeplink'
								className='bg-brand hover:bg-brand/90 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium text-white transition-colors'
							>
								<span>{deeplinkButtonText}</span>
								<Icon
									src={ArrowUpRightIcon}
									className='size-4 shrink-0'
									aria-hidden
								/>
							</SealosTemplateDeeplinkAnchor>
							{downloadsHref && (
								<Link
									href={downloadsHref}
									data-track='cta_click'
									data-track-label='conversion_cta_downloads'
									className='border-brand/40 text-brand hover:bg-blue-50/70 inline-flex items-center rounded-full border bg-white px-4 py-2 text-sm font-medium transition-colors'
								>
									{downloadsButtonText}
								</Link>
							)}
						</div>
					)}
					<DownloadButtons
						downloads={downloads}
						enabled={enabled}
						align='start'
					/>
					<div className='flex flex-wrap items-center gap-3'>
						{deployHref &&
							templateSlug &&
							(deeplinkHref ? (
								<a
									href={deployHref}
									target='_blank'
									rel='noopener noreferrer'
									data-track='console_click'
									data-template-slug={templateSlug}
									data-track-label='conversion_cta_web_deploy'
									data-web-intercept='bypass'
									className='text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs underline-offset-4 transition-colors hover:underline'
								>
									<span>{deployButtonText}</span>
								</a>
							) : (
								<LandingOutlineButton
									href={deployHref}
									target='_blank'
									rel='noopener noreferrer'
									size='md'
									data-track='template_click'
									data-template-slug={templateSlug}
								>
									{deployButtonText}
								</LandingOutlineButton>
							))}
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
				</div>
			</div>
		</section>
	);
}
