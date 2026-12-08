'use client';

import React from 'react';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { SolutionsLeadDialog } from '../components/SolutionsLeadDialog';

type CTASectionProps = {
	contactFormConfig: {
		endpoint: string;
		version: string;
	};
	webConsoleHref: string;
};

export function CTASection({ contactFormConfig, webConsoleHref }: CTASectionProps) {
	const [open, setOpen] = React.useState(false);

	return (
		<div className='flex w-full flex-col items-start justify-between gap-12 lg:flex-row lg:items-end'>
			<div className='flex flex-col items-start justify-between gap-4'>
				<p className='text-xl font-medium whitespace-pre-wrap'>Sealos</p>
				<div className='flex flex-col justify-center'>
					<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
						获取企业专属
						<span className='text-brand'>解决方案</span>
					</p>
				</div>
			</div>
			<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap'>
				<SolutionsLeadDialog
					endpoint={contactFormConfig.endpoint}
					formVersion={contactFormConfig.version}
					open={open}
					onOpenChange={setOpen}
					trigger={
						<LandingOutlineButton
							size='lg'
							className='w-full sm:w-auto'
							data-track='cta_click'
							data-track-label='solutions_bottom_consult'
						>
							预约方案咨询
						</LandingOutlineButton>
					}
				/>
				<LandingOutlineButton
					href={webConsoleHref}
					target='_blank'
					rel='noopener noreferrer'
					size='lg'
					borderStyle='dashed'
					showIcon={false}
					className='w-full sm:w-auto'
					data-track='console_click'
					data-track-label='solutions_bottom_console'
				>
					免费体验公有云
				</LandingOutlineButton>
			</div>
		</div>
	);
}
