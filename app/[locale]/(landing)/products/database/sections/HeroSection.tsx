import Image from 'next/image';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';
import { HeroBgImage } from '../assets';

type HeroSectionProps = {
	downloadsHref: string;
	docHref: string;
};

export function HeroSection({ downloadsHref, docHref }: HeroSectionProps) {
	return (
		<div className='relative flex min-h-80 flex-col gap-12 py-12 lg:flex-row lg:items-center'>
			<div className='pointer-events-none absolute right-0 h-[150%] w-full lg:h-[200%]'>
				<Image
					src={HeroBgImage}
					alt='云原生数据库'
					className='overflow-visible object-cover object-[32%] lg:object-contain lg:object-[20rem_5rem] xl:object-[30rem_5rem]'
					fill
				/>
			</div>

			<div className='relative z-10 flex flex-1 flex-col gap-6'>
				<h1 className='text-4xl font-semibold lg:text-5xl'>云数据库</h1>
				<p className='text-muted-foreground max-w-2xl text-base sm:text-lg'>
					一键部署 MySQL、PostgreSQL、Redis、MongoDB 等数据库服务，内置自动备份、故障自愈、
					监控告警与按量计费，适合生产环境快速上线。
				</p>
				<div className='flex flex-col items-start gap-2.5'>
					<div className='flex flex-wrap items-center gap-4'>
						<Link
							href={downloadsHref}
							data-track='cta_click'
							data-track-label='database_hero_download'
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
							data-track-label='database_hero_docs'
						>
							查看文档
						</LandingOutlineButton>
					</div>
					<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
				</div>
			</div>
		</div>
	);
}
