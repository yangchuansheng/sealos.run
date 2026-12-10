import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { DownloadButtons } from '../../../downloads/components/DownloadButtons';

export function CTASection({
	downloads,
	downloadsEnabled,
}: {
	downloads: DesktopDownloads;
	downloadsEnabled: boolean;
}) {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-10 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>按量付费 · 即开即用</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						告别预付费捆绑，享受<span className='text-brand'>极致</span>
						的云成本效益
					</p>
				</div>
			</div>
			<div className='flex w-full flex-col items-start gap-3 sm:w-auto lg:items-end'>
				<DownloadButtons
					downloads={downloads}
					enabled={downloadsEnabled}
					align='start'
				/>
				<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row'>
					<LandingOutlineButton
						href='https://cloud.sealos.run/'
						target='_blank'
						rel='noopener noreferrer'
						size='md'
						data-track-label='payg_cta_console'
						className='w-full sm:w-auto'
					>
						立即免费开始（网页端）
					</LandingOutlineButton>
					<LandingOutlineButton
						href='/products/app-store'
						size='md'
						borderStyle='dashed'
						showIcon={false}
						className='w-full sm:w-auto'
						data-track='cta_click'
						data-track-label='payg_cta_appstore'
					>
						浏览应用模板一键部署
					</LandingOutlineButton>
				</div>
			</div>
		</div>
	);
}
