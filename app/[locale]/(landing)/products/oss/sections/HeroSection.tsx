import Image from 'next/image';
import { OssBoxImage } from '@/assets/app-boxes';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';
import { HeroBgImage } from '../assets';

type HeroSectionProps = {
	downloadsHref: string;
	docHref: string;
};

export function HeroSection({ downloadsHref, docHref }: HeroSectionProps) {
	return (
		<div className='flex flex-col py-12'>
			<div className='flex flex-col items-start lg:flex-row lg:items-center'>
				<div className='flex flex-1 flex-col'>
					<p className='text-2xl font-medium'>
						兼容
						<span className='text-brand'> S3 </span>协议
					</p>
					<h1 className='mt-6 text-4xl font-semibold lg:text-5xl'>S3 对象存储</h1>

					<p className='text-muted-foreground mt-8 max-w-3xl text-lg lg:text-xl'>
						兼容主流 S3 协议与工具链，适用于静态资源托管、数据备份归档和 AI 数据集存储。按需付费，从 GB 到
						PB 无缝扩展。
					</p>
					<div className='mt-8 flex flex-col items-start gap-2.5'>
						<div className='flex flex-wrap items-center gap-4'>
							<Link
								href={downloadsHref}
								data-track='cta_click'
								data-track-label='oss_hero_download'
								className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
							>
								下载 Sealos
							</Link>
							<LandingOutlineButton
								href={docHref}
								size='lg'
								borderStyle='dashed'
								showIcon={false}
								data-track='cta_click'
								data-track-label='oss_hero_docs'
							>
								查看文档
							</LandingOutlineButton>
						</div>
						<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
					</div>
				</div>
				<div className='mr-52.75 mb-12 hidden shrink-0 self-end lg:block'>
					<Image
						src={OssBoxImage}
						alt='对象存储'
						className='size-36'
					/>
				</div>
			</div>

			<div className='relative min-h-80'>
				<div className='absolute top-0 -z-10 h-full w-full'>
					<Image
						src={HeroBgImage}
						className='overflow-visible object-cover object-center'
						alt=''
						fill
					/>
				</div>
			</div>
		</div>
	);
}
