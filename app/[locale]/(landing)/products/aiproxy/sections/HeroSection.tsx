import Image from 'next/image';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';
import { HeroBgImage } from '../assets';

export function HeroSection({ modelCount }: { modelCount: number }) {
	return (
		<div className='relative flex min-h-120 flex-col gap-12 py-12'>
			<div className='absolute -z-10 h-full w-full'>
				<Image
					src={HeroBgImage}
					alt=''
					className='h-full overflow-visible object-cover object-[2.5rem_50%] sm:object-[12.5rem_50%] md:object-[20rem_50%] lg:object-[25rem_0%] xl:object-[25rem_7.5%]'
					fill
				/>
			</div>

			<div className='flex flex-col gap-6 pt-14'>
				<h1 className='text-4xl font-semibold lg:text-5xl'>
					<span className='text-brand'>AI 模型</span>
					统一接入平台
				</h1>
				<p className='text-muted-foreground max-w-2xl text-lg lg:text-xl'>
					一键生成 API Key，覆盖 {modelCount} 款语言 / 语音 / 图片 / 视频等多模态模型，统一计费与用量监控。
				</p>
			</div>
			<div className='flex flex-col items-start gap-2.5'>
				<div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
					<Link
						href='/downloads?from=/products/aiproxy'
						data-track='cta_click'
						data-track-label='aiproxy_hero_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						下载 Sealos
					</Link>
					<LandingOutlineButton
						href='#models-section'
						size='lg'
						borderStyle='dashed'
						showIcon={false}
					>
						模型广场
					</LandingOutlineButton>
				</div>
				<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
			</div>
		</div>
	);
}
