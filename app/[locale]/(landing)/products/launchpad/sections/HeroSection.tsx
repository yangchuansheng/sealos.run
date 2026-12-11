import Image from 'next/image';
import { LaunchpadBoxImage } from '@/assets/app-boxes';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';
import { calculateZeaburTierCost, ZEABUR_CREDIT_CNY } from '@/libs/pricing/migrate-from-zeabur';
import { formatCny, MONTHLY_HOURS, unitPricesByRegion } from '@/libs/pricing/payg-prices';
import { Hero1Image, Hero2Image, Hero3Image, HeroBgImage } from '../assets';

export function HeroSection() {
	const liteWithPortMonthly =
		calculateZeaburTierCost('lite', 'bja').monthlyTotal + MONTHLY_HOURS * unitPricesByRegion.bja.portHour;
	const liteMonthlyPrice = formatCny(liteWithPortMonthly);

	return (
		<div className='flex flex-col items-center gap-8 py-12'>
			<div className='absolute top-0 -z-10 h-96 w-full opacity-60'>
				<Image
					src={HeroBgImage}
					className='overflow-visible object-cover object-top lg:object-contain'
					alt=''
					fill
				/>
			</div>

			<div className='flex flex-col items-center gap-6'>
				<div className='flex flex-col items-center gap-6 sm:flex-row'>
					<Image
						src={LaunchpadBoxImage}
						alt='App Launchpad'
						className='size-24'
					/>
					<h1 className='text-4xl font-semibold sm:text-5xl'>Docker 应用部署</h1>
				</div>
				<p className='text-muted-foreground max-w-3xl text-center text-base sm:text-lg'>
					无需编写 YAML，填镜像地址、端口、环境变量与持久存储即可上线；先用临时访问地址验证再绑正式域名，
					支持自动 HTTPS、弹性伸缩与按量计费。
				</p>
			</div>
			<div className='flex flex-col items-center gap-4'>
				<div className='flex flex-wrap items-center justify-center gap-4'>
					<Link
						href='/downloads?from=/products/launchpad'
						data-track='cta_click'
						data-track-label='launchpad_hero_download'
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						下载 Sealos
					</Link>
					<LandingOutlineButton
						href='/docs/getting-started/deploy-docker-image'
						size='lg'
						borderStyle='dashed'
						showIcon={false}
						data-track='cta_click'
						data-track-label='launchpad_guide'
					>
						查看镜像部署指南
					</LandingOutlineButton>
				</div>
				<p className='inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border border-zinc-200/85 bg-white/90 px-4 py-1.5 text-center text-xs font-medium text-zinc-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:rounded-full sm:text-sm'>
					<span className='text-brand font-semibold'>
						首次下载登录并完成实名，赠 ¥{ZEABUR_CREDIT_CNY} 余额
					</span>
					<span
						aria-hidden='true'
						className='text-zinc-300'
					>
						·
					</span>
					<span>轻量容器（含 1 个公网端口）预估 {liteMonthlyPrice}/月起</span>
					<span
						aria-hidden='true'
						className='text-zinc-300'
					>
						·
					</span>
					<span>无固定月租</span>
				</p>
			</div>
			<div
				className='relative mt-12 w-full'
				style={{
					maskImage: 'linear-gradient(to bottom, black, transparent)',
					WebkitMaskImage: 'linear-gradient(to bottom, black, transparent)',
				}}
			>
				<div className='relative flex items-end justify-center'>
					<div
						className='relative w-full scale-80'
						style={{ transformOrigin: 'center bottom' }}
					>
						<Image
							src={Hero1Image}
							alt='应用部署配置页面 1'
							className='w-full'
						/>
					</div>
					<div className='relative z-10 -mx-56 w-full md:-mx-96 lg:-mx-128'>
						<Image
							src={Hero2Image}
							alt='应用部署配置页面 2'
							className='w-full'
						/>
					</div>
					<div
						className='relative w-full scale-80'
						style={{ transformOrigin: 'center bottom' }}
					>
						<Image
							src={Hero3Image}
							alt='应用部署配置页面 3'
							className='w-full'
						/>
					</div>
				</div>
			</div>
		</div>
	);
}
