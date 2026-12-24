'use client';

import Fuse from 'fuse.js';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { debounce } from 'radash';
import React from 'react';
import { type AppStoreDirectoryRow, type AppStoreListRow, unpackAppStoreTemplates } from '@/libs/appstore/helpers';
import type { AppStoreCategory } from '@/libs/appstore/types';
import { HeroBgImage } from '../assets';
import { buildAppStoreSearchUrl, resolveAppStoreSearchTransition } from '../utils/search';
import { HeroSection } from './HeroSection';
import { TemplatesSectionClient } from './TemplatesSectionClient';

const APP_STORE_PATH = '/products/app-store';

function AppStoreUrlQuerySync({ onUrlQueryChange }: { onUrlQueryChange: (query: string) => void }) {
	const searchParams = useSearchParams();
	const urlQuery = searchParams.get('q')?.trim() ?? '';

	React.useEffect(() => {
		onUrlQueryChange(urlQuery);
	}, [urlQuery, onUrlQueryChange]);

	return null;
}

type AppStoreSearchExperienceProps = {
	initialPackedTemplates: AppStoreListRow[];
	directoryEntries: AppStoreDirectoryRow[];
	locale: string;
	initialQuery?: string;
	children?: React.ReactNode;
};

export function AppStoreSearchExperience({
	initialPackedTemplates,
	directoryEntries,
	locale,
	initialQuery = '',
	children,
}: AppStoreSearchExperienceProps) {
	const [fullPackedTemplates, setFullPackedTemplates] = React.useState<AppStoreListRow[] | null>(null);
	const [isLoadingCatalog, setIsLoadingCatalog] = React.useState(false);
	const [catalogError, setCatalogError] = React.useState<string | null>(null);
	const inFlightCatalogRef = React.useRef<Promise<void> | null>(null);
	const isMountedRef = React.useRef(true);

	React.useEffect(() => {
		isMountedRef.current = true;
		return () => {
			isMountedRef.current = false;
		};
	}, []);

	const hasFullCatalog = fullPackedTemplates !== null || initialPackedTemplates.length >= directoryEntries.length;
	const templates = React.useMemo(
		() => unpackAppStoreTemplates(fullPackedTemplates ?? initialPackedTemplates),
		[fullPackedTemplates, initialPackedTemplates],
	);
	const totalCount = directoryEntries.length;

	const ensureFullCatalog = React.useCallback(() => {
		if (hasFullCatalog || inFlightCatalogRef.current) {
			return;
		}
		setIsLoadingCatalog(true);
		setCatalogError(null);
		const request = fetch(`/api/appstore/templates?locale=${encodeURIComponent(locale)}`)
			.then(async (response) => {
				if (!response.ok) {
					throw new Error(`HTTP ${response.status}`);
				}
				const payload = (await response.json()) as { packedTemplates?: unknown };
				if (!Array.isArray(payload?.packedTemplates)) {
					throw new Error('Invalid app store catalog response');
				}
				if (isMountedRef.current) {
					setFullPackedTemplates(payload.packedTemplates as AppStoreListRow[]);
				}
			})
			.catch(() => {
				if (isMountedRef.current) {
					setCatalogError('应用列表加载失败，请重试');
				}
			})
			.finally(() => {
				inFlightCatalogRef.current = null;
				if (isMountedRef.current) {
					setIsLoadingCatalog(false);
				}
			});
		inFlightCatalogRef.current = request;
	}, [hasFullCatalog, locale]);
	const [urlSyncedQuery, setUrlSyncedQuery] = React.useState(initialQuery.trim());
	const normalizedInitialQuery = urlSyncedQuery;
	const [query, setQuery] = React.useState(normalizedInitialQuery);
	const [settledQuery, setSettledQuery] = React.useState(normalizedInitialQuery);
	const [activeCategory, setActiveCategory] = React.useState<AppStoreCategory | null>(
		normalizedInitialQuery ? null : 'all',
	);
	const [searchVersion, setSearchVersion] = React.useState(0);
	const [, startTransition] = React.useTransition();
	const fuse = React.useMemo(
		() =>
			new Fuse(templates, {
				includeScore: true,
				ignoreLocation: true,
				threshold: 0.4,
				keys: [
					{ name: 'title', weight: 0.45 },
					{ name: 'originalTitle', weight: 0.35 },
					{ name: 'slug', weight: 0.25 },
					{ name: 'github', weight: 0.2 },
					{ name: 'description', weight: 0.1 },
				],
			}),
		[templates],
	);
	const lastWrittenUrlQueryRef = React.useRef<string | null>(null);
	const hasMountedRef = React.useRef(false);
	const prevInitialQueryRef = React.useRef(normalizedInitialQuery);

	const syncUrlQuery = React.useCallback((nextQuery: string) => {
		const trimmed = nextQuery.trim();
		const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
		const nextUrl = buildAppStoreSearchUrl(window.location.href, trimmed);
		lastWrittenUrlQueryRef.current = trimmed;
		if (nextUrl !== currentUrl) {
			window.history.replaceState(window.history.state, '', nextUrl);
		}
	}, []);

	const handleUrlQueryChange = React.useCallback((nextUrlQuery: string) => {
		if (lastWrittenUrlQueryRef.current !== null && lastWrittenUrlQueryRef.current === nextUrlQuery) {
			lastWrittenUrlQueryRef.current = null;
			prevInitialQueryRef.current = nextUrlQuery;
			setUrlSyncedQuery(nextUrlQuery);
			return;
		}
		lastWrittenUrlQueryRef.current = null;
		setUrlSyncedQuery(nextUrlQuery);
	}, []);

	const runSettledSearch = React.useCallback(
		(nextQuery: string) => {
			syncUrlQuery(nextQuery);
			startTransition(() => {
				setSettledQuery(nextQuery);
				setSearchVersion((current) => current + 1);
			});
		},
		[syncUrlQuery],
	);

	const scrollToTemplates = React.useCallback(() => {
		window.requestAnimationFrame(() => {
			document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		});
	}, []);
	const debouncedSearchRef = React.useRef<
		| (((nextQuery: string) => void) & {
				cancel: () => void;
		  })
		| null
	>(null);

	React.useEffect(() => {
		debouncedSearchRef.current = debounce({ delay: 300 }, (nextQuery: string) => {
			runSettledSearch(nextQuery);
		});

		return () => {
			debouncedSearchRef.current?.cancel();
		};
	}, [runSettledSearch]);

	React.useEffect(() => {
		const hasMounted = hasMountedRef.current;
		const prevInitialQuery = prevInitialQueryRef.current;
		hasMountedRef.current = true;
		prevInitialQueryRef.current = normalizedInitialQuery;

		const transition = resolveAppStoreSearchTransition({
			hasMounted,
			prevInitialQuery,
			nextInitialQuery: normalizedInitialQuery,
			mountUrlQuery:
				!hasMounted && !normalizedInitialQuery ? new URLSearchParams(window.location.search).get('q') : null,
		});
		if (!transition) {
			return;
		}

		debouncedSearchRef.current?.cancel();
		if (transition.settledQuery) {
			ensureFullCatalog();
		}
		setQuery(transition.query);
		setSettledQuery(transition.settledQuery);
		setActiveCategory(transition.activeCategory);
		if (transition.bumpSearchVersion) {
			setSearchVersion((current) => current + 1);
		}
	}, [normalizedInitialQuery, ensureFullCatalog]);

	const searchedTemplates = React.useMemo(() => {
		if (!settledQuery) return templates;
		return fuse.search(settledQuery).map((result) => result.item);
	}, [settledQuery, fuse, templates]);

	const handleQueryChange = React.useCallback(
		(value: string) => {
			const trimmedValue = value.trim();

			setQuery(value);
			setActiveCategory((current) => {
				const nextCategory = trimmedValue ? null : 'all';
				return current === nextCategory ? current : nextCategory;
			});

			if (!trimmedValue) {
				debouncedSearchRef.current?.cancel();
				runSettledSearch('');
				return;
			}

			ensureFullCatalog();
			debouncedSearchRef.current?.(trimmedValue);
		},
		[ensureFullCatalog, runSettledSearch],
	);

	const handleSearch = React.useCallback(() => {
		debouncedSearchRef.current?.cancel();
		const trimmedQuery = query.trim();
		if (trimmedQuery) {
			ensureFullCatalog();
		}
		runSettledSearch(trimmedQuery);
		setActiveCategory(trimmedQuery ? null : 'all');
		scrollToTemplates();
	}, [ensureFullCatalog, query, runSettledSearch, scrollToTemplates]);

	const handleCategoryChange = React.useCallback(
		(category: AppStoreCategory) => {
			debouncedSearchRef.current?.cancel();
			syncUrlQuery('');
			setQuery('');
			if (category !== 'all') {
				ensureFullCatalog();
			}
			startTransition(() => {
				setSettledQuery('');
				setActiveCategory(category);
				setSearchVersion((current) => current + 1);
			});
		},
		[ensureFullCatalog, syncUrlQuery],
	);

	const handleClearSearch = React.useCallback(() => {
		handleCategoryChange('all');
	}, [handleCategoryChange]);

	return (
		<>
			<React.Suspense fallback={null}>
				<AppStoreUrlQuerySync onUrlQueryChange={handleUrlQueryChange} />
			</React.Suspense>
			<section className='relative w-full overflow-hidden pt-20 pb-8 sm:pt-24'>
				<div className='pointer-events-none absolute inset-x-0 top-0 -z-10 select-none'>
					<Image
						src={HeroBgImage}
						alt=''
						priority
						className='mx-auto h-auto w-full max-w-360 min-w-200'
					/>
				</div>

				<div className='container mx-auto px-6'>
					<HeroSection
						query={query}
						totalCount={totalCount}
						onQueryChange={handleQueryChange}
						onQueryFocus={ensureFullCatalog}
						onSearch={handleSearch}
					/>
				</div>
			</section>

			<section className='container mx-auto px-6 py-12 pt-10'>
				<div
					id='templates'
					className='flex w-full flex-col items-center gap-12'
				>
					<div className='flex flex-col items-center gap-6 text-center'>
						<div className='text-foreground flex flex-col gap-3 text-xl leading-none font-semibold sm:text-3xl lg:flex-row'>
							<p>
								<span>已部署</span>
								<span className='text-brand'> 100,000+</span>
								<span> 应用实例</span>
							</p>
							<span className='hidden lg:inline'>|</span>
							<p>
								<span className='text-brand'>{totalCount}</span>
								<span> 款 GitHub 开源项目模板</span>
							</p>
						</div>
					</div>

					<TemplatesSectionClient
						templates={searchedTemplates}
						totalCount={totalCount}
						hasFullCatalog={hasFullCatalog}
						isLoadingCatalog={isLoadingCatalog}
						catalogError={catalogError}
						onRequireFullCatalog={ensureFullCatalog}
						onRetryCatalog={ensureFullCatalog}
						activeCategory={activeCategory}
						onCategoryChange={handleCategoryChange}
						onClearSearch={handleClearSearch}
						searchQuery={settledQuery}
						searchVersion={searchVersion}
					/>
				</div>
			</section>

			{children}

			<section className='container mx-auto px-6 pb-12'>
				<details className='border-border border-hairline rounded-xl bg-zinc-50 px-5 py-4'>
					<summary className='text-foreground cursor-pointer text-sm font-medium select-none'>
						全部应用目录（{totalCount}）
					</summary>
					<nav
						aria-label='全部应用模板索引'
						className='[&_a]:text-muted-foreground [&_a]:hover:text-brand mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 [&_a]:truncate [&_a]:text-xs [&_a]:transition-colors'
					>
						{directoryEntries.map(([slug, title]) => (
							<a
								key={slug}
								href={`${APP_STORE_PATH}/${slug}`}
							>
								{title}
							</a>
						))}
					</nav>
				</details>
			</section>
		</>
	);
}
