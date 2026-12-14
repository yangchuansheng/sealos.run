'use client';

import { debounce } from 'radash';
import React from 'react';
import { getBlogTotalPages, sliceBlogPostsForPage } from '@/libs/blog/pagination';
import type { BlogCategory, PublicBlogPost } from '@/libs/blog/types';

interface UseCategoriesAndListProps {
	initialCategories: BlogCategory[];
	initialPosts: PublicBlogPost[];
	initialTotalPages: number;
	initialCategory?: string | null;
	initialPage?: number;
	locale: string;
}

/**
 * Hook for managing blog post search functionality.
 * The category filter and default pagination are computed server-side; this hook
 * only handles debounced search queries and search result paging.
 *
 * @param props - Configuration object with initial posts, page count, and locale
 * @returns Object with state and handlers for search
 */
export function useCategoriesAndList({
	initialCategories: _initialCategories,
	initialPosts,
	initialTotalPages,
	initialCategory = null,
	initialPage = 1,
	locale,
}: UseCategoriesAndListProps) {
	const selectedCategory = initialCategory;
	const [isSearchOpen, setIsSearchOpen] = React.useState(false);
	const [searchQuery, setSearchQuery] = React.useState('');
	const [searchResults, setSearchResults] = React.useState<PublicBlogPost[]>([]);
	const [clientPage, setClientPage] = React.useState(1);
	const [isPending, startTransition] = React.useTransition();

	const isSearching = searchQuery.trim().length > 0;
	const displayPosts = isSearching ? searchResults : initialPosts;
	const isServerPaginated = !isSearching;
	const totalPages = isSearching ? getBlogTotalPages(searchResults.length) : initialTotalPages;
	const activePage = Math.min(isSearching ? clientPage : initialPage, totalPages);
	const paginatedPosts = React.useMemo(
		() => (isSearching ? sliceBlogPostsForPage(displayPosts, activePage) : displayPosts),
		[isSearching, displayPosts, activePage],
	);

	const localeRef = React.useRef(locale);
	React.useEffect(() => {
		localeRef.current = locale;
	}, [locale]);

	const searchSeqRef = React.useRef(0);
	const abortControllerRef = React.useRef<AbortController | null>(null);

	const cancelInFlightSearch = React.useCallback(() => {
		searchSeqRef.current += 1;
		abortControllerRef.current?.abort();
		abortControllerRef.current = null;
	}, []);

	const performSearchRef = React.useRef(async (query: string, category: string | null) => {
		const seq = ++searchSeqRef.current;
		abortControllerRef.current?.abort();
		abortControllerRef.current = null;

		if (!query.trim()) {
			setSearchResults([]);
			return;
		}

		const controller = new AbortController();
		abortControllerRef.current = controller;

		startTransition(async () => {
			try {
				let searchUrl = `/api/search/blog?q=${encodeURIComponent(query)}&locale=${localeRef.current}`;
				if (category) {
					searchUrl += `&category=${encodeURIComponent(category)}`;
				}

				const response = await fetch(searchUrl, { signal: controller.signal });
				const data = (await response.json()) as { result: PublicBlogPost[] };

				if (seq !== searchSeqRef.current) {
					return;
				}

				if (response.ok && Array.isArray(data.result)) {
					setSearchResults(data.result);
				} else {
					setSearchResults([]);
				}
			} catch (error) {
				if (controller.signal.aborted || seq !== searchSeqRef.current) {
					return;
				}
				console.error('Search error:', error);
				setSearchResults([]);
			} finally {
				if (abortControllerRef.current === controller) {
					abortControllerRef.current = null;
				}
			}
		});
	});

	const performSearch = React.useCallback((query: string, category: string | null) => {
		return performSearchRef.current(query, category);
	}, []);

	const createDebouncedSearch = React.useCallback(() => {
		return debounce({ delay: 300 }, (query: string, category: string | null) => {
			performSearchRef.current(query, category);
		}) as ((query: string, category: string | null) => void) & {
			cancel: () => void;
		};
	}, []);

	const debouncedSearchRef = React.useRef<
		| (((query: string, category: string | null) => void) & {
				cancel: () => void;
		  })
		| null
	>(null);

	React.useEffect(() => {
		debouncedSearchRef.current = createDebouncedSearch();

		return () => {
			debouncedSearchRef.current?.cancel();
			cancelInFlightSearch();
		};
	}, [createDebouncedSearch, cancelInFlightSearch]);

	const prevSelectedCategoryRef = React.useRef(selectedCategory);
	const searchQueryRef = React.useRef(searchQuery);
	const selectedCategoryRef = React.useRef(selectedCategory);

	React.useEffect(() => {
		searchQueryRef.current = searchQuery;
	}, [searchQuery]);

	React.useEffect(() => {
		selectedCategoryRef.current = selectedCategory;
	}, [selectedCategory]);

	const handleSearchInput = React.useCallback(
		(query: string) => {
			setSearchQuery(query);
			setClientPage(1);

			if (!query.trim()) {
				debouncedSearchRef.current?.cancel();
				debouncedSearchRef.current = createDebouncedSearch();
				cancelInFlightSearch();
				setSearchResults([]);
				return;
			}

			debouncedSearchRef.current?.(query.trim(), selectedCategoryRef.current);
		},
		[createDebouncedSearch, cancelInFlightSearch],
	);

	React.useEffect(() => {
		if (isSearchOpen) {
			debouncedSearchRef.current?.cancel();
			debouncedSearchRef.current = createDebouncedSearch();
		}
	}, [isSearchOpen, createDebouncedSearch]);

	React.useEffect(() => {
		if (prevSelectedCategoryRef.current !== selectedCategory) {
			prevSelectedCategoryRef.current = selectedCategory;
			if (isSearchOpen && searchQueryRef.current.trim()) {
				debouncedSearchRef.current?.cancel();
				performSearch(searchQueryRef.current.trim(), selectedCategory);
				debouncedSearchRef.current = createDebouncedSearch();
			}
		}
	}, [selectedCategory, isSearchOpen, performSearch, createDebouncedSearch]);

	const handleCloseSearch = React.useCallback(() => {
		debouncedSearchRef.current?.cancel();
		debouncedSearchRef.current = createDebouncedSearch();
		cancelInFlightSearch();
		setIsSearchOpen(false);
		setSearchQuery('');
		setSearchResults([]);
		setClientPage(1);
	}, [createDebouncedSearch, cancelInFlightSearch]);

	return {
		selectedCategory,
		isSearchOpen,
		searchQuery,
		displayPosts: paginatedPosts,
		activePage,
		totalPages,
		isServerPaginated,
		isSearching,
		isPending,
		setIsSearchOpen,
		setClientPage,
		handleSearchInput,
		handleCloseSearch,
	};
}
