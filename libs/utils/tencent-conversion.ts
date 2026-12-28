import { isDesktopInstallerUrl } from './desktop-download-feed.ts';

export const TENCENT_ADS_API_ENDPOINT = 'https://api.e.qq.com/v3.0/user_actions/add';
export const TENCENT_CONVERSION_ROUTE = '/api/acquisition/tencent-conversion';
export const TENCENT_DEFAULT_ACTION_TYPE = 'DOWNLOAD';
export const TENCENT_DEFAULT_CUSTOM_ACTION = 'download_click';
export const TENCENT_ATTRIBUTION_STORAGE_KEY = 'sealos_tencent_ad_attribution_v1';
export const TENCENT_ATTRIBUTION_COOKIE = 'sealos_tencent_ad_v1';
export const TENCENT_REPORTED_STORAGE_KEY = 'sealos_tencent_ad_reported_v1';
export const TENCENT_ATTRIBUTION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const TENCENT_ATTRIBUTION_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;
export const TENCENT_UPSTREAM_TIMEOUT_MS = 5000;

export const TENCENT_CN_HOSTS = ['sealos.cn', 'www.sealos.cn', 'sealos.run', 'www.sealos.run'] as const;
const TENCENT_CN_HOST_SET = new Set<string>(TENCENT_CN_HOSTS);
const OVERSEAS_HOST_PATTERNS = [/^(?:.+\.)?sealos\.io$/i, /^(?:.+\.)?sealos\.app$/i] as const;

export const TENCENT_CLICK_ID_TYPES = ['gdt_vid', 'qz_gdt', 'weixinadinfo', 'wx_aid'] as const;
export type TencentClickIdType = (typeof TENCENT_CLICK_ID_TYPES)[number];

export const TENCENT_ALLOWED_ACTION_TYPES = [
	'DOWNLOAD',
	'CUSTOM',
	'RESERVATION',
	'COMPLETE_ORDER',
	'REGISTER',
	'VIEW_CONTENT',
	'ACTIVATE_APP',
] as const;
export type TencentActionType = (typeof TENCENT_ALLOWED_ACTION_TYPES)[number];

const MAX_CLICK_ID_LENGTH = 256;
const MAX_UTM_LENGTH = 128;
const MAX_LANDING_URL_LENGTH = 2048;
const MAX_REPORTED_KEYS = 50;
const MAX_UNIX_SECONDS = 9_999_999_999;
const ATTRIBUTION_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const OUTER_ACTION_ID_PATTERN = /^[A-Za-z0-9:_-]{8,64}$/;
const UNREPLACED_MACRO_PATTERNS = [/^__[A-Z0-9_]+__$/, /^\{[A-Za-z0-9_]+\}$/, /^\$\{[A-Za-z0-9_]+\}$/] as const;

export type TencentStorageLike = Pick<Storage, 'getItem' | 'setItem'> & {
	removeItem?: (key: string) => void;
};

export type TencentAttribution = {
	version: 1;
	attributionId: string;
	clickId: string;
	clickIdType: TencentClickIdType;
	gdtVid?: string;
	qzGdt?: string;
	weixinadinfo?: string;
	wxAid?: string;
	utmSource?: string;
	utmMedium?: string;
	utmCampaign?: string;
	utmContent?: string;
	utmTerm?: string;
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
	randomId?: () => string;
};

export type TencentConversionClientPayload = {
	attributionId?: string;
	clickId: string;
	clickIdType: TencentClickIdType;
	gdtVid?: string;
	qzGdt?: string;
	weixinadinfo?: string;
	wxAid?: string;
	utmSource?: string;
	utmMedium?: string;
	utmCampaign?: string;
	utmContent?: string;
	utmTerm?: string;
	landingUrl: string;
	downloadUrl: string;
	installerPlatform?: string;
	visitorId?: string;
	actionTime: number;
};

export type TencentConversionTransport = (endpoint: string, payload: TencentConversionClientPayload) => boolean;

export type TencentReportRuntime = {
	href: string;
	downloadUrl: string;
	visitorId?: string;
	localStorage?: TencentStorageLike;
	sessionStorage?: TencentStorageLike;
	cookie?: string;
	writeCookie?: (value: string) => void;
	reportedMemory: Set<string>;
	send: TencentConversionTransport;
	now?: () => number;
	randomId?: () => string;
};

export type TencentAdsActionPayload = {
	outer_action_id: string;
	action_time: number;
	action_type: TencentActionType;
	url: string;
	trace: {
		click_id: string;
	};
	custom_action?: string;
};

export type TencentAdsRequestBody = {
	account_id: number;
	user_action_set_id: number;
	actions: [TencentAdsActionPayload];
};

export type TencentForwardParams = {
	endpoint?: string;
	accessToken: string;
	accountId: number;
	userActionSetId: number;
	clickId: string;
	actionType?: TencentActionType;
	customAction?: string;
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

export function isWeChatBuiltInBrowser(userAgent?: string): boolean {
	return typeof userAgent === 'string' && /MicroMessenger/i.test(userAgent);
}

export function isPcWeChatBrowser(userAgent?: string): boolean {
	return (
		typeof userAgent === 'string' &&
		/MicroMessenger/i.test(userAgent) &&
		/(WindowsWechat|MacWechat|Windows NT|Macintosh)/i.test(userAgent) &&
		!/Mobile|Android|iPhone|iPad/i.test(userAgent)
	);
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

export function normalizeTencentUtmParam(rawValue: unknown): string | undefined {
	return normalizeTencentParam(rawValue, MAX_UTM_LENGTH);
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

export function normalizeTencentCustomAction(rawValue: unknown): string {
	const clean = normalizeTencentParam(rawValue, 64);
	return clean && /^[A-Za-z0-9_.-]+$/.test(clean) ? clean : TENCENT_DEFAULT_CUSTOM_ACTION;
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

export function normalizeTencentAttributionId(rawValue: unknown): string | undefined {
	if (typeof rawValue !== 'string') return undefined;
	const trimmed = rawValue.trim();
	return ATTRIBUTION_ID_PATTERN.test(trimmed) ? trimmed : undefined;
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

export function parseWeixinAdInfo(value: string): { wxAid?: string; traceId?: string } {
	const parts = value.split('.');
	const rawAid = parts[0]?.trim();
	const rawTrace = parts[1]?.trim();
	const wxAid = rawAid && rawAid !== '0' ? normalizeTencentClickId(rawAid) : undefined;
	const traceId = rawTrace && rawTrace !== '0' ? normalizeTencentClickId(rawTrace) : undefined;
	return {
		...(wxAid ? { wxAid } : {}),
		...(traceId ? { traceId } : {}),
	};
}

function generateClientAttributionId(): string {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
	}
	return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.slice(0, 16);
}

/**
 * Extract Tencent Ads click attribution parameters from a landing URL.
 * Priority for trace.click_id: gdt_vid > qz_gdt > weixinadinfo > wx_aid.
 * Strictly gated to CN hosts (sealos.cn / sealos.run).
 */
export function extractTencentClickAttribution(
	href: string,
	options: { now?: number; randomId?: () => string } = {},
): TencentAttribution | undefined {
	const landingUrl = sanitizeTencentLandingUrl(href);
	if (!landingUrl) return undefined;

	let url: URL;
	try {
		url = new URL(landingUrl);
	} catch {
		return undefined;
	}

	const gdtVid = normalizeTencentClickId(url.searchParams.get('gdt_vid'));
	const qzGdt = normalizeTencentClickId(url.searchParams.get('qz_gdt'));
	const weixinadinfo = normalizeTencentClickId(url.searchParams.get('weixinadinfo'));
	const parsedWeixinAdInfo = weixinadinfo ? parseWeixinAdInfo(weixinadinfo) : undefined;
	const wxAid = normalizeTencentClickId(url.searchParams.get('wx_aid')) ?? parsedWeixinAdInfo?.wxAid;

	let clickId: string | undefined;
	let clickIdType: TencentClickIdType | undefined;

	if (gdtVid) {
		clickId = gdtVid;
		clickIdType = 'gdt_vid';
	} else if (qzGdt) {
		clickId = qzGdt;
		clickIdType = 'qz_gdt';
	} else if (weixinadinfo) {
		clickId = parsedWeixinAdInfo?.traceId ?? weixinadinfo;
		clickIdType = 'weixinadinfo';
	} else if (wxAid) {
		clickId = wxAid;
		clickIdType = 'wx_aid';
	}

	if (!clickId || !clickIdType) {
		return undefined;
	}

	const utmSource = normalizeTencentUtmParam(url.searchParams.get('utm_source'));
	const utmMedium = normalizeTencentUtmParam(url.searchParams.get('utm_medium'));
	const utmCampaign = normalizeTencentUtmParam(url.searchParams.get('utm_campaign'));
	const utmContent = normalizeTencentUtmParam(url.searchParams.get('utm_content'));
	const utmTerm = normalizeTencentUtmParam(url.searchParams.get('utm_term'));
	const rawAttributionId = options.randomId ? options.randomId() : generateClientAttributionId();
	const attributionId = normalizeTencentAttributionId(rawAttributionId) ?? generateClientAttributionId();
	const capturedAt = typeof options.now === 'number' && Number.isFinite(options.now) ? options.now : Date.now();

	return {
		version: 1,
		attributionId,
		clickId,
		clickIdType,
		...(gdtVid ? { gdtVid } : {}),
		...(qzGdt ? { qzGdt } : {}),
		...(weixinadinfo ? { weixinadinfo } : {}),
		...(wxAid ? { wxAid } : {}),
		...(utmSource ? { utmSource } : {}),
		...(utmMedium ? { utmMedium } : {}),
		...(utmCampaign ? { utmCampaign } : {}),
		...(utmContent ? { utmContent } : {}),
		...(utmTerm ? { utmTerm } : {}),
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

	const clickId = normalizeTencentClickId(record['clickId']);
	const clickIdType = normalizeTencentClickIdType(record['clickIdType']);
	const landingUrl = sanitizeTencentLandingUrl(record['landingUrl']);
	const capturedAt = typeof record['capturedAt'] === 'number' ? record['capturedAt'] : Number.NaN;
	if (!clickId || !clickIdType || !landingUrl || !Number.isFinite(capturedAt)) {
		return undefined;
	}
	if (nowMs - capturedAt > TENCENT_ATTRIBUTION_TTL_MS || capturedAt > nowMs + 60_000) {
		return undefined;
	}

	const attributionId = normalizeTencentAttributionId(record['attributionId']) ?? generateClientAttributionId();
	const gdtVid = normalizeTencentClickId(record['gdtVid']);
	const qzGdt = normalizeTencentClickId(record['qzGdt']);
	const weixinadinfo = normalizeTencentClickId(record['weixinadinfo']);
	const wxAid = normalizeTencentClickId(record['wxAid']);
	const utmSource = normalizeTencentUtmParam(record['utmSource']);
	const utmMedium = normalizeTencentUtmParam(record['utmMedium']);
	const utmCampaign = normalizeTencentUtmParam(record['utmCampaign']);
	const utmContent = normalizeTencentUtmParam(record['utmContent']);
	const utmTerm = normalizeTencentUtmParam(record['utmTerm']);

	return {
		version: 1,
		attributionId,
		clickId,
		clickIdType,
		...(gdtVid ? { gdtVid } : {}),
		...(qzGdt ? { qzGdt } : {}),
		...(weixinadinfo ? { weixinadinfo } : {}),
		...(wxAid ? { wxAid } : {}),
		...(utmSource ? { utmSource } : {}),
		...(utmMedium ? { utmMedium } : {}),
		...(utmCampaign ? { utmCampaign } : {}),
		...(utmContent ? { utmContent } : {}),
		...(utmTerm ? { utmTerm } : {}),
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

export function appendTencentClickParamToUrl(href: string, attribution: TencentAttribution): string | undefined {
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
 * Capture Tencent Ads click parameters from the current CN URL into resilient storage
 * (localStorage + sessionStorage + first-party cookie) and preserve click parameters
 * across internal SPA/page navigations (including PC WeChat built-in browser sessions).
 */
export function syncTencentAttribution(runtime: TencentSyncRuntime): TencentAttribution | undefined {
	if (!isTencentCnHref(runtime.href)) {
		return undefined;
	}
	const nowMs = runtime.now ? runtime.now() : Date.now();
	const existing = readPersistedTencentAttribution(runtime);
	const fromUrl = extractTencentClickAttribution(runtime.href, {
		now: nowMs,
		randomId: runtime.randomId,
	});

	if (fromUrl) {
		const merged: TencentAttribution =
			existing && existing.clickId === fromUrl.clickId && existing.clickIdType === fromUrl.clickIdType
				? {
						...existing,
						...fromUrl,
						attributionId: existing.attributionId,
						landingUrl: existing.landingUrl,
						capturedAt: existing.capturedAt,
					}
				: fromUrl;
		writePersistedTencentAttribution(runtime, merged);
		return merged;
	}

	if (!existing) {
		return undefined;
	}

	const nextRelativeUrl = appendTencentClickParamToUrl(runtime.href, existing);
	if (nextRelativeUrl && runtime.replaceUrl) {
		try {
			runtime.replaceUrl(nextRelativeUrl);
		} catch {
			// Ignore history API errors in restricted WebViews.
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

export function inferDesktopInstallerPlatform(downloadUrl: string): string | undefined {
	try {
		const pathname = new URL(downloadUrl).pathname.toLowerCase();
		if (pathname.endsWith('.exe')) return 'windows';
		if (pathname.endsWith('.dmg')) {
			if (/(?:arm64|aarch64)/i.test(pathname)) return 'mac_arm64';
			if (/(?:x64|x86_64|intel)/i.test(pathname)) return 'mac_x64';
			return 'mac';
		}
		return undefined;
	} catch {
		return undefined;
	}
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
		randomId: runtime.randomId,
	});
	if (!attribution) {
		return false;
	}

	const dedupKey = buildClientDedupKey(attribution);
	const storages = [runtime.localStorage, runtime.sessionStorage];
	if (hasReportedTencentConversion(dedupKey, storages, runtime.reportedMemory)) {
		return false;
	}

	const installerPlatform = inferDesktopInstallerPlatform(downloadUrl);
	const payload: TencentConversionClientPayload = {
		attributionId: attribution.attributionId,
		clickId: attribution.clickId,
		clickIdType: attribution.clickIdType,
		...(attribution.gdtVid ? { gdtVid: attribution.gdtVid } : {}),
		...(attribution.qzGdt ? { qzGdt: attribution.qzGdt } : {}),
		...(attribution.weixinadinfo ? { weixinadinfo: attribution.weixinadinfo } : {}),
		...(attribution.wxAid ? { wxAid: attribution.wxAid } : {}),
		...(attribution.utmSource ? { utmSource: attribution.utmSource } : {}),
		...(attribution.utmMedium ? { utmMedium: attribution.utmMedium } : {}),
		...(attribution.utmCampaign ? { utmCampaign: attribution.utmCampaign } : {}),
		...(attribution.utmContent ? { utmContent: attribution.utmContent } : {}),
		...(attribution.utmTerm ? { utmTerm: attribution.utmTerm } : {}),
		landingUrl: attribution.landingUrl,
		downloadUrl,
		...(installerPlatform ? { installerPlatform } : {}),
		...(runtime.visitorId ? { visitorId: runtime.visitorId } : {}),
		actionTime: normalizeTencentActionTime(nowMs, nowMs),
	};

	try {
		const dispatched = runtime.send(TENCENT_CONVERSION_ROUTE, payload);
		if (!dispatched) return false;
	} catch {
		return false;
	}

	markTencentConversionReported(dedupKey, storages, runtime.reportedMemory);
	return true;
}

export function buildTencentApiUrl(params: {
	endpoint?: string;
	accessToken: string;
	timestamp: number;
	nonce: string;
}): string {
	const base = params.endpoint?.trim() || TENCENT_ADS_API_ENDPOINT;
	const url = new URL(base);
	if (url.protocol !== 'https:') {
		throw new Error('Tencent Ads endpoint must use HTTPS');
	}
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
	customAction?: string;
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
		url: landingUrl,
		trace: {
			click_id: clickId,
		},
		...(actionType === 'CUSTOM' ? { custom_action: normalizeTencentCustomAction(params.customAction) } : {}),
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
		endpoint: params.endpoint,
		accessToken: params.accessToken,
		timestamp,
		nonce: params.nonce,
	});
	const body = buildTencentUserActionsPayload({
		accountId: params.accountId,
		userActionSetId: params.userActionSetId,
		clickId: params.clickId,
		actionType: params.actionType,
		customAction: params.customAction,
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

function readBrowserVisitorId(): string | undefined {
	try {
		const raw = window.localStorage.getItem('sealos_acquisition_visitor_v1')?.trim();
		return raw && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw) ? raw : undefined;
	} catch {
		return undefined;
	}
}

function sendBrowserTencentConversion(endpoint: string, payload: TencentConversionClientPayload): boolean {
	const body = JSON.stringify(payload);
	if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
		try {
			const blob = new Blob([body], { type: 'application/json' });
			if (navigator.sendBeacon(endpoint, blob)) {
				return true;
			}
		} catch {
			// Fall back to keepalive fetch below.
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
		visitorId: readBrowserVisitorId(),
		localStorage: getSafeStorage('localStorage'),
		sessionStorage: getSafeStorage('sessionStorage'),
		cookie: typeof document !== 'undefined' ? document.cookie : undefined,
		writeCookie: writeBrowserCookie,
		reportedMemory: sessionReportedKeys,
		send: sendBrowserTencentConversion,
	});
}
