import { DESKTOP_DOWNLOAD_FEED_BASE_URL } from './desktop-download-feed';

const desktopDownloadManifestUrl = (manifest: 'latest-mac.yml' | 'latest.yml' | 'latest-release-notes.md') =>
	new URL(manifest, DESKTOP_DOWNLOAD_FEED_BASE_URL).toString();

const desktopDownloadAssetUrl = (relativeUrl: string) =>
	new URL(encodeURI(relativeUrl), DESKTOP_DOWNLOAD_FEED_BASE_URL).toString();

export type DesktopDownloadKey = 'macArm64' | 'macX64' | 'windows';

export type DesktopDownloads = Partial<Record<DesktopDownloadKey, string>>;

export interface DesktopInstallerAsset {
	key: DesktopDownloadKey;
	url: string;
	fileName: string;
	sha512?: string;
	size?: number;
	version?: string;
	releaseDate?: string;
}

export interface DesktopReleaseNoteSection {
	heading: string;
	items: string[];
}

export interface DesktopReleaseNotes {
	title?: string;
	sections: DesktopReleaseNoteSection[];
}

export interface DesktopReleaseInfo {
	downloads: DesktopDownloads;
	assets: Partial<Record<DesktopDownloadKey, DesktopInstallerAsset>>;
	version?: string;
	releaseDate?: string;
	releaseNotes?: DesktopReleaseNotes;
}

export interface DirectDesktopDownloadItem {
	key: DesktopDownloadKey;
	platform: 'mac' | 'windows';
	label: string;
	shortLabel: string;
	href: string;
}

export function getDirectDesktopDownloadItems(
	downloads: DesktopDownloads,
	enabled: boolean = true,
): DirectDesktopDownloadItem[] {
	if (!enabled) {
		return [];
	}

	const candidates: Array<Omit<DirectDesktopDownloadItem, 'href'> & { href?: string }> = [
		{
			key: 'macArm64',
			platform: 'mac',
			label: 'Mac (Apple 芯片)',
			shortLabel: 'Mac Apple',
			href: downloads.macArm64,
		},
		{ key: 'macX64', platform: 'mac', label: 'Mac (Intel)', shortLabel: 'Mac Intel', href: downloads.macX64 },
		{
			key: 'windows',
			platform: 'windows',
			label: 'Windows 版下载',
			shortLabel: 'Windows',
			href: downloads.windows,
		},
	];

	return candidates.filter((item): item is DirectDesktopDownloadItem => Boolean(item.href));
}

const MANIFEST_REVALIDATE_SECONDS = 300;

// Manifest file entries live on their own line, e.g.
// `  - url: releases/0.9.13/Sealos-Desktop-Preview-0.9.13-mac-arm64.dmg`.
// Line-scoped matching keeps values with spaces (e.g. `Sealos Setup 1.2.3.exe`)
// intact while releaseNotes blocks containing "- url:" prose are ignored
// because their indented continuation lines never match.
const VERSION_LINE_PATTERN = /^version:\s*([0-9]+\.[0-9]+\.[0-9]+(?:[.-][A-Za-z0-9]+)*)\s*$/;
const RELEASE_DATE_LINE_PATTERN = /^releaseDate:\s*['"]?([^\r\n'"]+)['"]?\s*$/;
const FILE_URL_LINE_PATTERN = /^\s*-\s*url:\s*(.+?)\s*$/;
const FILE_SHA512_LINE_PATTERN = /^\s+sha512:\s*([A-Za-z0-9+/=]{20,})\s*$/;
const FILE_SIZE_LINE_PATTERN = /^\s+size:\s*(\d+)\s*$/;

const classifyInstaller = (fileName: string): DesktopDownloadKey | null => {
	const lower = fileName.toLowerCase();
	if (lower.endsWith('.dmg')) {
		return lower.includes('arm64') || lower.includes('aarch64') ? 'macArm64' : 'macX64';
	}
	if (lower.endsWith('.exe')) {
		return 'windows';
	}
	return null;
};

export function parseManifestReleaseInfo(manifest: string): DesktopReleaseInfo {
	const downloads: DesktopDownloads = {};
	const assets: Partial<Record<DesktopDownloadKey, DesktopInstallerAsset>> = {};
	let version: string | undefined;
	let releaseDate: string | undefined;
	let inFilesBlock = false;
	let inReleaseNotes = false;
	let currentKey: DesktopDownloadKey | null = null;

	for (const rawLine of manifest.split(/\r?\n/)) {
		if (/^releaseNotes:\s*/.test(rawLine)) {
			inFilesBlock = false;
			inReleaseNotes = true;
			currentKey = null;
			continue;
		}
		if (inReleaseNotes) {
			if (/^\S/.test(rawLine)) {
				inReleaseNotes = false;
			} else {
				continue;
			}
		}
		if (!version) {
			const versionMatch = rawLine.match(VERSION_LINE_PATTERN);
			if (versionMatch?.[1]) {
				version = versionMatch[1];
				inFilesBlock = false;
				currentKey = null;
				continue;
			}
		}

		if (!releaseDate) {
			const releaseDateMatch = rawLine.match(RELEASE_DATE_LINE_PATTERN);
			if (releaseDateMatch?.[1] && !Number.isNaN(Date.parse(releaseDateMatch[1]))) {
				releaseDate = releaseDateMatch[1].trim();
				inFilesBlock = false;
				currentKey = null;
				continue;
			}
		}

		if (/^files:\s*$/.test(rawLine)) {
			inFilesBlock = true;
			currentKey = null;
			continue;
		}

		if (inFilesBlock && /^\S/.test(rawLine)) {
			inFilesBlock = false;
			currentKey = null;
		}

		const relativeUrl = rawLine.match(FILE_URL_LINE_PATTERN)?.[1];
		if (relativeUrl) {
			currentKey = null;
			// Only asset paths published by the release pipeline are accepted.
			if (!relativeUrl.startsWith('releases/')) {
				continue;
			}
			const fileName = relativeUrl.split('/').pop() ?? '';
			const key = classifyInstaller(fileName);
			if (key && !downloads[key]) {
				const url = desktopDownloadAssetUrl(relativeUrl);
				downloads[key] = url;
				assets[key] = { key, url, fileName };
				currentKey = key;
			}
			continue;
		}

		const currentAsset = inFilesBlock && currentKey ? assets[currentKey] : undefined;
		if (currentAsset) {
			const sha512Match = rawLine.match(FILE_SHA512_LINE_PATTERN);
			if (sha512Match?.[1] && !currentAsset.sha512) {
				currentAsset.sha512 = sha512Match[1];
				continue;
			}
			const sizeMatch = rawLine.match(FILE_SIZE_LINE_PATTERN);
			if (sizeMatch?.[1] && currentAsset.size === undefined) {
				const parsedSize = Number(sizeMatch[1]);
				if (Number.isSafeInteger(parsedSize) && parsedSize > 0) {
					currentAsset.size = parsedSize;
				}
			}
		}
	}

	for (const asset of Object.values(assets)) {
		if (!asset) continue;
		if (version) asset.version = version;
		if (releaseDate) asset.releaseDate = releaseDate;
	}

	return {
		downloads,
		assets,
		...(version ? { version } : {}),
		...(releaseDate ? { releaseDate } : {}),
	};
}

export function formatInstallerFileSize(bytes?: number): string | undefined {
	if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
		return undefined;
	}
	const mb = bytes / (1024 * 1024);
	return `${mb.toFixed(1)} MB`;
}

export function formatReleaseDateZh(iso?: string): string | undefined {
	if (!iso) return undefined;
	const match = /^(\d{4}-\d{2}-\d{2})/.exec(iso.trim());
	if (!match?.[1] || Number.isNaN(Date.parse(iso))) {
		return undefined;
	}
	return match[1];
}

export function parseReleaseNotesMarkdown(markdown: string): DesktopReleaseNotes | undefined {
	if (!markdown.trim()) return undefined;
	let title: string | undefined;
	const sections: DesktopReleaseNoteSection[] = [];
	let currentSection: DesktopReleaseNoteSection | null = null;

	for (const rawLine of markdown.split(/\r?\n/)) {
		const trimmed = rawLine.trim();
		if (!trimmed) continue;

		const h1Match = /^#\s+(.+)$/.exec(trimmed);
		if (h1Match?.[1] && !title) {
			title = h1Match[1].trim();
			continue;
		}

		const headingMatch = /^#{2,3}\s+(.+)$/.exec(trimmed);
		if (headingMatch?.[1]) {
			currentSection = { heading: headingMatch[1].trim(), items: [] };
			sections.push(currentSection);
			continue;
		}

		const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
		if (bulletMatch?.[1]) {
			if (!currentSection) {
				currentSection = { heading: '更新内容', items: [] };
				sections.push(currentSection);
			}
			currentSection.items.push(bulletMatch[1].trim());
			continue;
		}

		if (currentSection && currentSection.items.length > 0) {
			const lastIndex = currentSection.items.length - 1;
			const prev = currentSection.items[lastIndex] ?? '';
			const separator = /[A-Za-z0-9`)]$/.test(prev) && /^[A-Za-z0-9`(]/.test(trimmed) ? ' ' : '';
			currentSection.items[lastIndex] = `${prev}${separator}${trimmed}`;
		}
	}

	const nonEmptySections = sections.filter((section) => section.items.length > 0);
	if (nonEmptySections.length === 0) return undefined;

	return {
		...(title ? { title } : {}),
		sections: nonEmptySections,
	};
}

const MANIFEST_FETCH_TIMEOUT_MS = 5000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs);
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

type ManifestFetchResult = {
	manifest: 'latest-mac.yml' | 'latest.yml' | 'latest-release-notes.md';
	content: string;
	error?: string;
};

const fetchManifest = async (
	manifest: 'latest-mac.yml' | 'latest.yml' | 'latest-release-notes.md',
): Promise<ManifestFetchResult> => {
	// Next.js 16 strips init.signal during stale background ISR revalidation, so pair
	// AbortSignal.timeout with an explicit Promise timeout bound.
	try {
		const response = await withTimeout(
			fetch(desktopDownloadManifestUrl(manifest), {
				next: { revalidate: MANIFEST_REVALIDATE_SECONDS },
				signal: AbortSignal.timeout(MANIFEST_FETCH_TIMEOUT_MS),
			}),
			MANIFEST_FETCH_TIMEOUT_MS,
		);
		if (!response.ok) {
			return { manifest, content: '', error: `HTTP ${response.status}` };
		}
		const content = await withTimeout(response.text(), MANIFEST_FETCH_TIMEOUT_MS);
		return { manifest, content };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return { manifest, content: '', error: message };
	}
};

/**
 * Resolve direct installer links and official release metadata (version, releaseDate,
 * file size, SHA-512, and release notes) from the desktop release feed manifests.
 * Missing or unreachable feeds leave fields unset instead of fabricating fallback data,
 * and emit a structured server-side monitoring error log for alerting.
 */
export async function getDesktopReleaseInfo(): Promise<DesktopReleaseInfo> {
	// One unreachable feed must not fail the whole page SSR: each source degrades
	// independently to an empty manifest so only missing platforms render the honest
	// disabled notice. Never retry client-side, never switch to unapproved mirrors,
	// and never fabricate version/SHA-512 values.
	const [macResult, winResult, releaseNotesResult] = await Promise.all([
		fetchManifest('latest-mac.yml'),
		fetchManifest('latest.yml'),
		fetchManifest('latest-release-notes.md'),
	]);
	const manifests = [macResult.content, winResult.content];
	const downloads: DesktopDownloads = {};
	const assets: Partial<Record<DesktopDownloadKey, DesktopInstallerAsset>> = {};
	let version: string | undefined;
	let releaseDate: string | undefined;

	for (const manifest of manifests) {
		const parsed = parseManifestReleaseInfo(manifest);
		version ??= parsed.version;
		if (parsed.releaseDate && (!releaseDate || Date.parse(parsed.releaseDate) > Date.parse(releaseDate))) {
			releaseDate = parsed.releaseDate;
		}
		for (const [key, url] of Object.entries(parsed.downloads)) {
			const typedKey = key as DesktopDownloadKey;
			downloads[typedKey] ??= url;
		}
		for (const [key, asset] of Object.entries(parsed.assets)) {
			const typedKey = key as DesktopDownloadKey;
			if (asset && !assets[typedKey]) {
				assets[typedKey] = asset;
			}
		}
	}

	const failedManifests = [macResult, winResult, releaseNotesResult]
		.filter((result) => Boolean(result.error))
		.map((result) => ({ manifest: result.manifest, error: result.error }));
	const missingPlatforms = (['macArm64', 'macX64', 'windows'] as const).filter((key) => !downloads[key]);
	if (failedManifests.length > 0 || missingPlatforms.length > 0) {
		console.error(
			'[desktop-downloads] release manifest monitoring alert',
			JSON.stringify({
				event: 'desktop_manifest_unavailable',
				failedManifests,
				missingPlatforms,
			}),
		);
	}

	const releaseNotes = parseReleaseNotesMarkdown(releaseNotesResult.content);

	return {
		downloads,
		assets,
		...(version ? { version } : {}),
		...(releaseDate ? { releaseDate } : {}),
		...(releaseNotes ? { releaseNotes } : {}),
	};
}

/**
 * Resolve direct installer links from the desktop release feed manifests.
 * Returns an empty object when the feed is unreachable so the page can show a
 * retry hint instead of broken download buttons.
 */
export async function getDesktopDownloads(): Promise<DesktopDownloads> {
	const { downloads } = await getDesktopReleaseInfo();
	return downloads;
}
