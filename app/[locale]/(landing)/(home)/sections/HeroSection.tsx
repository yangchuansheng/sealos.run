import type { StaticImageData } from 'next/image';
import { DownloadButtons } from '@/app/[locale]/(landing)/downloads/components/DownloadButtons';
import { AlibabaCloudIcon, GoogleCloudIcon, TencentCloudIcon, VolcanoEngineIcon } from '@/assets/app-icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Icon } from '@/libs/components/ui/icon';
import type { DesktopDownloads } from '@/libs/utils/desktop-downloads';
import { HeroBg } from '../components/HeroBg';

const cloudProviders: Array<{ name: string; icon: StaticImageData }> = [
	{
		name: '谷歌云',
		icon: GoogleCloudIcon,
	},
	{
		name: '腾讯云',
		icon: TencentCloudIcon,
	},
	{
		name: '火山引擎',
		icon: VolcanoEngineIcon,
	},
	{
		name: '阿里云',
		icon: AlibabaCloudIcon,
	},
];

export function HeroSection({
	downloads,
	enabled,
	webConsoleHref,
	consoleTrackLabel,
}: {
	downloads: DesktopDownloads;
	enabled: boolean;
	webConsoleHref: string;
	consoleTrackLabel: string;
}) {
	return (
		<div className='relative flex flex-col justify-between'>
			<HeroBg />

			<div className='container flex flex-col justify-between gap-6 px-6 lg:flex-row lg:items-end'>
				<div className='relative z-10 flex flex-1 flex-col gap-3'>
					<div className='flex flex-col-reverse items-start gap-3 sm:flex-row sm:items-center sm:gap-6'>
						<p className='text-2xl leading-none font-semibold md:text-3xl xl:text-4xl'>Sealos 智能云平台</p>
						<div className='flex flex-wrap items-center gap-4'>
							{cloudProviders.map((provider) => (
								<span
									key={provider.name}
									className='flex items-center gap-2 text-sm'
								>
									<Icon
										src={provider.icon}
										className='size-4 saturate-0'
									/>
									{provider.name}
								</span>
							))}
						</div>
					</div>
					<h1 className='text-4xl leading-tight font-semibold sm:text-5xl'>
						极低运维门槛的<span className='text-brand'>应用上线平台</span>
					</h1>
				</div>

				<div className='relative z-10 flex flex-col items-start gap-3'>
					<DownloadButtons
						downloads={downloads}
						enabled={enabled}
						showReward
						align='start'
						trackLabelPrefix='products_hero'
					/>
					<LandingOutlineButton
						href={webConsoleHref}
						target='_blank'
						rel='noopener noreferrer'
						size='md'
						borderStyle='dashed'
						data-track='console_click'
						data-track-label={consoleTrackLabel}
					>
						免费体验控制台
					</LandingOutlineButton>
				</div>
			</div>
		</div>
	);
}
