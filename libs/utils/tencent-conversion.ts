import { isDesktopInstallerUrl } from './desktop-download-feed.ts';

export const TENCENT_ADS_API_ENDPOINT = 'https://api.e.qq.com/v3.0/user_actions/add';
export const TENCENT_CONVERSION_ROUTE = '/api/acquisition/tencent-conversion';
export const TENCENT_DEFAULT_ACTION_TYPE = 'LANDING_PAGE_CLICK';
export const TENCENT_ATTRIBUTION_STORAGE_KEY = 'sealos_tencent_ad_attribution_v1';
export const TENCENT_ACTIVE_SESSION_STORAGE_KEY = 'sealos_tencent_ad_session_url_v1';
export const TENCENT_ATTRIBUTION_COOKIE = 'sealos_tencent_ad_v1';
export const TENCENT_REPORTED_STORAGE_KEY = 'sealos_tencent_ad_reported_v1';
export const TENCENT_ATTRIBUTION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const TENCENT_ATTRIBUTION_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;
export const TENCENT_UPSTREAM_TIMEOUT_MS = 5000;

export const TENCENT_CN_HOSTS = ['sealos.cn', 'www.sealos.cn', 'sealos.run', 'www.sealos.run'] as const;
const TENCENT_CN_HOST_SET = new Set<string>(TENCENT_CN_HOSTS);
const OVERSEAS_HOST_PATTERNS = [/^(?:.+\.)?sealos\.io$/i, /^(?:.+\.)?sealos\.app$/i] as const;

export const TENCENT_CLICK_ID_TYPES = ['gdt_vid', 'qz_gdt', 'weixinadinfo'] as const;
export type TencentClickIdType = (typeof TENCENT_CLICK_ID_TYPES)[number];

export const TENCENT_ALLOWED_ACTION_TYPES = [
	'LANDING_PAGE_CLICK',
	'RESERVATION',
	'COMPLETE_ORDER',
	'REGISTER',
	'VIEW_CONTENT',
	'ACTIVATE_APP',
] as const;
export type TencentActionType = (typeof TENCENT_ALLOWED_ACTION_TYPES)[number];

const MAX_CLICK_ID_LENGTH = 256;
const MAX_LANDING_URL_LENGTH = 2048;
const MAX_REPORTED_KEYS = 50;
const MAX_UNIX_SECONDS = 9_999_999_999;
const OUTER_ACTION_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const UNREPLACED_MACRO_PATTERNS = [/^__[A-Z0-9_]+__$/, /^\{[A-Za-z0-9_]+\}$/, /^\$\{[A-Za-z0-9_]+\}$/] as const;

export type TencentStorageLike = Pick<Storage, 'getItem' | 'setItem'> & {
	removeItem?: (key: string) => void;
};

export type TencentClickInput = {
	gdtVid?: unknown;
	qzGdt?: unknown;
	weixinadinfo?: unknown;
};

export type TencentResolvedClick = {
	clickId: string;
	clickIdType: TencentClickIdType;
	gdtVid?: string;
	qzGdt?: string;
	weixinadinfo?: string;
};

export type TencentAttribution = TencentResolvedClick & {
	version: 1;
	landingUrl: string;
	capturedAt: number;
};

export type TencentSyncRuntime = {
	href: string;
	localStorage?: TencentStorageLike;
	sessionStorage?: TencentStorageLike;
	cookie?: string;
	writeCookie?: (value: string) => void;
	replaceUrl?: (nextUrl: string) => void;
	now?: () => number;
};

export type TencentConversionClientPayload = {
	gdtVid?: string;
	qzGdt?: string;
	weixinadinfo?: string;
	landingUrl: string;
	downloadUrl: string;
	actionTime: number;
};

export type TencentConversionCallbacks = {
	onConfirmed: () => void;
	onFailed: () => void;
};

export type TencentConversionTransport = (
	endpoint: string,
	payload: TencentConversionClientPayload,
	callbacks?: TencentConversionCallbacks,
) => boolean;

export type TencentReportRuntime = {
	href: string;
	downloadUrl: string;
	localStorage?: TencentStorageLike;
	sessionStorage?: TencentStorageLike;
	cookie?: string;
	writeCookie?: (value: string) => void;
	reportedMemory: Set<string>;
	send: TencentConversionTransport;
	now?: () => number;
};

export type TencentAdsActionPayload = {
	outer_action_id: string;
	action_time: number;
	action_type: TencentActionType;
	channel: 'TENCENT';
	url: string;
	trace: {
		click_id: string;
	};
};

export type TencentAdsRequestBody = {
	account_id: number;
	user_action_set_id: number;
	actions: [TencentAdsActionPayload];
};

export type TencentForwardParams = {
	accessToken: string;
	accountId: number;
	userActionSetId: number;
	clickId: string;
	actionType?: TencentActionType;
	actionTime: number;
	outerActionId: string;
	landingUrl: string;
	timestamp?: number;
	nonce: string;
	timeoutMs?: number;
};

export type TencentForwardResult = {
	ok: boolean;
	status: number;
	tencentCode?: number;
	tencentMessage?: string;
	timedOut?: boolean;
};

const sessionReportedKeys = new Set<string>();

function hasControlChars(value: string): boolean {
	return (
		Array.from(value).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) ||
		/\p{Cc}/u.test(value)
	);
}

export function isTencentCnHost(hostname: string): boolean {
	return TENCENT_CN_HOST_SET.has(hostname.trim().toLowerCase());
}

export function isOverseasHost(hostname: string): boolean {
	const normalized = hostname.trim().toLowerCase();
	return OVERSEAS_HOST_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isTencentCnHref(href: string): boolean {
	if (!href || hasControlChars(href)) return false;
	try {
		const url = new URL(href);
		return (
			url.protocol === 'https:' && !url.username && !url.password && !url.port && isTencentCnHost(url.hostname)
		);
	} catch {
		return false;
	}
}

export function isTencentCnDeployment(env: Record<string, string | undefined> = process.env): boolean {
	const enabled = env['TENCENT_ADS_CONVERSION_ENABLED']?.trim().toLowerCase();
	if (enabled === '0' || enabled === 'false') {
		return false;
	}
	const appUrl = env['NEXT_PUBLIC_APP_URL']?.trim();
	if (appUrl) {
		try {
			const parsed = new URL(appUrl);
			if (isOverseasHost(parsed.hostname)) {
				return false;
			}
		} catch {
			// Ignore malformed NEXT_PUBLIC_APP_URL; origin check still enforces CN hosts.
		}
	}
	return true;
}

export function normalizeTencentParam(rawValue: unknown, maxLength: number = MAX_CLICK_ID_LENGTH): string | undefined {
	if (typeof rawValue !== 'string') return undefined;
	const value = rawValue.trim();
	if (!value || value.length > maxLength || hasControlChars(value)) {
		return undefined;
	}
	if (UNREPLACED_MACRO_PATTERNS.some((pattern) => pattern.test(value))) {
		return undefined;
	}
	return value;
}

export function normalizeTencentClickId(rawValue: unknown): string | undefined {
	const value = normalizeTencentParam(rawValue, MAX_CLICK_ID_LENGTH);
	if (!value) return undefined;
	return /^[A-Za-z0-9._:=+/-]+$/.test(value) ? value : undefined;
}

export function normalizeTencentClickIdType(rawValue: unknown): TencentClickIdType | undefined {
	if (typeof rawValue !== 'string') return undefined;
	const trimmed = rawValue.trim();
	return (TENCENT_CLICK_ID_TYPES as readonly string[]).includes(trimmed)
		? (trimmed as TencentClickIdType)
		: undefined;
}

export function normalizeTencentActionType(rawValue: unknown): TencentActionType {
	if (typeof rawValue === 'string') {
		const normalized = rawValue.trim().toUpperCase();
		if ((TENCENT_ALLOWED_ACTION_TYPES as readonly string[]).includes(normalized)) {
			return normalized as TencentActionType;
		}
	}
	return TENCENT_DEFAULT_ACTION_TYPE;
}

export function normalizeTencentActionTime(rawValue: unknown, fallbackNowMs: number = Date.now()): number {
	const fallbackSec = Math.min(Math.max(Math.floor(fallbackNowMs / 1000), 1), MAX_UNIX_SECONDS);
	if (typeof rawValue === 'number' && Number.isFinite(rawValue) && rawValue > 0) {
		const seconds = rawValue > MAX_UNIX_SECONDS ? Math.floor(rawValue / 1000) : Math.floor(rawValue);
		if (seconds > 0 && seconds <= MAX_UNIX_SECONDS) {
			return seconds;
		}
	}
	return fallbackSec;
}

export function normalizeTencentOuterActionId(rawValue: unknown): string | undefined {
	if (typeof rawValue !== 'string') return undefined;
	const trimmed = rawValue.trim();
	return OUTER_ACTION_ID_PATTERN.test(trimmed) ? trimmed : undefined;
}

export function sanitizeTencentLandingUrl(rawUrl: unknown): string | undefined {
	if (typeof rawUrl !== 'string' || !rawUrl || hasControlChars(rawUrl)) return undefined;
	try {
		const parsed = new URL(rawUrl);
		if (
			parsed.protocol !== 'https:' ||
			parsed.username ||
			parsed.password ||
			parsed.port ||
			!isTencentCnHost(parsed.hostname)
		) {
			return undefined;
		}
		parsed.hash = '';
		const clean = parsed.toString();
		if (clean.length <= MAX_LANDING_URL_LENGTH) {
			return clean;
		}
		const trimmed = `${parsed.origin}${parsed.pathname}`;
		return trimmed.length <= MAX_LANDING_URL_LENGTH ? trimmed : parsed.origin;
	} catch {
		return undefined;
	}
}

export function parseWeixinAdInfo(value: string): { traceId?: string } {
	const rawTrace = value.split('.')[1]?.trim();
	const traceId = rawTrace && rawTrace !== '0' ? normalizeTencentClickId(rawTrace) : undefined;
	return traceId ? { traceId } : {};
}

/**
 * Resolve a real per-click identifier from Tencent Ads parameters.
 * Priority: gdt_vid > qz_gdt > non-zero traceId segment parsed from weixinadinfo.
 */
export function resolveTencentClick(input: TencentClickInput): TencentResolvedClick | undefined {
	const gdtVid = normalizeTencentClickId(input.gdtVid);
	const qzGdt = normalizeTencentClickId(input.qzGdt);
	const weixinadinfo = normalizeTencentClickId(input.weixinadinfo);

	if (gdtVid) {
		return {
			clickId: gdtVid,
			clickIdType: 'gdt_vid',
			gdtVid,
			...(qzGdt ? { qzGdt } : {}),
			...(weixinadinfo ? { weixinadinfo } : {}),
		};
	}
	if (qzGdt) {
		return {
			clickId: qzGdt,
			clickIdType: 'qz_gdt',
			qzGdt,
			...(weixinadinfo ? { weixinadinfo } : {}),
		};
	}
	if (weixinadinfo) {
		const { traceId } = parseWeixinAdInfo(weixinadinfo);
		if (traceId) {
			return {
				clickId: traceId,
				clickIdType: 'weixinadinfo',
				weixinadinfo,
			};
		}
	}

	return undefined;
}

/**
 * Extract Tencent Ads per-click attribution parameters from a CN landing URL.
 * Returns undefined when no real per-click identifier (gdt_vid, qz_gdt, or non-zero weixinadinfo traceId) is present.
 */
export function extractTencentClickAttribution(
	href: string,
	options: { now?: number } = {},
): TencentAttribution | undefined {
	const landingUrl = sanitizeTencentLandingUrl(href);
	if (!landingUrl) return undefined;

	let url: URL;
	try {
		url = new URL(landingUrl);
	} catch {
		return undefined;
	}

	const resolved = resolveTencentClick({
		gdtVid: url.searchParams.get('gdt_vid'),
		qzGdt: url.searchParams.get('qz_gdt'),
		weixinadinfo: url.searchParams.get('weixinadinfo'),
	});
	if (!resolved) {
		return undefined;
	}

	const capturedAt = typeof options.now === 'number' && Number.isFinite(options.now) ? options.now : Date.now();
	return {
		version: 1,
		...resolved,
		landingUrl,
		capturedAt,
	};
}

function readStorageItem(storage: TencentStorageLike | undefined, key: string): string | null {
	if (!storage) return null;
	try {
		return storage.getItem(key);
	} catch {
		return null;
	}
}

function writeStorageItem(storage: TencentStorageLike | undefined, key: string, value: string): void {
	if (!storage) return;
	try {
		storage.setItem(key, value);
	} catch {
		// Ignore blocked or quota-exceeded WebView storage.
	}
}

function encodeBase64Url(value: string): string {
	return btoa(Array.from(new TextEncoder().encode(value), (byte) => String.fromCharCode(byte)).join(''))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

function decodeBase64Url(value: string): string {
	return new TextDecoder('utf-8', { fatal: true }).decode(
		Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0)),
	);
}

function parsePersistedAttribution(raw: unknown, nowMs: number): TencentAttribution | undefined {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
	const record = raw as Record<string, unknown>;
	if (record['version'] !== 1) return undefined;

	const landingUrl = sanitizeTencentLandingUrl(record['landingUrl']);
	const capturedAt = typeof record['capturedAt'] === 'number' ? record['capturedAt'] : Number.NaN;
	if (!landingUrl || !Number.isFinite(capturedAt)) {
		return undefined;
	}
	if (nowMs - capturedAt > TENCENT_ATTRIBUTION_TTL_MS || capturedAt > nowMs + 60_000) {
		return undefined;
	}

	const resolved = resolveTencentClick({
		gdtVid: record['gdtVid'],
		qzGdt: record['qzGdt'],
		weixinadinfo: record['weixinadinfo'],
	});
	if (!resolved) {
		return undefined;
	}

	return {
		version: 1,
		...resolved,
		landingUrl,
		capturedAt,
	};
}

function readAttributionFromJson(raw: string | null, nowMs: number): TencentAttribution | undefined {
	if (!raw) return undefined;
	try {
		return parsePersistedAttribution(JSON.parse(raw), nowMs);
	} catch {
		return undefined;
	}
}

export function readTencentAttributionCookie(
	cookieHeader: string | undefined,
	nowMs: number = Date.now(),
): TencentAttribution | undefined {
	if (!cookieHeader) return undefined;
	for (const part of cookieHeader.split(';')) {
		const trimmed = part.trim();
		if (!trimmed.startsWith(`${TENCENT_ATTRIBUTION_COOKIE}=`)) continue;
		const encoded = trimmed.slice(TENCENT_ATTRIBUTION_COOKIE.length + 1);
		if (!encoded || encoded.length > 3600 || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
			return undefined;
		}
		try {
			return parsePersistedAttribution(JSON.parse(decodeBase64Url(encoded)), nowMs);
		} catch {
			return undefined;
		}
	}
	return undefined;
}

export function buildTencentAttributionCookieHeader(attribution: TencentAttribution, href: string): string | undefined {
	if (!isTencentCnHref(href)) return undefined;
	let hostname: string;
	try {
		hostname = new URL(href).hostname.toLowerCase();
	} catch {
		return undefined;
	}
	let compactPayload: TencentAttribution = attribution;
	let encoded = encodeBase64Url(JSON.stringify(compactPayload));
	if (encoded.length > 3200) {
		const landing = new URL(attribution.landingUrl);
		compactPayload = {
			...attribution,
			landingUrl: `${landing.origin}${landing.pathname}`,
		};
		encoded = encodeBase64Url(JSON.stringify(compactPayload));
	}
	if (encoded.length > 3600) {
		return undefined;
	}
	// Scope cookie to apex sealos.cn on CN marketing domains so www.sealos.cn and sealos.cn share state,
	// while keeping host-only scope on sealos.run to avoid exposing ad click IDs to tenant subdomains.
	const domainPart = hostname === 'sealos.cn' || hostname === 'www.sealos.cn' ? '; Domain=sealos.cn' : '';
	return `${TENCENT_ATTRIBUTION_COOKIE}=${encoded}${domainPart}; Path=/; Secure; SameSite=Lax; Max-Age=${TENCENT_ATTRIBUTION_COOKIE_MAX_AGE}`;
}

export function writePersistedTencentAttribution(
	runtime: Pick<TencentSyncRuntime, 'href' | 'localStorage' | 'sessionStorage' | 'writeCookie'>,
	attribution: TencentAttribution,
): void {
	const serialized = JSON.stringify(attribution);
	writeStorageItem(runtime.localStorage, TENCENT_ATTRIBUTION_STORAGE_KEY, serialized);
	writeStorageItem(runtime.sessionStorage, TENCENT_ATTRIBUTION_STORAGE_KEY, serialized);
	if (runtime.writeCookie) {
		const cookieHeader = buildTencentAttributionCookieHeader(attribution, runtime.href);
		if (cookieHeader) {
			try {
				runtime.writeCookie(cookieHeader);
			} catch {
				// Ignore cookie write errors in restricted WebViews.
			}
		}
	}
}

export function readPersistedTencentAttribution(
	runtime: Pick<TencentSyncRuntime, 'href' | 'localStorage' | 'sessionStorage' | 'cookie' | 'writeCookie' | 'now'>,
): TencentAttribution | undefined {
	const nowMs = runtime.now ? runtime.now() : Date.now();
	const fromLocal = readAttributionFromJson(
		readStorageItem(runtime.localStorage, TENCENT_ATTRIBUTION_STORAGE_KEY),
		nowMs,
	);
	const fromSession = readAttributionFromJson(
		readStorageItem(runtime.sessionStorage, TENCENT_ATTRIBUTION_STORAGE_KEY),
		nowMs,
	);
	const fromCookie = readTencentAttributionCookie(runtime.cookie, nowMs);

	const resolved = fromLocal ?? fromSession ?? fromCookie;
	if (!resolved) return undefined;

	// Re-hydrate missing storage layers so PC WeChat WebView sessions stay resilient across reloads/tabs.
	if (!fromLocal || !fromSession || !fromCookie) {
		writePersistedTencentAttribution(runtime, resolved);
	}
	return resolved;
}

function readActiveTabUrlClick(
	sessionStorage: TencentStorageLike | undefined,
): Pick<TencentAttribution, 'clickId' | 'clickIdType'> | undefined {
	const raw = readStorageItem(sessionStorage, TENCENT_ACTIVE_SESSION_STORAGE_KEY);
	if (!raw) return undefined;
	try {
		const parsed = JSON.parse(raw) as Record<string, unknown>;
		const clickId = normalizeTencentClickId(parsed['clickId']);
		const clickIdType = normalizeTencentClickIdType(parsed['clickIdType']);
		if (clickId && (clickIdType === 'gdt_vid' || clickIdType === 'qz_gdt')) {
			return { clickId, clickIdType };
		}
	} catch {
		return undefined;
	}
	return undefined;
}

function writeActiveTabUrlClick(
	sessionStorage: TencentStorageLike | undefined,
	attribution: Pick<TencentAttribution, 'clickId' | 'clickIdType'>,
): void {
	if (attribution.clickIdType !== 'gdt_vid' && attribution.clickIdType !== 'qz_gdt') {
		return;
	}
	writeStorageItem(
		sessionStorage,
		TENCENT_ACTIVE_SESSION_STORAGE_KEY,
		JSON.stringify({ clickId: attribution.clickId, clickIdType: attribution.clickIdType }),
	);
}

export function appendTencentClickParamToUrl(
	href: string,
	attribution: Pick<TencentAttribution, 'clickId' | 'clickIdType'>,
): string | undefined {
	if (!isTencentCnHref(href)) return undefined;
	if (attribution.clickIdType !== 'gdt_vid' && attribution.clickIdType !== 'qz_gdt') {
		return undefined;
	}
	try {
		const parsed = new URL(href);
		if (
			parsed.searchParams.get('gdt_vid')?.trim() ||
			parsed.searchParams.get('qz_gdt')?.trim() ||
			parsed.searchParams.get('weixinadinfo')?.trim() ||
			parsed.searchParams.get('wx_aid')?.trim()
		) {
			return undefined;
		}
		parsed.searchParams.set(attribution.clickIdType, attribution.clickId);
		return `${parsed.pathname}${parsed.search}${parsed.hash}`;
	} catch {
		return undefined;
	}
}

/**
 * Capture Tencent Ads click parameters from the current CN URL into 7-day resilient storage
 * (localStorage + sessionStorage + first-party cookie), while scoping history.replaceState
 * URL continuity strictly to the active tab session (sessionStorage).
 */
export function syncTencentAttribution(runtime: TencentSyncRuntime): TencentAttribution | undefined {
	if (!isTencentCnHref(runtime.href)) {
		return undefined;
	}
	const nowMs = runtime.now ? runtime.now() : Date.now();
	const existing = readPersistedTencentAttribution(runtime);
	const fromUrl = extractTencentClickAttribution(runtime.href, { now: nowMs });

	if (fromUrl) {
		const merged: TencentAttribution =
			existing && existing.clickId === fromUrl.clickId && existing.clickIdType === fromUrl.clickIdType
				? {
						...existing,
						...fromUrl,
						landingUrl: existing.landingUrl,
						capturedAt: existing.capturedAt,
					}
				: fromUrl;
		writePersistedTencentAttribution(runtime, merged);
		writeActiveTabUrlClick(runtime.sessionStorage, merged);
		return merged;
	}

	if (!existing) {
		return undefined;
	}

	const activeTabClick = readActiveTabUrlClick(runtime.sessionStorage);
	if (
		activeTabClick &&
		activeTabClick.clickId === existing.clickId &&
		activeTabClick.clickIdType === existing.clickIdType
	) {
		const nextRelativeUrl = appendTencentClickParamToUrl(runtime.href, activeTabClick);
		if (nextRelativeUrl && runtime.replaceUrl) {
			try {
				runtime.replaceUrl(nextRelativeUrl);
			} catch {
				// Ignore history API errors in restricted WebViews.
			}
		}
	}
	return existing;
}

export function resolveDesktopDownloadUrl(rawHref: string | null | undefined): string | undefined {
	if (!rawHref) return undefined;
	if (isDesktopInstallerUrl(rawHref)) {
		return rawHref;
	}
	try {
		const parsed = new URL(rawHref);
		if (parsed.pathname === '/api/acquisition/handoff') {
			const target = parsed.searchParams.get('to');
			if (target && isDesktopInstallerUrl(target)) {
				return target;
			}
		}
	} catch {
		return undefined;
	}
	return undefined;
}

function readReportedList(storage: TencentStorageLike | undefined): string[] {
	const raw = readStorageItem(storage, TENCENT_REPORTED_STORAGE_KEY);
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

export function buildClientDedupKey(attribution: Pick<TencentAttribution, 'clickId' | 'clickIdType'>): string {
	return `${attribution.clickIdType}:${attribution.clickId}`;
}

export function hasReportedTencentConversion(
	dedupKey: string,
	storages: Array<TencentStorageLike | undefined>,
	reportedMemory: Set<string> = sessionReportedKeys,
): boolean {
	if (reportedMemory.has(dedupKey)) return true;
	return storages.some((storage) => readReportedList(storage).includes(dedupKey));
}

export function markTencentConversionReported(
	dedupKey: string,
	storages: Array<TencentStorageLike | undefined>,
	reportedMemory: Set<string> = sessionReportedKeys,
): void {
	reportedMemory.add(dedupKey);
	for (const storage of storages) {
		if (!storage) continue;
		const existing = readReportedList(storage);
		if (existing.includes(dedupKey)) continue;
		const next = [...existing, dedupKey].slice(-MAX_REPORTED_KEYS);
		writeStorageItem(storage, TENCENT_REPORTED_STORAGE_KEY, JSON.stringify(next));
	}
}

/**
 * Trigger a non-blocking server-side Tencent Ads download conversion upload when a
 * valid CN desktop installer download is initiated on sealos.cn / sealos.run.
 */
export function reportTencentDownloadConversion(runtime: TencentReportRuntime): boolean {
	if (!isTencentCnHref(runtime.href)) {
		return false;
	}
	const downloadUrl = resolveDesktopDownloadUrl(runtime.downloadUrl);
	if (!downloadUrl) {
		return false;
	}
	const nowMs = runtime.now ? runtime.now() : Date.now();
	const attribution = syncTencentAttribution({
		href: runtime.href,
		localStorage: runtime.localStorage,
		sessionStorage: runtime.sessionStorage,
		cookie: runtime.cookie,
		writeCookie: runtime.writeCookie,
		now: () => nowMs,
	});
	if (!attribution) {
		return false;
	}

	const dedupKey = buildClientDedupKey(attribution);
	const storages = [runtime.localStorage, runtime.sessionStorage];
	if (hasReportedTencentConversion(dedupKey, storages, runtime.reportedMemory)) {
		return false;
	}

	const payload: TencentConversionClientPayload = {
		...(attribution.gdtVid ? { gdtVid: attribution.gdtVid } : {}),
		...(attribution.qzGdt ? { qzGdt: attribution.qzGdt } : {}),
		...(attribution.weixinadinfo ? { weixinadinfo: attribution.weixinadinfo } : {}),
		landingUrl: attribution.landingUrl,
		downloadUrl,
		actionTime: normalizeTencentActionTime(nowMs, nowMs),
	};

	runtime.reportedMemory.add(dedupKey);
	const callbacks: TencentConversionCallbacks = {
		onConfirmed: () => {
			markTencentConversionReported(dedupKey, storages, runtime.reportedMemory);
		},
		onFailed: () => {
			runtime.reportedMemory.delete(dedupKey);
		},
	};

	try {
		const dispatched = runtime.send(TENCENT_CONVERSION_ROUTE, payload, callbacks);
		if (!dispatched) {
			runtime.reportedMemory.delete(dedupKey);
			return false;
		}
	} catch {
		runtime.reportedMemory.delete(dedupKey);
		return false;
	}

	return true;
}

export function buildTencentApiUrl(params: { accessToken: string; timestamp: number; nonce: string }): string {
	const url = new URL(TENCENT_ADS_API_ENDPOINT);
	url.searchParams.set('access_token', params.accessToken);
	url.searchParams.set('timestamp', String(params.timestamp));
	url.searchParams.set('nonce', params.nonce);
	return url.toString();
}

export function buildTencentUserActionsPayload(params: {
	accountId: number;
	userActionSetId: number;
	clickId: string;
	actionType?: TencentActionType;
	actionTime: number;
	outerActionId: string;
	landingUrl: string;
}): TencentAdsRequestBody {
	const clickId = normalizeTencentClickId(params.clickId);
	if (!clickId) {
		throw new Error('invalid click_id');
	}
	const outerActionId = normalizeTencentOuterActionId(params.outerActionId);
	if (!outerActionId) {
		throw new Error('invalid outer_action_id');
	}
	const landingUrl = sanitizeTencentLandingUrl(params.landingUrl);
	if (!landingUrl) {
		throw new Error('invalid landing_url');
	}
	const actionType = normalizeTencentActionType(params.actionType);
	const action: TencentAdsActionPayload = {
		outer_action_id: outerActionId,
		action_time: normalizeTencentActionTime(params.actionTime),
		action_type: actionType,
		channel: 'TENCENT',
		url: landingUrl,
		trace: {
			click_id: clickId,
		},
	};

	return {
		account_id: params.accountId,
		user_action_set_id: params.userActionSetId,
		actions: [action],
	};
}

export async function forwardTencentConversion(
	params: TencentForwardParams,
	fetchImpl: typeof fetch = fetch,
): Promise<TencentForwardResult> {
	const timestamp = params.timestamp ?? Math.floor(Date.now() / 1000);
	const targetUrl = buildTencentApiUrl({
		accessToken: params.accessToken,
		timestamp,
		nonce: params.nonce,
	});
	const body = buildTencentUserActionsPayload({
		accountId: params.accountId,
		userActionSetId: params.userActionSetId,
		clickId: params.clickId,
		actionType: params.actionType,
		actionTime: params.actionTime,
		outerActionId: params.outerActionId,
		landingUrl: params.landingUrl,
	});

	const timeoutMs = params.timeoutMs ?? TENCENT_UPSTREAM_TIMEOUT_MS;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetchImpl(targetUrl, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(body),
			cache: 'no-store',
			signal: controller.signal,
		});
		let tencentCode: number | undefined;
		let tencentMessage: string | undefined;
		try {
			const data = (await response.json()) as {
				code?: unknown;
				message?: unknown;
				message_cn?: unknown;
			};
			if (typeof data.code === 'number') tencentCode = data.code;
			if (typeof data.message_cn === 'string' && data.message_cn) {
				tencentMessage = data.message_cn;
			} else if (typeof data.message === 'string') {
				tencentMessage = data.message;
			}
		} catch {
			// Upstream returned non-JSON body.
		}
		const ok = response.ok && tencentCode === 0;
		return {
			ok,
			status: response.status,
			...(tencentCode !== undefined ? { tencentCode } : {}),
			...(tencentMessage !== undefined ? { tencentMessage } : {}),
		};
	} catch (error) {
		const timedOut = error instanceof Error && error.name === 'AbortError';
		return {
			ok: false,
			status: timedOut ? 504 : 502,
			tencentMessage: timedOut ? 'upstream request timed out' : 'upstream request failed',
			...(timedOut ? { timedOut: true } : {}),
		};
	} finally {
		clearTimeout(timer);
	}
}

function getSafeStorage(kind: 'localStorage' | 'sessionStorage'): TencentStorageLike | undefined {
	try {
		return window[kind];
	} catch {
		return undefined;
	}
}

function writeBrowserCookie(value: string): void {
	try {
		// biome-ignore lint/suspicious/noDocumentCookie: First-party fallback cookie for PC WeChat built-in browser attribution continuity.
		document.cookie = value;
	} catch {
		// Ignore cookie blocking.
	}
}

/**
 * Prefer keepalive fetch so browser-side TENCENT_REPORTED_STORAGE_KEY is only written
 * when the server confirms HTTP 2xx AND `{ ok: true }`. This allows retries after
 * transient errors or `{ ok: false, skipped: true }` without blocking installer downloads.
 */
export function sendBrowserTencentConversion(
	endpoint: string,
	payload: TencentConversionClientPayload,
	callbacks?: TencentConversionCallbacks,
	deps: {
		fetchImpl?: typeof fetch;
		sendBeaconImpl?: (url: string, data?: BodyInit | null) => boolean;
	} = {},
): boolean {
	const body = JSON.stringify(payload);
	const fetchFn = deps.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
	if (fetchFn) {
		void fetchFn(endpoint, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body,
			keepalive: true,
		})
			.then(async (response) => {
				if (!response.ok) {
					callbacks?.onFailed();
					return;
				}
				let confirmed = false;
				try {
					const data = (await response.json()) as { ok?: unknown };
					confirmed = data?.ok === true;
				} catch {
					confirmed = false;
				}
				if (confirmed) {
					callbacks?.onConfirmed();
				} else {
					callbacks?.onFailed();
				}
			})
			.catch(() => {
				callbacks?.onFailed();
			});
		return true;
	}
	const sendBeaconFn =
		deps.sendBeaconImpl ??
		(typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
			? navigator.sendBeacon.bind(navigator)
			: undefined);
	if (sendBeaconFn) {
		try {
			const blob = new Blob([body], { type: 'application/json' });
			if (sendBeaconFn(endpoint, blob)) {
				callbacks?.onConfirmed();
				return true;
			}
		} catch {
			return false;
		}
	}
	return false;
}

export function syncBrowserTencentAttribution(replaceUrl?: (nextUrl: string) => void): TencentAttribution | undefined {
	if (typeof window === 'undefined') return undefined;
	return syncTencentAttribution({
		href: window.location.href,
		localStorage: getSafeStorage('localStorage'),
		sessionStorage: getSafeStorage('sessionStorage'),
		cookie: typeof document !== 'undefined' ? document.cookie : undefined,
		writeCookie: writeBrowserCookie,
		replaceUrl,
	});
}

export function reportBrowserTencentDownloadConversion(downloadUrl: string): boolean {
	if (typeof window === 'undefined') return false;
	return reportTencentDownloadConversion({
		href: window.location.href,
		downloadUrl,
		localStorage: getSafeStorage('localStorage'),
		sessionStorage: getSafeStorage('sessionStorage'),
		cookie: typeof document !== 'undefined' ? document.cookie : undefined,
		writeCookie: writeBrowserCookie,
		reportedMemory: sessionReportedKeys,
		send: (endpoint, payload, callbacks) => sendBrowserTencentConversion(endpoint, payload, callbacks),
	});
}
