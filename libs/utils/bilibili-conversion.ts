export const BILIBILI_TRACK_ID_PARAM = 'track_id';
export const BILIBILI_SDK_SRC = 'https://s1.hdslb.com/bfs/cm/cm-sdk/static/js/track-collect.js';
export const BILIBILI_TRACK_ID_STORAGE_KEY = 'sealos_bili_track_id_v1';
export const BILIBILI_REPORTED_STORAGE_KEY = 'sealos_bili_reported_track_ids_v1';
export const BILIBILI_SDK_ATTR = 'data-bilibili-track-sdk';

const MAX_REPORTED_TRACK_IDS = 50;
const MAX_TRACK_ID_LENGTH = 1024;

export type BilibiliGlobalSdk = {
	bilicm?: {
		mbase?: {
			report_data?: () => unknown;
		};
	};
	BiliCm?: {
		mBase?: {
			report_data?: () => unknown;
		};
	};
};

export type BilibiliStorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export type BilibiliSyncRuntime = {
	href: string;
	storage?: BilibiliStorageLike;
	replaceUrl?: (nextUrl: string) => void;
};

export type BilibiliReportRuntime = {
	href: string;
	globalObj: BilibiliGlobalSdk;
	storage?: BilibiliStorageLike;
	reportedMemory: Set<string>;
	pendingMemory?: Set<string>;
};

const sessionReportedTrackIds = new Set<string>();
const pendingReportTrackIds = new Set<string>();

export function extractBilibiliTrackId(hrefOrSearch: string): string | undefined {
	if (!hrefOrSearch) return undefined;
	try {
		const url =
			hrefOrSearch.startsWith('http://') || hrefOrSearch.startsWith('https://')
				? new URL(hrefOrSearch)
				: new URL(
						hrefOrSearch.startsWith('?') ? `https://sealos.cn/${hrefOrSearch}` : hrefOrSearch,
						'https://sealos.cn',
					);
		const value = url.searchParams.get(BILIBILI_TRACK_ID_PARAM)?.trim();
		if (!value || value.length > MAX_TRACK_ID_LENGTH) return undefined;
		if (Array.from(value).some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)) {
			return undefined;
		}
		return value;
	} catch {
		return undefined;
	}
}

export function isDownloadsLandingPath(href: string): boolean {
	try {
		const pathname = new URL(href, 'https://sealos.cn').pathname.replace(/\/+$/, '') || '/';
		return pathname === '/downloads' || pathname === '/zh/downloads' || pathname === '/en/downloads';
	} catch {
		return false;
	}
}

function readStorageItem(storage: BilibiliStorageLike | undefined, key: string): string | null {
	if (!storage) return null;
	try {
		return storage.getItem(key);
	} catch {
		return null;
	}
}

function writeStorageItem(storage: BilibiliStorageLike | undefined, key: string, value: string): void {
	if (!storage) return;
	try {
		storage.setItem(key, value);
	} catch {
		// Ignore storage write errors in restricted/private browsing contexts.
	}
}

function readReportedList(storage: BilibiliStorageLike | undefined): string[] {
	const raw = readStorageItem(storage, BILIBILI_REPORTED_STORAGE_KEY);
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed)
			? parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)
			: [];
	} catch {
		return [];
	}
}

export function hasReportedBilibiliTrackId(
	trackId: string,
	storage?: BilibiliStorageLike,
	reportedMemory: Set<string> = sessionReportedTrackIds,
): boolean {
	if (reportedMemory.has(trackId)) return true;
	return readReportedList(storage).includes(trackId);
}

export function markBilibiliTrackIdReported(
	trackId: string,
	storage?: BilibiliStorageLike,
	reportedMemory: Set<string> = sessionReportedTrackIds,
): void {
	reportedMemory.add(trackId);
	const existing = readReportedList(storage);
	if (existing.includes(trackId)) return;
	const next = [...existing, trackId].slice(-MAX_REPORTED_TRACK_IDS);
	writeStorageItem(storage, BILIBILI_REPORTED_STORAGE_KEY, JSON.stringify(next));
}

export function appendBilibiliTrackIdToUrl(href: string, trackId: string): string | undefined {
	try {
		const parsed = new URL(href);
		if (parsed.searchParams.get(BILIBILI_TRACK_ID_PARAM)?.trim()) {
			return undefined;
		}
		parsed.searchParams.set(BILIBILI_TRACK_ID_PARAM, trackId);
		return `${parsed.pathname}${parsed.search}${parsed.hash}`;
	} catch {
		return undefined;
	}
}

export function syncBilibiliTrackId(runtime: BilibiliSyncRuntime): string | undefined {
	const fromUrl = extractBilibiliTrackId(runtime.href);
	if (fromUrl) {
		writeStorageItem(runtime.storage, BILIBILI_TRACK_ID_STORAGE_KEY, fromUrl);
		return fromUrl;
	}

	const saved = readStorageItem(runtime.storage, BILIBILI_TRACK_ID_STORAGE_KEY)?.trim();
	if (!saved) return undefined;

	const nextRelativeUrl = appendBilibiliTrackIdToUrl(runtime.href, saved);
	if (nextRelativeUrl && runtime.replaceUrl) {
		runtime.replaceUrl(nextRelativeUrl);
	}
	return saved;
}

function getBilibiliReportFn(globalObj: BilibiliGlobalSdk): (() => unknown) | undefined {
	const primary = globalObj.bilicm?.mbase?.report_data;
	if (typeof primary === 'function') {
		return primary.bind(globalObj.bilicm?.mbase);
	}
	const fallback = globalObj.BiliCm?.mBase?.report_data;
	if (typeof fallback === 'function') {
		return fallback.bind(globalObj.BiliCm?.mBase);
	}
	return undefined;
}

export function reportBilibiliDownloadConversion(runtime: BilibiliReportRuntime): boolean {
	const trackId = extractBilibiliTrackId(runtime.href);
	if (!trackId) return false;
	if (hasReportedBilibiliTrackId(trackId, runtime.storage, runtime.reportedMemory)) {
		return false;
	}

	const reportFn = getBilibiliReportFn(runtime.globalObj);
	if (!reportFn) {
		runtime.pendingMemory?.add(trackId);
		return false;
	}

	runtime.pendingMemory?.delete(trackId);
	markBilibiliTrackIdReported(trackId, runtime.storage, runtime.reportedMemory);
	try {
		reportFn();
	} catch {
		// Never block the user's download if the third-party SDK throws.
	}
	return true;
}

export function flushPendingBilibiliConversion(runtime: BilibiliReportRuntime): boolean {
	const trackId = extractBilibiliTrackId(runtime.href);
	if (!trackId || !runtime.pendingMemory?.has(trackId)) {
		return false;
	}
	return reportBilibiliDownloadConversion(runtime);
}

function getBrowserSessionStorage(): BilibiliStorageLike | undefined {
	try {
		return window.sessionStorage;
	} catch {
		return undefined;
	}
}

export function ensureBrowserBilibiliSdkLoaded(trackId: string | undefined, onReady?: () => void): void {
	if (typeof document === 'undefined' || typeof window === 'undefined') return;
	const shouldLoad = Boolean(trackId) || isDownloadsLandingPath(window.location.href);
	if (!shouldLoad) return;

	const targetTrackKey = trackId ?? '';
	const existing = document.querySelector<HTMLScriptElement>(`script[${BILIBILI_SDK_ATTR}]`);
	if (existing) {
		const loadedTrackKey = existing.getAttribute(BILIBILI_SDK_ATTR) ?? '';
		if (loadedTrackKey === targetTrackKey) {
			if (onReady && getBilibiliReportFn(window as unknown as BilibiliGlobalSdk)) {
				onReady();
			}
			return;
		}
		existing.remove();
		// Clear stale SDK closures bound to the previous URL's track_id so early clicks queue until reload finishes.
		const globalSdk = window as unknown as BilibiliGlobalSdk;
		globalSdk.bilicm = undefined;
		globalSdk.BiliCm = undefined;
	}

	const script = document.createElement('script');
	script.src = BILIBILI_SDK_SRC;
	script.async = true;
	script.setAttribute(BILIBILI_SDK_ATTR, targetTrackKey);
	if (onReady) {
		script.addEventListener('load', onReady, { once: true });
	}
	(document.head ?? document.documentElement).append(script);
}

export function syncBrowserBilibiliConversion(replaceUrl?: (nextUrl: string) => void): string | undefined {
	if (typeof window === 'undefined') return undefined;
	const storage = getBrowserSessionStorage();
	const activeTrackId = syncBilibiliTrackId({
		href: window.location.href,
		storage,
		replaceUrl,
	});
	ensureBrowserBilibiliSdkLoaded(activeTrackId, () => {
		flushPendingBilibiliConversion({
			href: window.location.href,
			globalObj: window as unknown as BilibiliGlobalSdk,
			storage: getBrowserSessionStorage(),
			reportedMemory: sessionReportedTrackIds,
			pendingMemory: pendingReportTrackIds,
		});
	});
	return activeTrackId;
}

export function reportBrowserBilibiliDownloadConversion(): boolean {
	if (typeof window === 'undefined') return false;
	return reportBilibiliDownloadConversion({
		href: window.location.href,
		globalObj: window as unknown as BilibiliGlobalSdk,
		storage: getBrowserSessionStorage(),
		reportedMemory: sessionReportedTrackIds,
		pendingMemory: pendingReportTrackIds,
	});
}
