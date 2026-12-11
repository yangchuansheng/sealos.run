'use client';

import Image from 'next/image';
import React from 'react';
import { Link } from '@/libs/i18n/navigation';
import HeroBgImage from '../assets/hero-bg.svg';
import { SolutionsLeadDialog } from '../components/SolutionsLeadDialog';

type HeroSectionProps = {
	contactFormConfig: {
		endpoint: string;
		version: string;
	};
};

const VIEWBOX_WIDTH = 1247;
const VIEWBOX_HEIGHT = 633;

function SolutionsHeroBg() {
	return (
		<div className='w-full'>
			<svg
				className='relative top-0 left-0 h-120 w-full overflow-visible sm:h-140 lg:h-180'
				viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
				preserveAspectRatio='xMidYMin slice'
				role='graphics-symbol'
				style={{
					WebkitMaskImage:
						'radial-gradient(ellipse 70% 80% at 50% 50%, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 10%, rgba(0,0,0,0) 90%)',
					WebkitMaskRepeat: 'no-repeat',
					WebkitMaskSize: '100% 100%',

					maskImage:
						'radial-gradient(ellipse 70% 80% at 50% 50%, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 10%, rgba(0,0,0,0) 90%)',
					maskRepeat: 'no-repeat',
					maskSize: '100% 100%',
				}}
			>
				<foreignObject
					x='0'
					y='0'
					width={VIEWBOX_WIDTH}
					height={VIEWBOX_HEIGHT}
				>
					<Image
						src={HeroBgImage}
						alt=''
						priority
					/>
				</foreignObject>
			</svg>
		</div>
	);
}

export function HeroSection({ contactFormConfig }: HeroSectionProps) {
	const [open, setOpen] = React.useState(false);

	return (
		<>
			<div className='flex w-full flex-col items-center gap-6'>
				<p className='text-muted-foreground text-center text-xl leading-normal font-normal'>
					企业级云原生解决方案
				</p>

				<h1 className='text-foreground text-center text-4xl leading-none font-semibold sm:text-5xl'>
					<span className='text-brand'>一键部署</span>
					<span>，让复杂的 K8s 变得</span>
					<span className='text-brand'>简单易用</span>
				</h1>

				<p className='text-muted-foreground max-w-2xl text-center text-base leading-7 sm:text-lg'>
					从云原生平台建设到 AI 应用落地，帮助企业快速完成基础设施升级与业务上线。
				</p>

				<div className='flex flex-col items-center gap-3'>
					<div className='flex flex-wrap items-center justify-center gap-3'>
						<button
							type='button'
							onClick={() => setOpen(true)}
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							获取行业解决方案
						</button>
						<Link
							href='/downloads?from=/solutions'
							data-track='cta_click'
							data-track-label='solutions_hero_download'
							className='border-brand/50 text-brand hover:bg-blue-50 inline-flex h-12 items-center justify-center rounded-full border bg-white px-6 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							下载 Sealos
						</Link>
					</div>
					<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
				</div>

				<div className='mt-6 w-full'>
					<SolutionsHeroBg />
				</div>
			</div>

			<SolutionsLeadDialog
				endpoint={contactFormConfig.endpoint}
				formVersion={contactFormConfig.version}
				open={open}
				onOpenChange={setOpen}
			/>
		</>
	);
}
