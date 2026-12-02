export type GitHubRepositoryStats = {
	forksCount: number;
	forksText: string;
	htmlUrl: string;
	licenseText?: string;
	repo: string;
	starsCount: number;
	starsText: string;
	updatedAt?: string;
	watchersCount: number;
	watchersText: string;
};

export type GitHubMetadataEntryLike = {
	full_name: string;
	requested_repo?: string;
	html_url: string;
	stargazers_count?: number;
	forks_count?: number;
	watchers_count?: number;
	pushed_at?: string;
	updated_at?: string;
	license?: {
		key?: string;
		name?: string;
		spdx_id?: string | null;
	} | null;
};

export function normalizeGithubRepo(input: string) {
	const trimmed = input.trim();
	if (!trimmed) {
		return null;
	}

	const scpLikeMatch = trimmed.match(/^git@github\.com:(.+)$/u);
	const candidate = scpLikeMatch ? `https://github.com/${scpLikeMatch[1]}` : trimmed;
	const directRepoMatch = candidate.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/u);
	if (directRepoMatch) {
		const [, owner, name] = directRepoMatch;
		if (!owner || !name) {
			return null;
		}

		return `${owner.toLowerCase()}/${name.toLowerCase()}`;
	}

	let parsedUrl: URL;
	try {
		parsedUrl = new URL(candidate);
	} catch {
		return null;
	}

	const hostname = parsedUrl.hostname.toLowerCase();
	if (hostname !== 'github.com' && hostname !== 'www.github.com') {
		return null;
	}

	const [owner, repoWithOptionalSuffix] = parsedUrl.pathname.split('/').filter(Boolean);
	const repo = repoWithOptionalSuffix?.replace(/\.git$/u, '');
	if (!owner || !repo) {
		return null;
	}

	return `${owner.toLowerCase()}/${repo.toLowerCase()}`;
}

export function formatGitHubCount(value?: number) {
	if (value == null) {
		return '-';
	}

	const formatted = new Intl.NumberFormat('en-US', {
		compactDisplay: 'short',
		maximumFractionDigits: value >= 10000 ? 1 : 0,
		notation: 'compact',
	}).format(value);

	return formatted.replace(/([KMBT])$/u, ' $1');
}

export function formatGitHubStarsText(value?: number) {
	const countText = formatGitHubCount(value);
	if (countText === '-') {
		return countText;
	}

	return `${countText} Stars`;
}

export function formatGitHubLicenseText(license: GitHubMetadataEntryLike['license']): string | undefined {
	if (!license) {
		return undefined;
	}

	const spdx = license.spdx_id?.trim();
	if (spdx && spdx !== 'NOASSERTION') {
		return spdx;
	}

	const name = license.name?.trim();
	if (name && name !== 'Other' && name !== 'NOASSERTION') {
		return name;
	}

	return undefined;
}

export function normalizeGitHubMetadataEntry(entry: GitHubMetadataEntryLike): GitHubRepositoryStats {
	const starsCount = entry.stargazers_count ?? 0;
	const forksCount = entry.forks_count ?? 0;
	const watchersCount = entry.watchers_count ?? 0;

	return {
		forksCount,
		forksText: formatGitHubCount(forksCount),
		htmlUrl: entry.html_url,
		licenseText: formatGitHubLicenseText(entry.license),
		repo: entry.full_name.toLowerCase(),
		starsCount,
		starsText: formatGitHubStarsText(starsCount),
		updatedAt: entry.pushed_at ?? entry.updated_at,
		watchersCount,
		watchersText: formatGitHubCount(watchersCount),
	};
}

export function findGitHubMetadataByRepo<T extends GitHubMetadataEntryLike>(
	entries: readonly T[],
	repo: string,
): T | undefined {
	const normalizedRepo = normalizeGithubRepo(repo);
	if (!normalizedRepo) {
		return undefined;
	}

	return (
		entries.find((entry) => entry.full_name.toLowerCase() === normalizedRepo) ??
		entries.find((entry) => entry.requested_repo?.toLowerCase() === normalizedRepo)
	);
}
