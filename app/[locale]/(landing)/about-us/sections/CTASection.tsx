import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Config } from '@/libs/config';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';

export function CTASection({ downloads, enabled }: { downloads: DesktopDownloads; enabled: boolean }) {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-8 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>Sealos</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						轻松实现复杂开发流程，让创意
						<span className='text-brand'>触手可及</span>
					</p>
				</div>
			</div>
			<div className='flex flex-col items-start gap-3'>
				<DownloadButtons
					downloads={downloads}
					enabled={enabled}
					align='start'
				/>
				<div className='flex flex-wrap items-center gap-3'>
					<LandingOutlineButton
						href={Config.components.navbar.webConsoleLink}
						target='_blank'
						rel='noopener noreferrer'
						size='md'
						data-track='console_click'
						data-track-label='about_bottom_console'
					>
						免费体验控制台
					</LandingOutlineButton>
					<LandingOutlineButton
						href='/products/app-store'
						size='md'
						borderStyle='dashed'
						showIcon={false}
						data-track='cta_click'
						data-track-label='about_bottom_appstore'
					>
						浏览应用商店
					</LandingOutlineButton>
				</div>
			</div>
		</div>
	);
}
