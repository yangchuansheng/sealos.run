import type { AppStoreCategory } from '@/libs/appstore/types';

export type AppStoreSearchTransition = {
	query: string;
	settledQuery: string;
	activeCategory: AppStoreCategory | null;
	bumpSearchVersion: boolean;
};

export function resolveAppStoreSearchTransition({
	hasMounted,
	prevInitialQuery,
	nextInitialQuery,
	mountUrlQuery,
}: {
	hasMounted: boolean;
	prevInitialQuery: string;
	nextInitialQuery: string;
	mountUrlQuery?: string | null;
}): AppStoreSearchTransition | null {
	if (!hasMounted && !nextInitialQuery) {
		const trimmedUrlQuery = mountUrlQuery?.trim();
		if (!trimmedUrlQuery) {
			return null;
		}
		return {
			query: trimmedUrlQuery,
			settledQuery: trimmedUrlQuery,
			activeCategory: null,
			bumpSearchVersion: true,
		};
	}

	if (hasMounted && prevInitialQuery !== nextInitialQuery) {
		return {
			query: nextInitialQuery,
			settledQuery: nextInitialQuery,
			activeCategory: nextInitialQuery ? null : 'all',
			bumpSearchVersion: true,
		};
	}

	return null;
}

export function buildAppStoreSearchUrl(currentHref: string, nextQuery: string): string {
	const url = new URL(currentHref, 'https://sealos.cn');
	const trimmed = nextQuery.trim();
	if (trimmed) {
		url.searchParams.set('q', trimmed);
	} else {
		url.searchParams.delete('q');
	}
	return `${url.pathname}${url.search}${url.hash}`;
}
