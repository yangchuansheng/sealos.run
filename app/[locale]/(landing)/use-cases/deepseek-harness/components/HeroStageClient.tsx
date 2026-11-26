'use client';

import type React from 'react';
import downloadStyles from '@/app/[locale]/(landing)/downloads/sections/DownloadContent.module.css';

export interface HeroStageClientProps {
	children: React.ReactNode;
}

export function HeroStageClient({ children }: HeroStageClientProps) {
	return (
		<section
			id='download'
			className='relative isolate overflow-x-clip bg-[#fafafa]'
		>
			<div
				className={downloadStyles['heroGrid']}
				aria-hidden='true'
			/>
			<div className='relative mx-auto max-w-[1100px] px-6 pt-10 pb-8 lg:pt-14 lg:pb-10'>{children}</div>
		</section>
	);
}
