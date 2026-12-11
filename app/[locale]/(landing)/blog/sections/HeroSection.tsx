import { getBlogCategorySeoMeta } from '@/libs/blog/category-seo';
import { buildBlogCategoryPageHref } from '@/libs/blog/pagination';
import { getAllCategories } from '@/libs/blog/utils';
import { Link } from '@/libs/i18n/navigation';
import { routing } from '@/libs/i18n/routing';
import { getTranslations } from '@/libs/i18n/server';

export default async function HeroSection({
	locale = routing.defaultLocale,
	isRoot = true,
	page,
}: {
	locale?: string;
	isRoot?: boolean;
	page?: number;
}) {
	const [t, categories] = await Promise.all([getTranslations('pages.blog.sections.hero'), getAllCategories(locale)]);
	const populatedCategories = categories.filter((category) => category.count > 0);
	const isPaginated = typeof page === 'number' && page > 1;

	if (isPaginated) {
		return (
			<section className='container px-4 pt-20 pb-8 sm:px-6 sm:pt-28 sm:pb-12'>
				<nav
					aria-label='面包屑'
					className='text-muted-foreground mb-5 flex items-center gap-2 text-sm'
				>
					<Link
						href='/'
						className='hover:text-foreground transition-colors'
					>
						首页
					</Link>
					<span aria-hidden='true'>/</span>
					<Link
						href='/blog'
						className='hover:text-foreground transition-colors'
					>
						博客
					</Link>
					<span aria-hidden='true'>/</span>
					<span
						aria-current='page'
						className='text-foreground font-medium'
					>
						第 {page} 页
					</span>
				</nav>
				<h1 className='mb-3 text-3xl font-semibold sm:text-4xl lg:text-5xl'>
					{t('title')}（第 {page} 页）
				</h1>
				<p className='text-muted-foreground max-w-3xl text-base leading-relaxed sm:text-lg'>
					{t('description')}
				</p>
			</section>
		);
	}

	return (
		<section className='container px-4 pt-20 pb-12 sm:px-6 sm:pt-28 sm:pb-16 lg:pt-36 lg:pb-20'>
			<h1 className='mb-5 text-3xl font-semibold sm:mb-6 sm:text-4xl lg:text-5xl'>{t('title')}</h1>
			<p className='text-muted-foreground max-w-3xl text-base leading-relaxed sm:text-xl lg:text-2xl'>
				{t('description')}
			</p>
			{populatedCategories.length > 0 && (
				<nav
					aria-label='博客专题分类'
					className='mt-8 hidden flex-wrap items-center gap-3 lg:flex'
				>
					<Link
						href='/blog'
						aria-current={isRoot ? 'page' : undefined}
						className={
							isRoot
								? 'border-brand bg-brand/8 text-brand rounded-full border px-4 py-1.5 text-sm font-medium transition-colors'
								: 'border-border bg-primary-foreground text-muted-foreground hover:border-brand hover:text-foreground rounded-full border px-4 py-1.5 text-sm transition-colors'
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
								className='border-border bg-primary-foreground text-muted-foreground hover:border-brand hover:text-foreground rounded-full border px-4 py-1.5 text-sm transition-colors'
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
