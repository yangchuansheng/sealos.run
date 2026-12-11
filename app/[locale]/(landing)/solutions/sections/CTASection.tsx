'use client';

import React from 'react';
import { Link } from '@/libs/i18n/navigation';
import { SolutionsLeadDialog } from '../components/SolutionsLeadDialog';

type CTASectionProps = {
	contactFormConfig: {
		endpoint: string;
		version: string;
	};
};

export function CTASection({ contactFormConfig }: CTASectionProps) {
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
			<div className='flex w-full flex-col gap-3 sm:w-auto sm:items-end'>
				<div className='flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap'>
					<SolutionsLeadDialog
						endpoint={contactFormConfig.endpoint}
						formVersion={contactFormConfig.version}
						open={open}
						onOpenChange={setOpen}
						trigger={
							<button
								type='button'
								className='bg-[#171717] hover:bg-black active:bg-black inline-flex h-12 items-center justify-center rounded-full px-7 text-base font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
								data-track='cta_click'
								data-track-label='solutions_bottom_consult'
							>
								预约方案咨询
							</button>
						}
					/>
					<Link
						href='/downloads?from=/solutions'
						data-track='cta_click'
						data-track-label='solutions_bottom_download'
						className='border-brand/50 text-brand hover:bg-blue-50 inline-flex h-12 items-center justify-center rounded-full border bg-white px-6 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
					>
						下载 Sealos
					</Link>
				</div>
				<p className='text-muted-foreground text-xs'>首次下载登录并完成实名，赠 ¥10 余额</p>
			</div>
		</div>
	);
}
