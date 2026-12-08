import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { TEMPLATE_CENTER_URL } from '@/libs/utils/console-links';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';

export function CTASection({
	downloads,
	enabled,
	templateTrackSlug,
}: {
	downloads: DesktopDownloads;
	enabled: boolean;
	templateTrackSlug: string;
}) {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-8 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>Sealos</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						注册即领免费额度，30 秒开启云原生开发之旅。
					</p>
				</div>
			</div>
			<div className='flex flex-col items-start gap-3'>
				<DownloadButtons
					downloads={downloads}
					enabled={enabled}
					align='start'
				/>
				<LandingOutlineButton
					href={TEMPLATE_CENTER_URL}
					target='_blank'
					rel='noopener noreferrer'
					size='md'
					data-track='template_click'
					data-template-slug={templateTrackSlug}
				>
					应用模板一键部署
				</LandingOutlineButton>
			</div>
		</div>
	);
}
