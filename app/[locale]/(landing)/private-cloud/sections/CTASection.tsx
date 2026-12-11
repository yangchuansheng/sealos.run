'use client';

import React from 'react';
import { SolutionsLeadDialog } from '@/app/[locale]/(landing)/solutions/components/SolutionsLeadDialog';
import { LandingOutlineButton } from '@/libs/components/LandingOutlineButton';
import { Link } from '@/libs/i18n/navigation';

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
					<button
						type='button'
						onClick={() => setOpen(true)}
						className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-14 items-center justify-center rounded-full px-6 text-xl font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						获取私有化方案
					</button>
					<Link
						href='/downloads?from=/private-cloud'
						data-track='cta_click'
						data-track-label='private_cloud_cta_download'
						className='border-brand/50 text-brand hover:bg-blue-50 inline-flex h-14 items-center justify-center rounded-full border bg-white px-6 text-xl font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						下载 Sealos
					</Link>
					<LandingOutlineButton
						href='/docs/private-cloud/operations'
						size='lg'
						borderStyle='dashed'
						showIcon={false}
						className='w-full sm:w-auto'
					>
						查看运维文档
					</LandingOutlineButton>
					<p className='text-muted-foreground w-full text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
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
