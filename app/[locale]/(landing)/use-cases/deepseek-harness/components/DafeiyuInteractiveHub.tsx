'use client';

import React from 'react';
import type { DafeiyuTierId } from '@/libs/pricing/deepseek-harness';
import { DAFEIYU_SOLUTIONS, type DafeiyuSolutionKey } from '../utils/solutions.config';
import { CostEstimatorClient } from './CostEstimatorClient';
import { DafeiyuDesktopDemo } from './DafeiyuDesktopDemo';

export function DafeiyuInteractiveHub() {
	const [activeSolution, setActiveSolution] = React.useState<DafeiyuSolutionKey>('astrbot');
	const [activeTierId, setActiveTierId] = React.useState<DafeiyuTierId>('astrbot-basic');

	React.useEffect(() => {
		const syncFromHash = () => {
			if (window.location.hash === '#maibot') {
				setActiveSolution('maibot');
				setActiveTierId('maibot-companion');
			}
		};
		syncFromHash();
		window.addEventListener('hashchange', syncFromHash);
		return () => window.removeEventListener('hashchange', syncFromHash);
	}, []);

	const handleSelectSolution = React.useCallback((nextSolution: DafeiyuSolutionKey) => {
		setActiveSolution(nextSolution);
		setActiveTierId(DAFEIYU_SOLUTIONS[nextSolution].tierId);
	}, []);

	return (
		<>
			<div className='bg-[#fafafa]'>
				<DafeiyuDesktopDemo
					activeSolution={activeSolution}
					onSelectSolution={handleSelectSolution}
				/>
			</div>

			<section
				id='cost-estimator'
				className='scroll-mt-20 border-t border-zinc-200/70 bg-white py-20 lg:py-24'
			>
				<div className='mx-auto max-w-[1100px] px-6'>
					<div className='mx-auto max-w-2xl text-center'>
						<h2 className='text-foreground text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[36px]'>
							最低 ¥4.72 起/月，邀同学几乎 0 元养
						</h2>
						<p className='mt-3 text-sm leading-relaxed text-zinc-500 sm:text-base'>
							按秒计费透明可算，首登实名送体验金，拉上同学一起免费常驻。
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
