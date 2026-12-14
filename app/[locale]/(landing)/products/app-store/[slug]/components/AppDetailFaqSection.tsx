import { ChevronDownIcon } from '@/assets/icons';
import { type AppDetailFaqItem, formatInlineTitlePhrase } from '@/libs/appstore/faq';
import { Icon } from '@/libs/components/ui/icon';

interface AppDetailFaqSectionProps {
	title: string;
	faqs: readonly AppDetailFaqItem[];
}

export function AppDetailFaqSection({ title, faqs }: AppDetailFaqSectionProps) {
	if (faqs.length === 0) {
		return null;
	}

	return (
		<section
			id='faq'
			aria-labelledby='app-detail-faq-heading'
			className='border-border border-t-hairline mt-12 scroll-mt-24 border-t pt-10'
		>
			<h2
				id='app-detail-faq-heading'
				className='text-foreground text-xl font-semibold sm:text-2xl'
			>
				{formatInlineTitlePhrase('关于部署', title, '的常见问题')}
			</h2>
			<div className='border-border border-hairline bg-card mt-6 overflow-hidden rounded-xl border'>
				{faqs.map((faq, index) => (
					<details
						key={faq.question}
						open={index === 0}
						className='border-border border-b-hairline group border-b last:border-b-0'
					>
						<summary className='text-foreground hover:bg-muted/50 flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium transition-colors sm:text-base [&::-webkit-details-marker]:hidden'>
							<span>{faq.question}</span>
							<span className='bg-muted text-muted-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-open:rotate-180'>
								<Icon
									src={ChevronDownIcon}
									className='size-3.5'
									aria-hidden
								/>
							</span>
						</summary>
						<p className='text-muted-foreground px-5 pb-4 text-sm leading-relaxed'>{faq.answer}</p>
					</details>
				))}
			</div>
		</section>
	);
}
