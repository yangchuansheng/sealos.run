import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { buildBlogCategoryJsonLd, buildBlogCategoryMetadata, getBlogCategorySeoMeta } from '@/libs/blog/category-seo';
import { buildBlogCategoryPageHref, getBlogTotalPages, parseBlogPageParam } from '@/libs/blog/pagination';
import { getAllCategories, getPostsByCategory } from '@/libs/blog/utils';
import { Link } from '@/libs/i18n/navigation';
import { serializeJsonLd } from '@/libs/seo/site';
import CategoriesAndListSection from '../../../../sections/CategoriesAndListSection';
import CTABannerSection from '../../../../sections/CTABannerSection';

export const revalidate = 30;
export const dynamicParams = true;

export function generateStaticParams() {
	return [];
}

function normalizeCategoryParam(raw: string): string {
	try {
		return decodeURIComponent(raw).trim();
	} catch {
		return raw.trim();
	}
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ locale: string; category: string; page: string }>;
}): Promise<Metadata> {
	const { locale, category: rawCategory, page: rawPage } = await params;
	const parsedPage = parseBlogPageParam(rawPage);
	if (parsedPage === null || parsedPage === 1) {
		return {
			robots: { index: false, follow: false },
		};
	}

	const categorySlug = normalizeCategoryParam(rawCategory);
	const [categories, categoryPosts] = await Promise.all([
		getAllCategories(locale),
		getPostsByCategory(categorySlug, locale),
	]);
	const matched = categories.find((item) => item.slug === categorySlug);
	const totalPages = getBlogTotalPages(categoryPosts.length);
	if (!matched || parsedPage > totalPages) {
		return {
			robots: { index: false, follow: false },
		};
	}

	return buildBlogCategoryMetadata({
		categorySlug: matched.slug,
		postCount: categoryPosts.length,
		page: parsedPage,
		locale,
		latestPostDate: categoryPosts[0]?.date,
	});
}

export default async function BlogCategoryPaginatedPage({
	params,
}: {
	params: Promise<{ locale: string; category: string; page: string }>;
}) {
	const { locale, category: rawCategory, page: rawPage } = await params;
	const parsedPage = parseBlogPageParam(rawPage);
	if (parsedPage === null) {
		notFound();
	}

	const categorySlug = normalizeCategoryParam(rawCategory);
	const [categories, categoryPosts] = await Promise.all([
		getAllCategories(locale),
		getPostsByCategory(categorySlug, locale),
	]);
	const matched = categories.find((item) => item.slug === categorySlug);
	if (!matched) {
		notFound();
	}
	if (parsedPage === 1) {
		permanentRedirect(buildBlogCategoryPageHref(matched.slug, 1));
	}

	const totalPages = getBlogTotalPages(categoryPosts.length);
	if (parsedPage > totalPages) {
		notFound();
	}

	const seoMeta = getBlogCategorySeoMeta(matched.slug);
	const jsonLd = buildBlogCategoryJsonLd({ categorySlug: matched.slug, page: parsedPage });

	return (
		<div className='min-h-screen'>
			<script
				type='application/ld+json'
				// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data serialized with serializeJsonLd
				dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
			/>
			<section className='container px-4 pt-20 pb-8 sm:px-6 sm:pt-28 sm:pb-12'>
				<nav
					aria-label='面包屑'
					className='text-muted-foreground mb-6 flex items-center gap-2 text-sm'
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
					<Link
						href={buildBlogCategoryPageHref(matched.slug, 1)}
						className='hover:text-foreground transition-colors'
					>
						{seoMeta.label}
					</Link>
					<span aria-hidden='true'>/</span>
					<span
						aria-current='page'
						className='text-foreground font-medium'
					>
						第 {parsedPage} 页
					</span>
				</nav>
				<h1 className='mb-4 text-4xl font-semibold sm:text-5xl'>
					{seoMeta.label}（第 {parsedPage} 页）
				</h1>
				<p className='text-muted-foreground max-w-3xl text-lg leading-relaxed'>{seoMeta.intro}</p>
			</section>
			<CategoriesAndListSection
				locale={locale}
				activeCategory={matched.slug}
				currentPage={parsedPage}
			/>
			<CTABannerSection />
		</div>
	);
}
