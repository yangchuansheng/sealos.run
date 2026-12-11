'use client';

import Image from 'next/image';
import React from 'react';
import { SolutionsLeadDialog } from '@/app/[locale]/(landing)/solutions/components/SolutionsLeadDialog';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';
import { HeroBgImage } from '../assets';

type HeroSectionProps = {
	contactFormConfig: {
		endpoint: string;
		version: string;
	};
};

export function HeroSection({ contactFormConfig }: HeroSectionProps) {
	const [open, setOpen] = React.useState(false);

	return (
		<>
			<div className='relative flex min-h-140 flex-col items-end gap-6 py-12 text-right sm:min-h-160'>
				<div className='pointer-events-none absolute inset-0 z-0'>
					<Image
						src={HeroBgImage}
						alt=''
						className='object-contain object-left'
						fill
					/>
				</div>

				<div className='relative z-10 flex flex-col items-end lg:pt-28'>
					<h1 className='text-5xl font-semibold'>
						企业级云原生
						<span className='text-brand'>私有云</span>
					</h1>
					<div className='text-muted-foreground mt-12 flex flex-col'>
						<p className='text-lg'>基于 Sealos 云原生架构，为企业提供安全可控、开箱即用的私有云平台。</p>
						<p className='text-lg'>一键部署 Kubernetes,让云原生触手可及</p>
					</div>
					<div className='mt-20 flex flex-wrap items-center justify-end gap-3 sm:mt-28'>
						<button
							type='button'
							onClick={() => setOpen(true)}
							className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-14 items-center justify-center rounded-full px-6 text-xl font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							获取场景解决方案
						</button>
						<Link
							href='/downloads?from=/private-cloud'
							data-track='cta_click'
							data-track-label='private_cloud_hero_download'
							className='border-brand/50 text-brand hover:bg-blue-50 inline-flex h-14 items-center justify-center rounded-full border bg-white px-6 text-xl font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
						>
							下载 Sealos
						</Link>
						<LandingOutlineButton
							href='/docs/private-cloud'
							size='lg'
							borderStyle='dashed'
							showIcon={false}
						>
							查看私有云文档
						</LandingOutlineButton>
					</div>
					<p className='text-muted-foreground mt-3 text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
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
