'use client';

import React from 'react';
import { SolutionsLeadDialog } from '@/app/[locale]/(landing)/solutions/components/SolutionsLeadDialog';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';

type CTASectionProps = {
	contactFormConfig: {
		endpoint: string;
		version: string;
	};
};

export function CTASection({ contactFormConfig }: CTASectionProps) {
	const [open, setOpen] = React.useState(false);

	return (
		<>
			<div className='flex w-full flex-col items-start justify-between gap-12 lg:flex-row lg:items-end'>
				<div className='flex flex-col items-start justify-between gap-4'>
					<p className='text-xl font-medium whitespace-pre-wrap'>Sealos 企业私有云</p>
					<div className='flex flex-col justify-center'>
						<p className='text-2xl font-semibold text-balance whitespace-pre-wrap sm:text-3xl lg:text-4xl'>
							轻松实现复杂开发流程，让创意
							<span className='text-brand'>触手可及</span>
						</p>
					</div>
				</div>
				<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap'>
					<LandingOutlineButton
						href='#solutions-lead-dialog'
						size='lg'
						className='w-full sm:w-auto'
						onClick={(event) => {
							event.preventDefault();
							setOpen(true);
						}}
					>
						获取私有化方案
					</LandingOutlineButton>
					<LandingOutlineButton
						href='/docs/private-cloud/operations'
						size='lg'
						borderStyle='dashed'
						showIcon={false}
						className='w-full sm:w-auto'
					>
						查看运维文档
					</LandingOutlineButton>
					<LandingOutlineButton
						href='https://cloud.sealos.run/'
						target='_blank'
						rel='noopener noreferrer'
						size='lg'
						borderStyle='dashed'
						showIcon={false}
						data-track-label='private_cloud_public_console'
						className='w-full sm:w-auto'
					>
						免费体验公有云
					</LandingOutlineButton>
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
