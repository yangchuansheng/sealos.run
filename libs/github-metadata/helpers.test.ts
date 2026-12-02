import assert from 'node:assert/strict';
import test from 'node:test';
import { findGitHubMetadataByRepo, normalizeGitHubMetadataEntry, normalizeGithubRepo } from './helpers.ts';

test('normalizeGithubRepo normalizes URLs, SSH specs, and owner/repo pairs to lowercase', () => {
	assert.equal(
		normalizeGithubRepo('https://github.com/AmruthPillai/Reactive-Resume'),
		'amruthpillai/reactive-resume',
	);
	assert.equal(normalizeGithubRepo('git@github.com:CalCom/Cal.com.git'), 'calcom/cal.com');
	assert.equal(normalizeGithubRepo('langgenius/dify'), 'langgenius/dify');
	assert.equal(normalizeGithubRepo('https://gitlab.com/glitchtip/glitchtip'), null);
});

test('findGitHubMetadataByRepo resolves renamed/transferred repos via requested_repo without losing exact full_name priority', () => {
	const renamedEntry = {
		full_name: 'renamed-org/renamed-app',
		requested_repo: 'old-owner/old-app',
		html_url: 'https://github.com/renamed-org/renamed-app',
		stargazers_count: 46271,
		forks_count: 3500,
		watchers_count: 46271,
		pushed_at: '2026-12-01T10:00:00Z',
		license: { key: 'mit', name: 'MIT License', spdx_id: 'MIT' },
	};
	const exactEntry = {
		full_name: 'old-owner/exact-app',
		requested_repo: 'other/alias',
		html_url: 'https://github.com/old-owner/exact-app',
		stargazers_count: 100,
		forks_count: 10,
		watchers_count: 100,
		pushed_at: '2026-11-01T10:00:00Z',
		license: null,
	};

	const matched = findGitHubMetadataByRepo([renamedEntry, exactEntry], 'https://github.com/Old-Owner/Old-App');
	assert.equal(matched, renamedEntry);
	assert.deepEqual(normalizeGitHubMetadataEntry(matched), {
		forksCount: 3500,
		forksText: '4 K',
		htmlUrl: 'https://github.com/renamed-org/renamed-app',
		licenseText: 'MIT',
		repo: 'renamed-org/renamed-app',
		starsCount: 46271,
		starsText: '46.3 K Stars',
		updatedAt: '2026-12-01T10:00:00Z',
		watchersCount: 46271,
		watchersText: '46.3 K',
	});

	assert.equal(
		findGitHubMetadataByRepo([renamedEntry, exactEntry], 'https://github.com/old-owner/exact-app'),
		exactEntry,
	);
});
