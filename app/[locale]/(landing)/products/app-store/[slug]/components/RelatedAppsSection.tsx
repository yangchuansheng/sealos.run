import { APPSTORE_CATEGORY_LABELS } from '@/libs/appstore/constants';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import { Badge } from '@/libs/components/ui/badge';
import { Link } from '@/libs/i18n/navigation';
import { AppStoreIcon } from '../../components/AppStoreIcon';

export function RelatedAppsSection({ templates }: { templates: AppStoreTemplate[] }) {
	if (templates.length === 0) {
		return null;
	}

	return (
		<section className='border-border border-t-hairline mt-14 border-t pt-12'>
			<div className='flex items-center justify-between gap-4'>
				<h2 className='text-foreground text-xl font-semibold sm:text-2xl'>相关应用推荐</h2>
				<Link
					href='/products/app-store'
					className='text-brand text-sm font-medium hover:underline'
				>
					查看全部应用 →
				</Link>
			</div>

			<div className='mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
				{templates.map((item) => (
					<Link
						key={item.slug}
						href={`/products/app-store/${item.slug}`}
						className='border-border border-hairline hover:border-brand flex flex-col gap-3 rounded-xl border bg-white p-4 transition-colors hover:shadow-xs'
					>
						<div className='flex items-center gap-3'>
							<div className='flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-50'>
								<AppStoreIcon
									alt={item.title}
									src={item.thumbnail}
									className='size-7'
									imageClassName='object-contain'
									fallbackClassName='size-7'
								/>
							</div>
							<div className='min-w-0 flex-1'>
								<p className='text-foreground truncate text-sm font-medium'>{item.title}</p>
								{item.starsText && <p className='text-muted-foreground text-xs'>{item.starsText}</p>}
							</div>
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
