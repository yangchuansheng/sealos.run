'use client';

import React from 'react';
import { FlatArrowRightIcon } from '@/assets/icons';
import { APPSTORE_CATEGORY_META } from '@/libs/appstore/constants';
import { APPSTORE_PAGE_SIZE } from '@/libs/appstore/helpers';
import type { AppStoreCategory, AppStoreListItem } from '@/libs/appstore/types';
import { Badge } from '@/libs/components/ui/badge';
import { Button } from '@/libs/components/ui/button';
import { Icon } from '@/libs/components/ui/icon';
import { useTranslations } from '@/libs/i18n/client';
import { Link } from '@/libs/i18n/navigation';
import { HUB_PATH, isDafeiyuTemplateSlug } from '@/libs/seo/deepseek-harness';
import { cn } from '@/libs/utils/styling';
import { AppStoreIcon } from '../components/AppStoreIcon';

const categoryLabelKeyMap = Object.fromEntries(
	APPSTORE_CATEGORY_META.map((item) => [item.slug, item.labelKey]),
) as Record<AppStoreCategory, string | undefined>;

const PAGE_SIZE = APPSTORE_PAGE_SIZE;

const CategoryPill = React.memo(function CategoryPill({
	active,
	children,
	onClick,
}: {
	active: boolean;
	children: string;
	onClick: () => void;
}) {
	return (
		<Button
			type='button'
			variant='outline'
			size='sm'
			onClick={onClick}
			className={cn(
				'rounded-full px-3 py-1.5 text-xs leading-normal transition-colors sm:text-sm',
				active
					? 'text-brand border-brand hover:text-brand bg-white font-semibold'
					: 'text-muted-foreground bg-transparent font-normal',
			)}
		>
			{children}
		</Button>
	);
});

const TemplateCard = React.memo(function TemplateCard({
	data,
	categoryName,
}: {
	data: AppStoreListItem;
	categoryName?: string;
}) {
	const detailHref = `/products/app-store/${data.slug}`;
	const isDafeiyuTemplate = isDafeiyuTemplateSlug(data.slug);

	const cardBody = (
		<>
			<div className='flex items-start gap-2.5'>
				<div className='flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-50'>
					<AppStoreIcon
						alt={data.title}
						fallbackClassName='size-8'
						imageClassName='object-contain'
						src={data.thumbnail}
						className='size-8'
					/>
				</div>

				<div className='flex min-w-0 flex-1 flex-col gap-0.5'>
					<p className='text-foreground truncate text-sm leading-snug font-medium'>{data.title}</p>
					<p className='text-muted-foreground truncate text-xs leading-snug font-normal'>
						{[data.starsText, data.versionText].filter(Boolean).join(' / ')}
					</p>
				</div>
			</div>

			<p className='text-foreground line-clamp-3 h-[3lh] text-xs leading-snug font-normal'>{data.description}</p>

			<div className='mt-2 flex items-center justify-between gap-2'>
				<Badge
					className='bg-accent text-muted-foreground rounded-sm border-none'
					size='sm'
				>
					<div className='bg-brand mr-1 h-1.5 w-1.5 rounded-full' />
					{categoryName ?? data.category}
				</Badge>
				<span className='text-muted-foreground text-xs'>查看详情 →</span>
			</div>
		</>
	);

	if (isDafeiyuTemplate) {
		return (
			<div className='hover:border-brand flex flex-col justify-between gap-3 rounded-lg border bg-white p-4 transition-colors hover:shadow-xs'>
				<Link
					href={detailHref}
					className='flex flex-col gap-2'
				>
					{cardBody}
				</Link>
				<div className='border-border border-t pt-2.5'>
					<Link
						href={HUB_PATH}
						className='text-brand inline-flex items-center gap-1 text-xs font-medium hover:underline'
					>
						<span>查看大肥鱼 24 小时云端部署方案</span>
						<Icon
							src={FlatArrowRightIcon}
							className='size-3.5'
							aria-hidden
						/>
					</Link>
				</div>
			</div>
		);
	}

	return (
		<Link
			href={detailHref}
			className='hover:border-brand flex flex-col gap-2 rounded-lg border bg-white p-4 transition-colors hover:shadow-xs'
		>
			{cardBody}
		</Link>
	);
});

function getPageItems(currentPage: number, pageCount: number): Array<number | 'ellipsis'> {
	if (pageCount <= 7) {
		return Array.from({ length: pageCount }, (_, index) => index + 1);
	}

	const items: Array<number | 'ellipsis'> = [1];
	const start = Math.max(2, currentPage - 1);
	const end = Math.min(pageCount - 1, currentPage + 1);

	if (start > 2) {
		items.push('ellipsis');
	}
	for (let page = start; page <= end; page += 1) {
		items.push(page);
	}
	if (end < pageCount - 1) {
		items.push('ellipsis');
	}
	items.push(pageCount);

	return items;
}

const Pagination = React.memo(function Pagination({
	currentPage,
	pageCount,
	onPageChange,
}: {
	currentPage: number;
	pageCount: number;
	onPageChange: (page: number) => void;
}) {
	const items = getPageItems(currentPage, pageCount);

	return (
		<nav
			aria-label='分页导航'
			className='flex w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2'
		>
			<Button
				type='button'
				variant='outline'
				size='sm'
				disabled={currentPage <= 1}
				onClick={() => onPageChange(currentPage - 1)}
				className='rounded-full px-3'
				aria-label='上一页'
			>
				上一页
			</Button>

			{items.map((item, index) =>
				item === 'ellipsis' ? (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: ellipsis positions are static within a render
						key={`ellipsis-${index}`}
						className='text-muted-foreground px-1 text-sm select-none'
					>
						…
					</span>
				) : (
					<Button
						key={item}
						type='button'
						variant='outline'
						size='sm'
						onClick={() => onPageChange(item)}
						aria-current={item === currentPage ? 'page' : undefined}
						className={cn(
							'size-9 rounded-full p-0 text-sm',
							item === currentPage
								? 'text-brand border-brand bg-white font-semibold'
								: 'text-muted-foreground font-normal',
						)}
					>
						{item}
					</Button>
				),
			)}

			<Button
				type='button'
				variant='outline'
				size='sm'
				disabled={currentPage >= pageCount}
				onClick={() => onPageChange(currentPage + 1)}
				className='rounded-full px-3'
				aria-label='下一页'
			>
				下一页
			</Button>
		</nav>
	);
});

type TemplatesSectionClientProps = {
	templates: AppStoreListItem[];
	totalCount?: number;
	hasFullCatalog?: boolean;
	isLoadingCatalog?: boolean;
	catalogError?: string | null;
	onRequireFullCatalog?: () => void;
	onRetryCatalog?: () => void;
	activeCategory?: AppStoreCategory | null;
	onCategoryChange?: (category: AppStoreCategory) => void;
	onClearSearch?: () => void;
	searchQuery?: string;
	searchVersion?: number;
};

export const TemplatesSectionClient = React.memo(function TemplatesSectionClient({
	templates,
	totalCount,
	hasFullCatalog = true,
	isLoadingCatalog = false,
	catalogError = null,
	onRequireFullCatalog,
	onRetryCatalog,
	activeCategory: controlledActiveCategory,
	onCategoryChange,
	onClearSearch,
	searchQuery = '',
	searchVersion = 0,
}: TemplatesSectionClientProps) {
	const t = useTranslations('pages.appstore.sections.templates');
	const scrollRef = React.useRef<HTMLDivElement | null>(null);
	const [uncontrolledActiveCategory, setUncontrolledActiveCategory] = React.useState<AppStoreCategory>('all');
	const activeCategory =
		controlledActiveCategory === undefined ? uncontrolledActiveCategory : controlledActiveCategory;
	const handleCategoryChange = onCategoryChange ?? setUncontrolledActiveCategory;

	const filtered = React.useMemo(() => {
		if (activeCategory === null) return templates;
		if (activeCategory === 'all') return templates;
		return templates.filter((template) => template.category === activeCategory);
	}, [templates, activeCategory]);

	const [page, setPage] = React.useState(1);
	const effectiveTotalCount =
		!hasFullCatalog && activeCategory === 'all' && !searchQuery && typeof totalCount === 'number'
			? totalCount
			: filtered.length;
	const pageCount = Math.max(1, Math.ceil(effectiveTotalCount / PAGE_SIZE));
	const currentPage = Math.min(page, pageCount);
	const needsFullCatalog = !hasFullCatalog && (activeCategory !== 'all' || Boolean(searchQuery) || currentPage > 1);

	// Reset to first page whenever the result set changes (search / category switch).
	// biome-ignore lint/correctness/useExhaustiveDependencies: searchVersion/activeCategory are the signals that the result set changed
	React.useEffect(() => {
		setPage(1);
	}, [searchVersion, activeCategory]);

	const paged = React.useMemo(
		() => filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
		[filtered, currentPage],
	);

	const goToPage = React.useCallback(
		(next: number) => {
			if (next > 1) {
				onRequireFullCatalog?.();
			}
			setPage(next);
			scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		},
		[onRequireFullCatalog],
	);

	return (
		<div className='flex w-full flex-col gap-12'>
			<div className='flex w-full flex-wrap items-center justify-center gap-2'>
				{APPSTORE_CATEGORY_META.map((category) => (
					<CategoryPill
						key={category.slug}
						active={activeCategory === category.slug}
						onClick={() => {
							scrollRef.current?.scrollTo({ top: 0 });
							handleCategoryChange(category.slug);
						}}
					>
						{t(`categories.${category.labelKey}`)}
					</CategoryPill>
				))}
			</div>

			<div
				ref={scrollRef}
				className='w-full scroll-mt-24 bg-linear-to-b from-white to-zinc-50 px-5 py-10'
			>
				{needsFullCatalog && catalogError ? (
					<div className='text-muted-foreground flex min-h-50 flex-col items-center justify-center gap-4 text-center text-base'>
						<p>{catalogError}</p>
						{onRetryCatalog && (
							<Button
								type='button'
								variant='outline'
								size='sm'
								onClick={onRetryCatalog}
							>
								重试加载
							</Button>
						)}
					</div>
				) : needsFullCatalog && isLoadingCatalog ? (
					<div className='text-muted-foreground flex min-h-50 items-center justify-center text-center text-base'>
						<p>正在加载全部应用目录...</p>
					</div>
				) : filtered.length > 0 ? (
					<div className='grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
						{paged.map((template) => (
							<TemplateCard
								key={template.slug}
								categoryName={
									categoryLabelKeyMap[template.category]
										? t(`categories.${categoryLabelKeyMap[template.category]}`)
										: undefined
								}
								data={template}
							/>
						))}
					</div>
				) : (
					<div className='text-muted-foreground flex min-h-50 flex-col items-center justify-center gap-4 text-center text-base'>
						<p>{searchQuery ? `未找到与 “${searchQuery}” 相关的应用` : '暂无应用'}</p>
						<div className='flex flex-wrap items-center justify-center gap-3'>
							{searchQuery && onClearSearch && (
								<Button
									type='button'
									variant='outline'
									size='sm'
									onClick={onClearSearch}
								>
									清空搜索，查看全部应用
								</Button>
							)}
							<Button
								asChild
								variant='outline'
								size='sm'
							>
								<a href='#request'>提交想部署的开源项目</a>
							</Button>
						</div>
					</div>
				)}
			</div>

			{pageCount > 1 && (
				<Pagination
					currentPage={currentPage}
					pageCount={pageCount}
					onPageChange={goToPage}
				/>
			)}
		</div>
	);
});
