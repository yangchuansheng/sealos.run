import 'server-only';

import React from 'react';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import {
	findGitHubMetadataByRepo,
	type GitHubRepositoryStats,
	normalizeGitHubMetadataEntry,
	normalizeGithubRepo,
} from './helpers';
import { githubMetadata } from './source';

export type GitHubMetadataEntry = (typeof githubMetadata)[number];
export type { GitHubRepositoryStats };
export { normalizeGithubRepo };

export function getGitHubMetadataList() {
	return getGitHubMetadataListCached();
}

const getGitHubMetadataListCached = React.cache((): GitHubMetadataEntry[] => {
	return [...githubMetadata].sort((left, right) => left.full_name.localeCompare(right.full_name, 'en'));
});

const getGitHubMetadataByRepoCached = React.cache((repo: string): GitHubMetadataEntry | undefined => {
	return findGitHubMetadataByRepo(getGitHubMetadataListCached(), repo);
});

export function getGitHubMetadataByRepo(repo: string) {
	return getGitHubMetadataByRepoCached(repo);
}

export function getGitHubRepositoryStats(repo: string) {
	return getGitHubRepositoryStatsCached(repo);
}

const getGitHubRepositoryStatsCached = React.cache((repo: string): GitHubRepositoryStats | undefined => {
	const entry = getGitHubMetadataByRepoCached(repo);
	if (!entry) {
		return undefined;
	}

	return normalizeGitHubMetadataEntry(entry);
});

export function getGitHubMetadataForTemplate(template: Pick<AppStoreTemplate, 'github'>) {
	if (!template.github) {
		return undefined;
	}

	return getGitHubMetadataByRepoCached(template.github);
}

export function getGitHubRepositoryStatsForTemplate(template: Pick<AppStoreTemplate, 'github'>) {
	if (!template.github) {
		return undefined;
	}

	return getGitHubRepositoryStatsCached(template.github);
}
