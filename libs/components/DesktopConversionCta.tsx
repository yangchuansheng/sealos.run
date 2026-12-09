import type React from 'react';
import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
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
					<DownloadButtons
						downloads={downloads}
						enabled={enabled}
						align='start'
					/>
					<div className='flex flex-wrap items-center gap-3'>
						{deployHref && templateSlug && (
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
				</div>
			</div>
		</section>
	);
}
