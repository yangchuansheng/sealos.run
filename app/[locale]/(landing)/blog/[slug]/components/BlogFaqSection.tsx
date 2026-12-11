import type { BlogFaqItem } from '@/libs/blog/faq';

export function BlogFaqSection({ faqs }: { faqs: readonly BlogFaqItem[] }) {
	if (faqs.length === 0) return null;

	return (
		<section
			aria-labelledby='blog-faq-heading'
			className='border-border mt-14 border-t pt-10'
		>
			<h2
				id='blog-faq-heading'
				className='text-foreground text-2xl font-semibold'
			>
				常见问题
			</h2>
			<div className='mt-6 space-y-6'>
				{faqs.map((faq, index) => (
					<div key={`${faq.question}-${index}`}>
						<h3 className='text-foreground text-lg font-medium'>{faq.question}</h3>
						<p className='text-muted-foreground mt-2 leading-7'>{faq.answer}</p>
					</div>
				))}
			</div>
		</section>
	);
}
