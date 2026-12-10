import { DESKTOP_DOWNLOAD_FEED_BASE_URL } from '@/libs/utils/desktop-download-feed';
import {
	type DesktopReleaseInfo,
	type DesktopReleaseNoteSection,
	formatReleaseDateZh,
	getDesktopReleaseInfo,
	parseReleaseNotesMarkdown,
} from '@/libs/utils/desktop-downloads';
import { CHANGELOG_RELEASES_SNAPSHOT, type ChangelogReleaseSnapshot } from './releases-snapshot';

export interface ChangelogReleaseEntry {
	version: string;
	tag: string;
	publishedAt?: string;
	sections: DesktopReleaseNoteSection[];
	isLatest?: boolean;
}

const SEMVER_CORE_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/;
const MAX_INTERMEDIATE_PATCH_PROBES = 5;
const OSS_RELEASE_NOTES_REVALIDATE_SECONDS = 300;

export function compareSemverDesc(a: string, b: string): number {
	const matchA = SEMVER_CORE_PATTERN.exec(a.replace(/^v/i, '').trim());
	const matchB = SEMVER_CORE_PATTERN.exec(b.replace(/^v/i, '').trim());
	if (!matchA || !matchB) {
		return b.localeCompare(a, 'en', { numeric: true });
	}

	for (const index of [1, 2, 3] as const) {
		const numA = Number(matchA[index]);
		const numB = Number(matchB[index]);
		if (numA !== numB) return numB - numA;
	}

	// Formal release ranks above prerelease of the same core version.
	const preA = matchA[4];
	const preB = matchB[4];
	if (!preA && preB) return -1;
	if (preA && !preB) return 1;
	return (preB ?? '').localeCompare(preA ?? '', 'en', { numeric: true });
}

function normalizeReleaseWording(markdown: string): string {
	return markdown
		.replace(/安装身份统一为\s*Sealos\s+Desktop/g, '安装身份统一为 Sealos')
		.replace(/统计\s+Desktop\s+新用户/g, '统计新用户');
}

function parseSnapshotEntry(snapshot: ChangelogReleaseSnapshot): ChangelogReleaseEntry | null {
	const parsed = parseReleaseNotesMarkdown(normalizeReleaseWording(snapshot.markdown));
	if (!parsed || parsed.sections.length === 0) return null;
	return {
		version: snapshot.version,
		tag: snapshot.tag,
		publishedAt: snapshot.publishedAt,
		sections: parsed.sections,
	};
}

export function getIntermediatePatchVersions(latestVersion: string, snapshotTopVersion: string): string[] {
	const latestMatch = SEMVER_CORE_PATTERN.exec(latestVersion.replace(/^v/i, '').trim());
	const topMatch = SEMVER_CORE_PATTERN.exec(snapshotTopVersion.replace(/^v/i, '').trim());
	if (!latestMatch || !topMatch) return [];
	if (latestMatch[4] || topMatch[4]) return [];
	if (latestMatch[1] !== topMatch[1] || latestMatch[2] !== topMatch[2]) return [];

	const latestPatch = Number(latestMatch[3]);
	const topPatch = Number(topMatch[3]);
	if (latestPatch <= topPatch + 1) return [];

	const candidates: string[] = [];
	for (
		let patch = latestPatch - 1;
		patch > topPatch && candidates.length < MAX_INTERMEDIATE_PATCH_PROBES;
		patch -= 1
	) {
		candidates.push(`${latestMatch[1]}.${latestMatch[2]}.${patch}`);
	}
	return candidates;
}

export function mergeChangelogReleases(input: {
	snapshots: readonly ChangelogReleaseSnapshot[];
	liveLatest?: DesktopReleaseInfo;
	intermediateLiveEntries?: ReadonlyArray<ChangelogReleaseEntry>;
}): ChangelogReleaseEntry[] {
	const byVersion = new Map<string, ChangelogReleaseEntry>();

	for (const snapshot of input.snapshots) {
		const entry = parseSnapshotEntry(snapshot);
		if (entry) {
			byVersion.set(entry.version, entry);
		}
	}

	for (const intermediate of input.intermediateLiveEntries ?? []) {
		if (intermediate.sections.length > 0 && !byVersion.has(intermediate.version)) {
			byVersion.set(intermediate.version, intermediate);
		}
	}

	const liveVersion = input.liveLatest?.version?.replace(/^v/i, '').trim();
	const liveSections = input.liveLatest?.releaseNotes?.sections;
	if (liveVersion && liveSections && liveSections.length > 0) {
		const existing = byVersion.get(liveVersion);
		const liveDate = formatReleaseDateZh(input.liveLatest?.releaseDate);
		byVersion.set(liveVersion, {
			version: liveVersion,
			tag: `v${liveVersion}`,
			publishedAt: liveDate ?? existing?.publishedAt,
			sections: liveSections,
		});
	}

	const sorted = Array.from(byVersion.values()).sort((a, b) => compareSemverDesc(a.version, b.version));
	return sorted.map((entry, index) => ({
		...entry,
		isLatest: index === 0,
	}));
}

const OSS_RELEASE_NOTES_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(
			() => reject(new Error(`OSS release notes request timed out after ${timeoutMs}ms`)),
			timeoutMs,
		);
		promise.then(
			(value) => {
				clearTimeout(timer);
				resolve(value);
			},
			(error) => {
				clearTimeout(timer);
				reject(error);
			},
		);
	});
}

async function fetchOssReleaseNoteEntry(version: string): Promise<ChangelogReleaseEntry | null> {
	try {
		const url = new URL(`releases/${encodeURIComponent(version)}/release-notes.md`, DESKTOP_DOWNLOAD_FEED_BASE_URL);
		const response = await withTimeout(
			fetch(url.toString(), {
				next: { revalidate: OSS_RELEASE_NOTES_REVALIDATE_SECONDS },
				signal: AbortSignal.timeout(OSS_RELEASE_NOTES_TIMEOUT_MS),
			}),
			OSS_RELEASE_NOTES_TIMEOUT_MS,
		);
		if (!response.ok) return null;
		const markdown = await withTimeout(response.text(), OSS_RELEASE_NOTES_TIMEOUT_MS);
		const parsed = parseReleaseNotesMarkdown(normalizeReleaseWording(markdown));
		if (!parsed || parsed.sections.length === 0) return null;
		const lastModified = response.headers.get('last-modified');
		const publishedAt =
			lastModified && !Number.isNaN(Date.parse(lastModified))
				? formatReleaseDateZh(new Date(Date.parse(lastModified) + 8 * 60 * 60 * 1000).toISOString())
				: undefined;
		return {
			version,
			tag: `v${version}`,
			...(publishedAt ? { publishedAt } : {}),
			sections: parsed.sections,
		};
	} catch {
		return null;
	}
}

/**
 * Resolve the complete Sealos formal changelog for SSR/ISR.
 * Uses the checked-in historical release archive plus live Hangzhou OSS
 * `latest-release-notes.md` (and bounded intermediate OSS patch probes when new
 * releases ship ahead of a website redeploy), with zero runtime GitHub API calls.
 */
export async function getChangelogReleases(liveLatest?: DesktopReleaseInfo): Promise<ChangelogReleaseEntry[]> {
	const resolvedLatest = liveLatest ?? (await getDesktopReleaseInfo());
	const snapshotTopVersion = CHANGELOG_RELEASES_SNAPSHOT[0]?.version;

	let intermediateLiveEntries: ChangelogReleaseEntry[] = [];
	if (resolvedLatest.version && snapshotTopVersion) {
		const intermediateVersions = getIntermediatePatchVersions(resolvedLatest.version, snapshotTopVersion);
		if (intermediateVersions.length > 0) {
			const fetched = await Promise.all(intermediateVersions.map((v) => fetchOssReleaseNoteEntry(v)));
			intermediateLiveEntries = fetched.filter((entry): entry is ChangelogReleaseEntry => entry !== null);
		}
	}

	return mergeChangelogReleases({
		snapshots: CHANGELOG_RELEASES_SNAPSHOT,
		liveLatest: resolvedLatest,
		intermediateLiveEntries,
	});
}
