'use client';

import Image from 'next/image';
import { DefaultBlogCoverImage } from '@/assets';
import { FramedCalendarIcon, FramedClockIcon, PersonIcon, SearchIcon, XIcon } from '@/assets/icons';
import { formatDate } from '@/libs/blog/date-utils';
import { buildBlogCategoryPageHref, buildBlogPageHref, buildPaginationTokens } from '@/libs/blog/pagination';
import type { BlogCategory, PublicBlogPost } from '@/libs/blog/types';
import { Icon } from '@/libs/components/ui/icon';
import { useTranslations } from '@/libs/i18n/client';
import { Link } from '@/libs/i18n/navigation';
import { cn } from '@/libs/utils/styling';
import { useCategoriesAndList } from '../utils/useCategoriesAndList';

interface CategoriesAndListViewProps {
	initialCategories: BlogCategory[];
	initialPosts: PublicBlogPost[];
	initialTotalPages: number;
	initialCategory?: string | null;
	initialPage?: number;
	locale: string;
}

function SearchBox({
	isOpen,
	query,
	onOpen,
	onClose,
	onQueryChange,
}: {
	isOpen: boolean;
	query: string;
	onOpen: () => void;
	onClose: () => void;
	onQueryChange: (query: string) => void;
}) {
	const t = useTranslations('pages.blog.sections.categoriesAndList');
	if (!isOpen) {
		return (
			<button
				onClick={onOpen}
				aria-label='搜索博客文章'
				className='hover:border-brand flex size-10 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				type='button'
			>
				<Icon
					src={SearchIcon}
					className='text-brand size-5'
					aria-hidden='true'
				/>
			</button>
		);
	}

	return (
		<div className='flex h-10 w-full max-w-sm items-center gap-2 rounded-full border pr-2 pl-4 sm:w-auto'>
			<input
				type='search'
				aria-label='搜索博客文章'
				placeholder={t('searchPlaceholder')}
				value={query}
				onChange={(e) => onQueryChange(e.target.value)}
				className='min-w-0 flex-1 bg-transparent text-sm outline-none sm:w-64'
			/>
			<button
				onClick={onClose}
				aria-label='关闭搜索'
				className='flex size-8 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005bff]'
				type='button'
			>
				<Icon
					src={XIcon}
					className='text-brand size-4'
					aria-hidden='true'
				/>
			</button>
		</div>
	);
}

function CategoryFilter({
	categories,
	selectedCategory,
}: {
	categories: BlogCategory[];
	selectedCategory: string | null;
}) {
	const t = useTranslations('pages.blog.sections.categoriesAndList');

	const getCategoryLabel = (slug: string) => {
		const key = `categories.${slug}`;
		return t.has(key) ? t(key) : slug;
	};

	const visibleCategories = categories.filter((category) => category.count > 0 || selectedCategory === category.slug);

	return (
		<>
			{/* Mobile & tablet: single horizontal scrollable chips bar */}
			<nav
				aria-label='文章分类导航'
				className='mb-6 flex gap-2 overflow-x-auto pb-2 lg:hidden'
			>
				<Link
					href='/blog'
					aria-current={!selectedCategory ? 'page' : undefined}
					className={cn(
						'inline-flex shrink-0 items-center justify-center rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors',
						!selectedCategory
							? 'border-brand bg-brand/8 text-brand font-medium'
							: 'text-muted-foreground border-border bg-primary-foreground hover:border-brand hover:text-foreground',
					)}
				>
					{t('allCategories')}
				</Link>
				{visibleCategories.map((category) => (
					<Link
						key={category.slug}
						href={buildBlogCategoryPageHref(category.slug)}
						aria-current={selectedCategory === category.slug ? 'page' : undefined}
						className={cn(
							'inline-flex shrink-0 items-center justify-center rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors',
							selectedCategory === category.slug
								? 'border-brand bg-brand/8 text-brand font-medium'
								: 'text-muted-foreground border-border bg-primary-foreground hover:border-brand hover:text-foreground',
						)}
					>
						{getCategoryLabel(category.slug)}
					</Link>
				))}
			</nav>

			{/* Desktop: sticky vertical sidebar */}
			<aside className='hidden w-40 shrink-0 lg:block'>
				<nav
					aria-label='文章分类导航'
					className='sticky top-20 flex flex-col gap-3'
				>
					<Link
						href='/blog'
						aria-current={!selectedCategory ? 'page' : undefined}
						className={cn(
							'flex items-center justify-center rounded-full border px-4 py-2 text-sm transition-colors',
							!selectedCategory
								? 'border-brand bg-brand/8 text-brand font-medium'
								: 'text-muted-foreground border-border bg-primary-foreground hover:border-brand hover:text-foreground',
						)}
					>
						{t('allCategories')}
					</Link>
					{visibleCategories.map((category) => (
						<Link
							key={category.slug}
							href={buildBlogCategoryPageHref(category.slug)}
							aria-current={selectedCategory === category.slug ? 'page' : undefined}
							className={cn(
								'flex items-center justify-center rounded-full border px-4 py-2 text-sm transition-colors',
								selectedCategory === category.slug
									? 'border-brand bg-brand/8 text-brand font-medium'
									: 'text-muted-foreground border-border bg-primary-foreground hover:border-brand hover:text-foreground',
							)}
						>
							{getCategoryLabel(category.slug)}
						</Link>
					))}
				</nav>
			</aside>
		</>
	);
}

function PostList({
	posts,
	locale,
	isSearching,
	searchQuery,
}: {
	posts: PublicBlogPost[];
	locale: string;
	isSearching: boolean;
	searchQuery: string;
}) {
	const t = useTranslations('pages.blog.sections.categoriesAndList');
	if (posts.length === 0) {
		return (
			<div className='py-16 text-center'>
				<Icon
					src={SearchIcon}
					className='text-muted-foreground mx-auto mb-4 size-16 opacity-50'
				/>
				<p className='text-muted-foreground text-lg'>
					{isSearching ? t('noResultsFound', { query: searchQuery }) : t('noPostsInCategory')}
				</p>
				{isSearching && <p className='text-muted-foreground mt-2 text-sm'>{t('tryDifferentKeywords')}</p>}
			</div>
		);
	}

	return (
		<div className='grid grid-cols-1 gap-5 lg:grid-cols-2'>
			{posts.map((post) => (
				<Link
					key={post.url}
					href={post.url}
					className='block h-full min-w-0'
				>
					<article className='flex h-full flex-col overflow-hidden border bg-white transition-shadow hover:shadow-md'>
						<div className='flex flex-1 flex-col'>
							<div className='flex-1 p-5 sm:p-6'>
								<h3 className='mb-2.5 line-clamp-2 text-lg leading-snug font-medium sm:mb-3 sm:line-clamp-1 sm:text-xl sm:leading-tight'>
									{post.title}
								</h3>
								<p className='text-muted-foreground line-clamp-2 text-sm sm:text-base'>
									{post.description}
								</p>
							</div>

							<div className='relative aspect-5/3 overflow-hidden border-zinc-200'>
								<Image
									src={post.thumbnail || DefaultBlogCoverImage}
									alt={post.title}
									fill
									unoptimized
									className='object-cover'
								/>
							</div>

							<div className='text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-4 pb-2 text-xs sm:px-6 sm:text-sm'>
								<div className='flex items-center gap-1.5'>
									<Icon
										src={PersonIcon}
										className='text-brand size-4'
									/>
									<span>{post.author}</span>
								</div>
								<div className='flex items-center gap-1.5'>
									<Icon
										src={FramedCalendarIcon}
										className='text-brand size-4'
									/>
									<span>{formatDate(post.date, locale)}</span>
								</div>
								<div className='flex items-center gap-1.5'>
									<Icon
										src={FramedClockIcon}
										className='text-brand size-4'
									/>
									<span>{t('readingTime', { minutes: post.readingTime })}</span>
								</div>
							</div>

							{post.tags && post.tags.length > 0 && (
								<div className='flex flex-wrap gap-2 px-5 pb-4 sm:px-6'>
									{post.tags.slice(0, 2).map((tag) => (
										<span
											key={tag}
											className='border-brand text-muted-foreground border border-dashed px-2.5 py-0.5 text-xs sm:px-3 sm:py-1 sm:text-sm'
										>
											{tag}
										</span>
									))}
								</div>
							)}
						</div>
					</article>
				</Link>
			))}
		</div>
	);
}

function PaginationNav({
	activePage,
	totalPages,
	isServerPaginated,
	categorySlug,
	onSelectClientPage,
}: {
	activePage: number;
	totalPages: number;
	isServerPaginated: boolean;
	categorySlug: string | null;
	onSelectClientPage: (page: number) => void;
}) {
	const t = useTranslations('pages.blog.sections.categoriesAndList');

	if (totalPages <= 1) {
		return null;
	}

	const tokens = buildPaginationTokens(activePage, totalPages);
	const baseButtonClass =
		'inline-flex h-9 min-w-9 items-center justify-center rounded-full border px-3 text-sm whitespace-nowrap transition-colors sm:h-10 sm:min-w-10 sm:px-4';
	const activeClass = 'border-brand bg-brand/8 text-brand font-medium';
	const inactiveClass =
		'border-border bg-primary-foreground text-muted-foreground hover:border-brand hover:text-foreground';
	const disabledClass = 'border-border bg-primary-foreground text-muted-foreground/50 cursor-not-allowed';

	const renderPageAction = (
		targetPage: number,
		label: string,
		key: string,
		isCurrent = false,
		extraClass?: string,
	) => {
		if (isCurrent) {
			return (
				<span
					key={key}
					aria-current='page'
					className={cn(baseButtonClass, activeClass, extraClass)}
				>
					{label}
				</span>
			);
		}
		if (isServerPaginated) {
			return (
				<Link
					key={key}
					href={
						categorySlug
							? buildBlogCategoryPageHref(categorySlug, targetPage)
							: buildBlogPageHref(targetPage)
					}
					className={cn(baseButtonClass, inactiveClass, extraClass)}
				>
					{label}
				</Link>
			);
		}
		return (
			<button
				key={key}
				type='button'
				onClick={() => onSelectClientPage(targetPage)}
				className={cn(baseButtonClass, inactiveClass, extraClass)}
			>
				{label}
			</button>
		);
	};

	return (
		<nav
			aria-label={t('paginationLabel')}
			className='mt-10 flex flex-nowrap items-center justify-center gap-2 sm:flex-wrap'
		>
			{activePage > 1 ? (
				renderPageAction(activePage - 1, t('previousPage'), 'prev', false, 'shrink-0')
			) : (
				<span
					aria-disabled='true'
					className={cn(baseButtonClass, disabledClass, 'shrink-0')}
				>
					{t('previousPage')}
				</span>
			)}

			<span className='text-muted-foreground px-2 text-sm whitespace-nowrap sm:hidden'>
				第 {activePage} / {totalPages} 页
			</span>

			{tokens.map((token) => {
				if (token === 'ellipsis-start' || token === 'ellipsis-end') {
					return (
						<span
							key={token}
							className='text-muted-foreground hidden px-2 text-sm sm:inline'
							aria-hidden='true'
						>
							…
						</span>
					);
				}
				return renderPageAction(
					token,
					String(token),
					`page-${token}`,
					token === activePage,
					'hidden sm:inline-flex',
				);
			})}

			{activePage < totalPages ? (
				renderPageAction(activePage + 1, t('nextPage'), 'next', false, 'shrink-0')
			) : (
				<span
					aria-disabled='true'
					className={cn(baseButtonClass, disabledClass, 'shrink-0')}
				>
					{t('nextPage')}
				</span>
			)}
		</nav>
	);
}

export default function CategoriesAndListView({
	initialCategories,
	initialPosts,
	initialTotalPages,
	initialCategory = null,
	initialPage = 1,
	locale,
}: CategoriesAndListViewProps) {
	const {
		selectedCategory,
		isSearchOpen,
		searchQuery,
		displayPosts,
		activePage,
		totalPages,
		isServerPaginated,
		isSearching,
		isPending,
		setIsSearchOpen,
		setClientPage,
		handleSearchInput,
		handleCloseSearch,
	} = useCategoriesAndList({
		initialCategories,
		initialPosts,
		initialTotalPages,
		initialCategory,
		initialPage,
		locale,
	});
	const t = useTranslations('pages.blog.sections.categoriesAndList');

	return (
		<section className='container px-4 pt-10 pb-20 sm:px-6 lg:pt-18 lg:pb-32'>
			<div className='mb-6 flex items-center justify-between lg:mb-8'>
				<div className='flex w-full items-center gap-3 sm:w-auto'>
					<SearchBox
						isOpen={isSearchOpen}
						query={searchQuery}
						onOpen={() => setIsSearchOpen(true)}
						onClose={handleCloseSearch}
						onQueryChange={handleSearchInput}
					/>
				</div>
			</div>

			<div className='flex flex-col lg:flex-row lg:gap-8'>
				<CategoryFilter
					categories={initialCategories}
					selectedCategory={selectedCategory}
				/>

				<div className='relative min-w-0 flex-1'>
					{isPending && (
						<div className='absolute inset-0 z-10 flex items-center justify-center bg-white/50'>
							<div className='text-muted-foreground text-sm'>{t('searching')}</div>
						</div>
					)}
					<PostList
						posts={displayPosts}
						locale={locale}
						isSearching={isSearching}
						searchQuery={searchQuery}
					/>
					<PaginationNav
						activePage={activePage}
						totalPages={totalPages}
						isServerPaginated={isServerPaginated}
						categorySlug={selectedCategory}
						onSelectClientPage={setClientPage}
					/>
				</div>
			</div>
		</section>
	);
}
