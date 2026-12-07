'use client';

import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';

export function CTASection() {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-12 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>Sealos 应用商店</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						全品类中间件开箱即用，
						<span className='text-brand'>0 配置</span>构建云原生生态
					</p>
				</div>
			</div>
			<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row'>
				<LandingOutlineButton
					href='https://cloud.sealos.run/?openapp=system-template'
					target='_blank'
					rel='noopener noreferrer'
					size='lg'
					className='w-full sm:w-auto'
				>
					立即免费部署
				</LandingOutlineButton>
				<LandingOutlineButton
					href='/docs/guides/appstore'
					size='lg'
					borderStyle='dashed'
					showIcon={false}
					className='w-full sm:w-auto'
				>
					查看使用指南
				</LandingOutlineButton>
			</div>
		</div>
	);
}
