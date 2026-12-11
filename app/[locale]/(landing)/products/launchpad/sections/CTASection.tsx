import { PlayIcon } from '@/assets/icons';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';

export function CTASection() {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-10 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<div className='text-muted-foreground flex flex-wrap gap-2 text-sm'>
					<span>「一键部署」</span>
					<span>「弹性伸缩」</span>
					<span>「按量计费」</span>
				</div>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						让容器部署变得<span className='text-brand'>简单高效</span>
					</p>
				</div>
				<p className='text-muted-foreground text-sm'>下载 Sealos，无需编写 YAML 即可上线 Docker 容器应用</p>
			</div>
			<div className='flex w-full flex-col items-start gap-2.5 sm:w-auto'>
				<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center'>
					<Link
						href='/downloads?from=/products/launchpad'
						data-track='cta_click'
						data-track-label='launchpad_bottom_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 w-full items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:w-auto'
					>
						下载 Sealos
					</Link>
					<LandingOutlineButton
						href='/docs/getting-started/deploy-docker-image'
						size='lg'
						borderStyle='dashed'
						className='w-full sm:w-auto'
						iconContainerClassName='bg-transparent group-hover:bg-transparent text-foreground group-hover:text-brand'
						icon={PlayIcon}
						data-track='cta_click'
						data-track-label='launchpad_docs'
					>
						查看文档
					</LandingOutlineButton>
				</div>
				<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
			</div>
		</div>
	);
}
