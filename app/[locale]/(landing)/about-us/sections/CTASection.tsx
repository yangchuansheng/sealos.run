import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';

export function CTASection() {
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
				<div className='flex flex-wrap items-center gap-3'>
					<Link
						href='/downloads?from=/about-us'
						data-track='cta_click'
						data-track-label='about_bottom_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						下载 Sealos
					</Link>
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
				<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
			</div>
		</div>
	);
}
