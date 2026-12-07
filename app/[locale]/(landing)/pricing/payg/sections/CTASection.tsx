import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';

export function CTASection() {
	return (
		<div className='flex w-full flex-col items-start justify-between gap-12 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>按量付费 · 即开即用</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						告别预付费捆绑，享受<span className='text-brand'>极致</span>
						的云成本效益
					</p>
				</div>
			</div>
			<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row'>
				<LandingOutlineButton
					href='https://cloud.sealos.run/'
					target='_blank'
					rel='noopener noreferrer'
					size='lg'
					className='w-full sm:w-auto'
				>
					立即免费开始
				</LandingOutlineButton>
				<LandingOutlineButton
					href='/'
					size='lg'
					borderStyle='dashed'
					showIcon={false}
					className='w-full sm:w-auto'
				>
					下载桌面端领 ¥10
				</LandingOutlineButton>
			</div>
		</div>
	);
}
