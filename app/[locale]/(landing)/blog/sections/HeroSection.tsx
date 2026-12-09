import { getBlogCategorySeoMeta } from '@/libs/blog/category-seo';
import { buildBlogCategoryPageHref } from '@/libs/blog/pagination';
import { getAllCategories } from '@/libs/blog/utils';
import { Link } from '@/libs/i18n/navigation';
import { routing } from '@/libs/i18n/routing';
import { getTranslations } from '@/libs/i18n/server';

export default async function HeroSection({
	locale = routing.defaultLocale,
	isRoot = true,
}: {
	locale?: string;
	isRoot?: boolean;
}) {
	const [t, categories] = await Promise.all([getTranslations('pages.blog.sections.hero'), getAllCategories(locale)]);
	const populatedCategories = categories.filter((category) => category.count > 0);

	return (
		<section className='container pt-40 pb-32'>
			<h1 className='mb-8 text-5xl font-semibold'>{t('title')}</h1>
			<p className='text-muted-foreground text-2xl'>{t('description')}</p>
			{populatedCategories.length > 0 && (
				<nav
					aria-label='博客专题分类'
					className='mt-10 flex flex-wrap items-center gap-3'
				>
					<Link
						href='/blog'
						aria-current={isRoot ? 'page' : undefined}
						className={
							isRoot
								? 'border-primary bg-muted text-primary rounded-full border px-4 py-1.5 text-sm font-medium transition-colors'
								: 'border-border bg-primary-foreground text-muted-foreground hover:border-primary hover:text-foreground rounded-full border px-4 py-1.5 text-sm transition-colors'
						}
					>
						全部文章
					</Link>
					{populatedCategories.map((category) => {
						const label = getBlogCategorySeoMeta(category.slug).label;
						return (
							<Link
								key={category.slug}
								href={buildBlogCategoryPageHref(category.slug)}
								className='border-border bg-primary-foreground text-muted-foreground hover:border-primary hover:text-foreground rounded-full border px-4 py-1.5 text-sm transition-colors'
							>
								{label}
								<span className='ml-1.5 text-xs opacity-70'>({category.count})</span>
							</Link>
						);
					})}
				</nav>
			)}
		</section>
	);
}
