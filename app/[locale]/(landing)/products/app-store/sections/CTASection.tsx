import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';

export function CTASection() {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-10 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>Sealos 应用商店</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						全品类中间件开箱即用，
						<span className='text-brand'>0 配置</span>构建云原生生态
					</p>
				</div>
			</div>
			<div className='flex w-full flex-col items-start gap-2.5 sm:w-auto'>
				<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center'>
					<Link
						href='/downloads?from=/products/app-store'
						data-track='cta_click'
						data-track-label='appstore_bottom_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 w-full items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff] sm:w-auto'
					>
						下载 Sealos
					</Link>
					<LandingOutlineButton
						href='/docs/guides/appstore'
						size='lg'
						borderStyle='dashed'
						showIcon={false}
						className='w-full sm:w-auto'
						data-track='cta_click'
						data-track-label='appstore_bottom_guide'
					>
						查看使用指南
					</LandingOutlineButton>
				</div>
				<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
			</div>
		</div>
	);
}
