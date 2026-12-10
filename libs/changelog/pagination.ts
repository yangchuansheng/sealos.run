export const CHANGELOG_PAGE_SIZE = 5;

export function getChangelogTotalPages(totalReleases: number, pageSize = CHANGELOG_PAGE_SIZE): number {
	if (!Number.isFinite(totalReleases) || totalReleases <= 0) {
		return 1;
	}
	return Math.max(1, Math.ceil(totalReleases / pageSize));
}

/**
 * Parse a route segment into a strictly positive canonical integer page number.
 * Rejects leading zeros (`02`), decimals (`1.5`), signs, and non-numeric strings.
 */
export function parseChangelogPageParam(raw: string): number | null {
	if (!/^[1-9]\d*$/.test(raw)) {
		return null;
	}
	const parsed = Number(raw);
	return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

export function sliceChangelogReleasesForPage<T>(
	releases: readonly T[],
	page: number,
	pageSize = CHANGELOG_PAGE_SIZE,
): T[] {
	const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
	const start = (safePage - 1) * pageSize;
	return releases.slice(start, start + pageSize);
}

export function buildChangelogPageHref(page: number): string {
	return page <= 1 ? '/changelog' : `/changelog/page/${page}`;
}

export type ChangelogPaginationToken = number | 'ellipsis-start' | 'ellipsis-end';

export function buildChangelogPaginationTokens(currentPage: number, totalPages: number): ChangelogPaginationToken[] {
	if (totalPages <= 1) {
		return [1];
	}
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, index) => index + 1);
	}

	const tokens: ChangelogPaginationToken[] = [1];
	const windowStart = Math.max(2, currentPage - 1);
	const windowEnd = Math.min(totalPages - 1, currentPage + 1);

	if (windowStart > 2) {
		tokens.push('ellipsis-start');
	}
	for (let page = windowStart; page <= windowEnd; page += 1) {
		tokens.push(page);
	}
	if (windowEnd < totalPages - 1) {
		tokens.push('ellipsis-end');
	}
	tokens.push(totalPages);

	return tokens;
}
