import { FlatArrowRightIcon } from '@/assets/icons';
import type { BlogPostLinkCandidate } from '@/libs/appstore/blog-links';
import { formatInlineTitlePhrase } from '@/libs/appstore/faq';
import { formatDate } from '@/libs/blog/date-utils';
import { Icon } from '@/libs/components/ui/icon';
import { Link } from '@/libs/i18n/navigation';

interface RelatedBlogPostsSectionProps {
	title: string;
	locale: string;
	posts: readonly BlogPostLinkCandidate[];
}

export function RelatedBlogPostsSection({ title, locale, posts }: RelatedBlogPostsSectionProps) {
	if (posts.length === 0) {
		return null;
	}

	return (
		<section
			aria-labelledby='app-detail-tutorials-heading'
			className='border-border border-t-hairline mt-12 border-t pt-10'
		>
			<div className='flex items-center justify-between gap-4'>
				<h2
					id='app-detail-tutorials-heading'
					className='text-foreground text-xl font-semibold sm:text-2xl'
				>
					{formatInlineTitlePhrase('', title, '相关部署与实战教程')}
				</h2>
				<Link
					href='/blog'
					className='text-brand shrink-0 text-sm font-medium hover:underline'
				>
					查看全部博客 →
				</Link>
			</div>

			<div className='mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2'>
				{posts.map((post) => (
					<Link
						key={post.slug}
						href={post.url}
						data-track='cta_click'
						data-track-label={`appstore_related_blog_${post.slug}`}
						className='border-border border-hairline bg-card hover:border-brand group flex flex-col gap-2.5 rounded-xl border p-5 transition-colors hover:shadow-xs'
					>
						<div className='flex items-start justify-between gap-3'>
							<h3 className='text-foreground group-hover:text-brand line-clamp-2 text-base font-medium transition-colors'>
								{post.title}
							</h3>
							<Icon
								src={FlatArrowRightIcon}
								className='text-muted-foreground group-hover:text-brand mt-1 size-4 shrink-0 transition-colors'
								aria-hidden
							/>
						</div>
						{post.description && (
							<p className='text-muted-foreground line-clamp-2 text-sm leading-relaxed'>
								{post.description}
							</p>
						)}
						{post.date && (
							<p className='text-muted-foreground mt-auto text-xs'>{formatDate(post.date, locale)}</p>
						)}
					</Link>
				))}
			</div>
		</section>
	);
}
