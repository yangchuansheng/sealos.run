'use client';

import React from 'react';
import { ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY, type DafeiyuTierId } from '@/libs/pricing/deepseek-harness';
import { CostEstimatorClient } from './CostEstimatorClient';
import { DafeiyuHeroDemo } from './HeroDemo/DafeiyuHeroDemo';

export function DafeiyuInteractiveHub() {
	const [activeTierId, setActiveTierId] = React.useState<DafeiyuTierId>('astrbot-basic');

	React.useEffect(() => {
		const syncFromHash = () => {
			if (window.location.hash === '#maibot') setActiveTierId('maibot-companion');
		};
		syncFromHash();
		window.addEventListener('hashchange', syncFromHash);
		return () => window.removeEventListener('hashchange', syncFromHash);
	}, []);

	return (
		<>
			<div className='bg-[#fafafa]'>
				<DafeiyuHeroDemo />
			</div>

			<section
				id='cost-estimator'
				className='scroll-mt-20 border-t border-zinc-200/70 bg-white py-20 lg:py-24'
			>
				<div className='mx-auto max-w-[1100px] px-6'>
					<div className='mx-auto max-w-2xl text-center'>
						<h2 className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'>
							{ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY}，邀同学几乎 0 元养
						</h2>
						<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
							按秒计费透明可算，首次下载登录并完成实名，赠 ¥10 余额，邀好友一起免费常驻。
						</p>
					</div>

					<CostEstimatorClient
						tierId={activeTierId}
						onTierChange={setActiveTierId}
					/>
				</div>
			</section>
		</>
	);
}
