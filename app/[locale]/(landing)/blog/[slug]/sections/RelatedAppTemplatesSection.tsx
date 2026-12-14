import { AppStoreIcon } from '@/app/[locale]/(landing)/products/app-store/components/AppStoreIcon';
import { FlatArrowRightIcon } from '@/assets/icons';
import type { AppStoreTemplateLinkCandidate } from '@/libs/appstore/blog-links';
import { APPSTORE_CATEGORY_LABELS } from '@/libs/appstore/constants';
import { formatInlineTitlePhrase } from '@/libs/appstore/faq';
import { Badge } from '@/libs/components/ui/badge';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';

interface RelatedAppTemplatesSectionProps {
	templates: readonly AppStoreTemplateLinkCandidate[];
}

export function RelatedAppTemplatesSection({ templates }: RelatedAppTemplatesSectionProps) {
	if (templates.length === 0) {
		return null;
	}

	return (
		<section
			aria-labelledby='blog-related-templates-heading'
			className='border-border border-t-hairline mt-12 border-t pt-8'
		>
			<div className='flex items-center justify-between gap-4'>
				<h2
					id='blog-related-templates-heading'
					className='text-foreground text-xl font-semibold'
				>
					本文涉及的 Sealos 应用模板
				</h2>
				<Link
					href='/products/app-store'
					className='text-brand shrink-0 text-sm font-medium hover:underline'
				>
					浏览全部模板 →
				</Link>
			</div>

			<div className='mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2'>
				{templates.map((item) => (
					<Link
						key={item.slug}
						href={`/products/app-store/${item.slug}`}
						data-track='cta_click'
						data-track-label={`blog_related_appstore_${item.slug}`}
						className='border-border border-hairline bg-card hover:border-brand group flex flex-col gap-3 rounded-xl border p-4 transition-colors hover:shadow-xs'
					>
						<div className='flex items-center gap-3'>
							<div className='bg-muted flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg'>
								<AppStoreIcon
									alt={item.title}
									src={item.thumbnail}
									className='size-7'
									imageClassName='object-contain'
									fallbackClassName='size-7'
								/>
							</div>
							<div className='min-w-0 flex-1'>
								<p className='text-foreground group-hover:text-brand truncate text-sm font-medium transition-colors'>
									{formatInlineTitlePhrase('', item.title, '一键部署模板')}
								</p>
								{item.starsText && <p className='text-muted-foreground text-xs'>{item.starsText}</p>}
							</div>
							<Icon
								src={FlatArrowRightIcon}
								className='text-muted-foreground group-hover:text-brand size-4 shrink-0 transition-colors'
								aria-hidden
							/>
						</div>

						<p className='text-muted-foreground line-clamp-2 text-xs leading-relaxed'>{item.description}</p>

						<div className='mt-auto'>
							<Badge
								className='bg-accent text-muted-foreground rounded-sm border-none'
								size='sm'
							>
								{APPSTORE_CATEGORY_LABELS[item.category]}
							</Badge>
						</div>
					</Link>
				))}
			</div>
		</section>
	);
}
