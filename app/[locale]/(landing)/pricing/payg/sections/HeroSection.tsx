import Image from 'next/image';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Badge } from '@/libs/components/ui/badge';
import { Link } from '@/libs/i18n/navigation';
import { HeroBgImage } from '../../assets';
import { formatUnitPriceCny, getLowestCpuRegionMeta } from '../utils/payg.config';

export function HeroSection() {
	const lowestCpuRegion = getLowestCpuRegionMeta();
	const lowestCpuPrice = formatUnitPriceCny(lowestCpuRegion.prices.cpuCoreHour);
	const highlights = ['超低单价', '即开即用', '计算按运行时长计费', '首次下载登录并完成实名，赠 ¥10 余额'];

	return (
		<div className='relative flex min-h-128 w-full flex-col justify-end gap-6 py-20 lg:py-28'>
			<div className='pointer-events-none absolute inset-0 -z-10 -translate-y-24 transform lg:translate-y-0'>
				<Image
					src={HeroBgImage}
					alt=''
					fill
					className='overflow-visible object-cover object-center lg:object-right'
					priority
				/>
			</div>

			<div className='relative z-10 flex flex-col gap-6'>
				<h1 className='text-5xl leading-none font-semibold'>
					低成本云服务器，
					<span className='text-brand'>用多少付多少</span>
				</h1>
				<p className='text-muted-foreground max-w-xl text-lg'>
					按小时计费，CPU 低至 {lowestCpuPrice}/核·小时（{lowestCpuRegion.label}
					），0.5 核轻量配置即可起步。暂停应用后，计算费用通常会停止，保留的存储卷仍可能计费。{' '}
					<Link
						href='/docs/billing'
						className='text-brand underline underline-offset-4'
					>
						查看计价标准
					</Link>
				</p>

				<div className='flex flex-wrap items-center gap-2'>
					{highlights.map((text) => (
						<Badge
							key={text}
							variant='outline'
						>
							<span className='bg-brand size-1.5 shrink-0 rounded-full' />
							<span className='text-foreground'>{text}</span>
						</Badge>
					))}
				</div>

				<div className='flex flex-col items-start gap-3 pt-2'>
					<div className='flex flex-wrap items-center gap-3'>
						<Link
							href='/downloads?from=/pricing/payg'
							data-track='cta_click'
							data-track-label='payg_hero_download'
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							下载 Sealos
						</Link>
						<LandingOutlineButton
							href='/products/app-store'
							size='md'
							borderStyle='dashed'
							showIcon={false}
							data-track='cta_click'
							data-track-label='payg_hero_appstore'
						>
							浏览应用模板一键部署
						</LandingOutlineButton>
					</div>
					<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
				</div>
			</div>
		</div>
	);
}
