export const BILIBILI_TRACK_ID_PARAM = 'track_id';
export const BILIBILI_API2_ENDPOINT = 'https://cm.bilibili.com/conv/api/conversion/ad/cb/v1';
export const BILIBILI_CONVERSION_ROUTE = '/api/acquisition/bilibili-conversion';
export const BILIBILI_DEFAULT_CONV_TYPE = 'APP_FIRST_ACTIVE';
export const BILIBILI_TRACK_ID_STORAGE_KEY = 'sealos_bili_track_id_v1';
export const BILIBILI_REPORTED_STORAGE_KEY = 'sealos_bili_reported_track_ids_v1';

const BILIBILI_UNREPLACED_MACRO = '__TRACKID__';
const MAX_REPORTED_TRACK_IDS = 50;
const MAX_TRACK_ID_LENGTH = 1024;
const MAX_CONV_TIME_MS = 9_999_999_999_999;
const BILIBILI_UPSTREAM_TIMEOUT_MS = 5000;
const IPV4_PATTERN = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export const BILIBILI_ALLOWED_CONV_TYPES = ['APP_FIRST_ACTIVE', 'USER_REGISTER', 'FORM_SUBMIT'] as const;
export type BilibiliConvType = (typeof BILIBILI_ALLOWED_CONV_TYPES)[number];

export type BilibiliStorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export type BilibiliSyncRuntime = {
	href: string;
	storage?: BilibiliStorageLike;
	replaceUrl?: (nextUrl: string) => void;
};

export type BilibiliConversionPayload = {
	trackId: string;
	convType: BilibiliConvType;
	convTime: number;
};

export type BilibiliConversionTransport = (endpoint: string, payload: BilibiliConversionPayload) => boolean;

export type BilibiliReportRuntime = {
	href: string;
	storage?: BilibiliStorageLike;
	reportedMemory: Set<string>;
	send: BilibiliConversionTransport;
	now?: () => number;
	convType?: BilibiliConvType;
};

export type BilibiliApi2Params = {
	trackId: string;
	convType?: BilibiliConvType;
	convTime: number;
	clientIp?: string;
	userAgent?: string;
};

export type BilibiliForwardResult = {
	ok: boolean;
	status: number;
	bilibiliCode?: number;
	bilibiliMessage?: string;
};

const sessionReportedTrackIds = new Set<string>();

export function normalizeBilibiliTrackId(rawValue: string | null | undefined): string | undefined {
	if (!rawValue) return undefined;
	const value = rawValue.trim();
	if (!value || value.length > MAX_TRACK_ID_LENGTH || value === BILIBILI_UNREPLACED_MACRO) {
		return undefined;
	}
	if (Array.from(value).some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)) {
		return undefined;
	}
	return value;
}

export function normalizeBilibiliConvType(rawValue: unknown): BilibiliConvType {
	if (typeof rawValue === 'string') {
		const trimmed = rawValue.trim();
		if ((BILIBILI_ALLOWED_CONV_TYPES as readonly string[]).includes(trimmed)) {
			return trimmed as BilibiliConvType;
		}
	}
	return BILIBILI_DEFAULT_CONV_TYPE;
}

export function normalizeBilibiliConvTime(rawValue: unknown, fallbackNow: number = Date.now()): number {
	if (
		typeof rawValue === 'number' &&
		Number.isSafeInteger(rawValue) &&
		rawValue > 0 &&
		rawValue <= MAX_CONV_TIME_MS
	) {
		return rawValue;
	}
	return Math.min(Math.max(Math.trunc(fallbackNow), 1), MAX_CONV_TIME_MS);
}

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
		return normalizeBilibiliTrackId(url.searchParams.get(BILIBILI_TRACK_ID_PARAM));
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

	const saved = normalizeBilibiliTrackId(readStorageItem(runtime.storage, BILIBILI_TRACK_ID_STORAGE_KEY));
	if (!saved) return undefined;

	const nextRelativeUrl = appendBilibiliTrackIdToUrl(runtime.href, saved);
	if (nextRelativeUrl && runtime.replaceUrl) {
		runtime.replaceUrl(nextRelativeUrl);
	}
	return saved;
}

export function extractClientIpv4(headers: Pick<Headers, 'get'>): string | undefined {
	const forwarded = headers.get('x-forwarded-for');
	const candidates = [
		headers.get('x-real-ip')?.trim() ?? '',
		...(forwarded ? forwarded.split(',').map((entry) => entry.trim()) : []),
	];
	for (const candidate of candidates) {
		const normalized = candidate.startsWith('::ffff:') ? candidate.slice(7) : candidate;
		if (IPV4_PATTERN.test(normalized)) {
			return normalized;
		}
	}
	return undefined;
}

export function buildBilibiliApi2Url(params: BilibiliApi2Params): string {
	const trackId = normalizeBilibiliTrackId(params.trackId);
	if (!trackId) {
		throw new Error('invalid track_id');
	}
	const url = new URL(BILIBILI_API2_ENDPOINT);
	url.searchParams.set('conv_type', normalizeBilibiliConvType(params.convType));
	url.searchParams.set('conv_time', String(normalizeBilibiliConvTime(params.convTime)));
	url.searchParams.set('track_id', trackId);
	if (params.clientIp && IPV4_PATTERN.test(params.clientIp)) {
		url.searchParams.set('client_ip', params.clientIp);
	}
	const userAgent = params.userAgent?.trim();
	if (userAgent) {
		url.searchParams.set('ua', userAgent);
	}
	return url.toString();
}

export async function forwardBilibiliConversion(
	params: BilibiliApi2Params,
	fetchImpl: typeof fetch = fetch,
): Promise<BilibiliForwardResult> {
	const targetUrl = buildBilibiliApi2Url(params);
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), BILIBILI_UPSTREAM_TIMEOUT_MS);
	try {
		const response = await fetchImpl(targetUrl, {
			method: 'GET',
			cache: 'no-store',
			signal: controller.signal,
		});
		let bilibiliCode: number | undefined;
		let bilibiliMessage: string | undefined;
		try {
			const data = (await response.json()) as { code?: unknown; message?: unknown };
			if (typeof data.code === 'number') bilibiliCode = data.code;
			if (typeof data.message === 'string') bilibiliMessage = data.message;
		} catch {
			// Upstream returned non-JSON body.
		}
		const ok = response.ok && bilibiliCode === 0;
		return {
			ok,
			status: response.status,
			bilibiliCode,
			bilibiliMessage,
		};
	} catch {
		return {
			ok: false,
			status: 502,
			bilibiliMessage: 'upstream request failed',
		};
	} finally {
		clearTimeout(timeout);
	}
}

export function reportBilibiliDownloadConversion(runtime: BilibiliReportRuntime): boolean {
	const trackId =
		extractBilibiliTrackId(runtime.href) ??
		normalizeBilibiliTrackId(readStorageItem(runtime.storage, BILIBILI_TRACK_ID_STORAGE_KEY));
	if (!trackId) return false;
	if (hasReportedBilibiliTrackId(trackId, runtime.storage, runtime.reportedMemory)) {
		return false;
	}

	const payload: BilibiliConversionPayload = {
		trackId,
		convType: normalizeBilibiliConvType(runtime.convType),
		convTime: normalizeBilibiliConvTime(runtime.now ? runtime.now() : Date.now()),
	};
	try {
		const dispatched = runtime.send(BILIBILI_CONVERSION_ROUTE, payload);
		if (!dispatched) return false;
	} catch {
		return false;
	}
	markBilibiliTrackIdReported(trackId, runtime.storage, runtime.reportedMemory);
	return true;
}

function getBrowserSessionStorage(): BilibiliStorageLike | undefined {
	try {
		return window.sessionStorage;
	} catch {
		return undefined;
	}
}

function sendBrowserConversion(endpoint: string, payload: BilibiliConversionPayload): boolean {
	const body = JSON.stringify(payload);
	if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
		try {
			const blob = new Blob([body], { type: 'application/json' });
			if (navigator.sendBeacon(endpoint, blob)) {
				return true;
			}
		} catch {
			// Fallback to keepalive fetch below.
		}
	}
	if (typeof fetch === 'function') {
		void fetch(endpoint, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body,
			keepalive: true,
		}).catch(() => {});
		return true;
	}
	return false;
}

export function syncBrowserBilibiliConversion(replaceUrl?: (nextUrl: string) => void): string | undefined {
	if (typeof window === 'undefined') return undefined;
	const storage = getBrowserSessionStorage();
	return syncBilibiliTrackId({
		href: window.location.href,
		storage,
		replaceUrl,
	});
}

export function reportBrowserBilibiliDownloadConversion(): boolean {
	if (typeof window === 'undefined') return false;
	return reportBilibiliDownloadConversion({
		href: window.location.href,
		storage: getBrowserSessionStorage(),
		reportedMemory: sessionReportedTrackIds,
		send: sendBrowserConversion,
	});
}
