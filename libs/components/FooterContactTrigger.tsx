'use client';

import React from 'react';
import { SolutionsLeadDialog } from '@/app/[locale]/(landing)/solutions/components/SolutionsLeadDialog';

interface FooterContactTriggerProps {
	label: string;
	endpoint: string;
	formVersion: string;
	trackLabel?: string;
}

export function FooterContactTrigger({ label, endpoint, formVersion, trackLabel }: FooterContactTriggerProps) {
	const [open, setOpen] = React.useState(false);

	return (
		<>
			<button
				type='button'
				onClick={() => setOpen(true)}
				data-track={trackLabel ? 'cta_click' : undefined}
				data-track-label={trackLabel}
				className='cursor-pointer text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
			>
				{label}
			</button>
			<SolutionsLeadDialog
				endpoint={endpoint}
				formVersion={formVersion}
				open={open}
				onOpenChange={setOpen}
			/>
		</>
	);
}
