import { isCircuitBrokenTemplateSlug } from './console-links';
import { isDesktopInstallerUrl } from './desktop-download-feed';

export type ConsentValue = 'granted' | 'denied' | 'unspecified';
export type AcquisitionConsent = Record<
	'analytics_storage' | 'ad_storage' | 'ad_user_data' | 'ad_personalization',
	ConsentValue
>;
export type AcquisitionSource = {
	source: string;
	medium?: string;
	campaign?: string;
	term?: string;
	content?: string;
	msclkid?: string;
};
export type AcquisitionContext = {
	version: 1;
	visitor_id?: string;
	source?: AcquisitionSource;
	landing_path?: string;
	realm: 'china';
	consent: AcquisitionConsent;
};
export type AcquisitionRuntime = {
	storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
	href: string;
	referrer: string;
	cookie: string;
	writeCookie: (value: string) => void;
	consentUpdates: unknown[];
	analyticsEnabled?: boolean;
	randomId: () => string;
};
const VISITOR_KEY = 'sealos_acquisition_visitor_v1';
const SOURCE_KEY = 'sealos_acquisition_source_v1';
const CONSENT_KEY = 'sealos_acquisition_consent_v1';
const CONSENT_FIELDS = ['analytics_storage', 'ad_storage', 'ad_user_data', 'ad_personalization'] as const;
export const ACQUISITION_COOKIE = 'sealos_acquisition_v1';
export const INVITE_COOKIE = 'sealos_invite';
const INVITE_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/;
const INVITE_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;
const COOKIE_DOMAIN = 'sealos.run';
const CN_COOKIE_DOMAIN = 'sealos.cn';
const OFFICIAL_DOMAINS = ['sealos.run', 'www.sealos.run', 'sealos.cn', 'www.sealos.cn'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readJson(runtime: AcquisitionRuntime, key: string): unknown {
	try {
		return JSON.parse(runtime.storage.getItem(key) || 'null');
	} catch {
		return undefined;
	}
}
function object(value: unknown): Record<string, unknown> | undefined {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}
type ConsentReadState = {
	cursor: number;
	lastEntry: unknown;
	stored: string | null | undefined;
	consent: AcquisitionConsent;
	analyticsUpdated: boolean;
};
const consentReads = new WeakMap<unknown[], ConsentReadState>();
function storedConsent(runtime: AcquisitionRuntime): string | null | undefined {
	try {
		return runtime.storage.getItem(CONSENT_KEY);
	} catch {
		return undefined;
	}
}
function initialConsent(stored: string | null | undefined): AcquisitionConsent {
	const consent: AcquisitionConsent = {
		analytics_storage: 'unspecified',
		ad_storage: 'unspecified',
		ad_user_data: 'unspecified',
		ad_personalization: 'unspecified',
	};
	try {
		const saved = object(JSON.parse(stored || 'null'));
		if (saved?.['analytics_storage'] === 'granted' || saved?.['analytics_storage'] === 'denied')
			consent.analytics_storage = saved['analytics_storage'];
	} catch {
		/* An invalid stored decision grants nothing. */
	}
	return consent;
}
function readConsentState(runtime: AcquisitionRuntime, analyticsEnabled: boolean): AcquisitionConsent {
	const queue = runtime.consentUpdates;
	const stored = storedConsent(runtime);
	let state = consentReads.get(queue);
	let updatesFrom = state?.cursor ?? 0;
	const historyMoved = state && state.cursor > 0 && state.lastEntry !== queue[state.cursor - 1];
	let historyOnly = false;
	if (!state || state.stored !== stored) {
		historyOnly = Boolean(state) || stored != null;
		if (updatesFrom > queue.length) updatesFrom = 0;
		// Persisted choices reset page state; old grants cannot undo a newer withdrawal.
		const consent = initialConsent(stored);
		state = {
			cursor: historyOnly ? queue.length : 0,
			lastEntry: queue.at(-1),
			stored,
			consent,
			analyticsUpdated: consent.analytics_storage !== 'unspecified',
		};
		consentReads.set(queue, state);
	}
	if (historyMoved || state.cursor > queue.length) {
		// A rotated queue has unknown ordering: historical entries may only tighten permission.
		historyOnly = true;
		updatesFrom = 0;
		state.cursor = queue.length;
		state.lastEntry = queue.at(-1);
	}
	let updated = false;
	for (const value of queue.slice(updatesFrom)) {
		const item: Record<string, unknown> | undefined =
			object(value) || (Array.isArray(value) ? { 0: value[0], 1: value[1], 2: value[2] } : undefined);
		const payload =
			item?.['0'] === 'consent' && item?.['1'] === 'update'
				? object(item?.['2'])
				: item?.['event'] === 'sealos_consent_update'
					? item
					: undefined;
		if (!payload) continue;
		for (const key of CONSENT_FIELDS) {
			const value = payload[key];
			if (value === 'granted' || value === 'denied' || value === 'unspecified') {
				if (historyOnly && value !== 'denied') continue;
				state.consent[key] = value;
				if (key === 'analytics_storage') state.analyticsUpdated = true;
				updated = true;
			}
		}
	}
	state.cursor = queue.length;
	state.lastEntry = queue.at(-1);
	if (updated && state.consent.analytics_storage !== 'unspecified') {
		try {
			runtime.storage.setItem(
				CONSENT_KEY,
				JSON.stringify({ analytics_storage: state.consent.analytics_storage }),
			);
		} catch {
			/* A blocked store must not prevent an explicit in-page choice. */
		}
		state.stored = storedConsent(runtime);
	}
	// Domestic analytics follows the configured Rybbit policy, not a fabricated user choice.
	// Explicit updates (including unspecified) and saved refusals always take precedence.
	return {
		...state.consent,
		analytics_storage:
			!state.analyticsUpdated && analyticsEnabled && officialDomain(runtime.href)
				? 'granted'
				: state.consent.analytics_storage,
	};
}
export function readAcquisitionConsent(runtime: AcquisitionRuntime): AcquisitionConsent {
	return readConsentState(runtime, Boolean(runtime.analyticsEnabled));
}
export function readClarityConsent(runtime: AcquisitionRuntime, clarityEnabled = true): AcquisitionConsent {
	return readConsentState(runtime, Boolean(runtime.analyticsEnabled || clarityEnabled));
}
const syncedClarityConsents = new WeakMap<object, 'granted' | 'denied'>();
export function readSyncedClarityConsent(targetWindow: object): 'granted' | 'denied' | undefined {
	return syncedClarityConsents.get(targetWindow);
}
export function writeSyncedClarityConsent(targetWindow: object, value: 'granted' | 'denied'): void {
	syncedClarityConsents.set(targetWindow, value);
}
export function setAcquisitionAnalyticsConsent(runtime: AcquisitionRuntime, allowed: boolean): AcquisitionConsent {
	const consent = {
		...readAcquisitionConsent(runtime),
		analytics_storage: allowed ? 'granted' : 'denied',
	} satisfies AcquisitionConsent;
	try {
		runtime.storage.setItem(CONSENT_KEY, JSON.stringify({ analytics_storage: consent.analytics_storage }));
	} catch {
		/* A blocked store must not block the user's action. */
	}
	runtime.consentUpdates.push({
		event: 'sealos_consent_update',
		...Object.fromEntries(Object.entries(consent).filter(([, value]) => value !== 'unspecified')),
	});
	// Consume the local choice now so a later withdrawal cannot replay this grant.
	consentReads.set(runtime.consentUpdates, {
		cursor: runtime.consentUpdates.length,
		lastEntry: runtime.consentUpdates.at(-1),
		stored: storedConsent(runtime),
		consent: { ...consent },
		analyticsUpdated: true,
	});
	if (!allowed) clearIdentity(runtime);
	return consent;
}
type DataLayerSubscriptionHost = {
	listeners: Set<() => void>;
	previousPush: (...items: unknown[]) => number;
	push: (...items: unknown[]) => number;
	scheduled: boolean;
};
const dataLayerSubscriptionHosts = new WeakMap<unknown[], DataLayerSubscriptionHost>();
export function subscribeAcquisitionConsent(listener: () => void): () => void {
	const runtimeWindow = window as Window & { dataLayer?: unknown[] };
	runtimeWindow.dataLayer ||= [];
	const queue = runtimeWindow.dataLayer;
	let active = true;
	const entry = () => {
		if (active) listener();
	};
	let host = dataLayerSubscriptionHosts.get(queue);
	if (!host) {
		const previousPush = queue.push;
		const created: DataLayerSubscriptionHost = {
			listeners: new Set(),
			previousPush,
			scheduled: false,
			push: function (this: unknown[], ...items: unknown[]) {
				const length = created.previousPush.apply(this, items);
				const hasUpdate = items.some((value) => {
					const item: Record<string, unknown> | undefined =
						object(value) || (Array.isArray(value) ? { 0: value[0], 1: value[1] } : undefined);
					return (
						item?.['event'] === 'sealos_consent_update' ||
						(item?.['0'] === 'consent' && item?.['1'] === 'update')
					);
				});
				if (this === queue && hasUpdate && !created.scheduled && created.listeners.size > 0) {
					created.scheduled = true;
					queueMicrotask(() => {
						created.scheduled = false;
						for (const fn of [...created.listeners]) {
							if (created.listeners.has(fn)) fn();
						}
					});
				}
				return length;
			},
		};
		queue.push = created.push;
		dataLayerSubscriptionHosts.set(queue, created);
		host = created;
	}
	host.listeners.add(entry);
	const storage = (event: StorageEvent) => {
		// Ignore source/visitor writes so cross-tab updates cannot cause a read/write loop.
		if (event.key === CONSENT_KEY || event.key === null) entry();
	};
	runtimeWindow.addEventListener('sealos_consent_update', entry);
	runtimeWindow.addEventListener('storage', storage);
	return () => {
		active = false;
		host.listeners.delete(entry);
		if (host.listeners.size === 0) {
			dataLayerSubscriptionHosts.delete(queue);
			if (queue.push === host.push) queue.push = host.previousPush;
		}
		runtimeWindow.removeEventListener('sealos_consent_update', entry);
		runtimeWindow.removeEventListener('storage', storage);
	};
}
function clearIdentity(runtime: AcquisitionRuntime, eraseCookie = true): void {
	if (eraseCookie) writeSharedCookie(runtime);
	try {
		runtime.storage.removeItem(VISITOR_KEY);
		runtime.storage.removeItem(SOURCE_KEY);
	} catch {
		/* Storage may be disabled. */
	}
}
function bounded(value: string | null, max = 100): string | undefined {
	return value &&
		value.length <= max &&
		!Array.from(value).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) &&
		!/\p{Cc}/u.test(value)
		? value
		: undefined;
}
export const OFFICIAL_CONSOLE_HOSTS = [
	'cloud.sealos.run',
	'hzh.sealos.run',
	'bja.sealos.run',
	'gzg.sealos.run',
	'sgp.sealos.run',
] as const;

const ISO_DATE_TOKEN =
	/^(?:19|20)\d{2}(?:(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])|([-/.])(?:0[1-9]|1[0-2])\1(?:0[1-9]|[12]\d|3[01]))$/;

const VERSION_TAG_TOKEN = /(^|[^\p{L}\d])[\p{L}]+\d{1,2}(?=$|[^\p{L}\d])/gu;

function hasPhoneOrLongDigits(value: string): boolean {
	// Separate short letter-prefixed tags (e.g. `v1`, `ad2`) so `v1-20261207` does not merge into a 9-digit run.
	const normalized = value.replace(VERSION_TAG_TOKEN, '$1 ');
	const pattern = /\+?\d(?:[\s._/,+-]*\d)*/g;
	for (let match = pattern.exec(normalized); match !== null; match = pattern.exec(normalized)) {
		const token = match[0];
		const digitCount = token.replace(/\D/g, '').length;
		if (digitCount < 7) continue;
		// Allow explicit YYYYMMDD / YYYY-MM-DD creative date tags (no leading +),
		// while rejecting phone numbers (mobile, landline, international) and 7+ digit numeric IDs.
		if (digitCount === 8 && !token.startsWith('+') && ISO_DATE_TOKEN.test(token)) continue;
		return true;
	}
	return false;
}

function label(value: string | null): string | undefined {
	const safe = bounded(value);
	return safe && /^[\p{L}\p{N} _.-]+$/u.test(safe) && !hasPhoneOrLongDigits(safe) ? safe : undefined;
}
function adParam(value: string | null): string | undefined {
	const safe = bounded(value, 128);
	return safe &&
		/^[\p{L}\p{N} _.:/+,-]+$/u.test(safe) &&
		!safe.includes('://') &&
		!safe.includes('//') &&
		!hasPhoneOrLongDigits(safe)
		? safe
		: undefined;
}
function sanitizeClickId(value: string | null): string | undefined {
	return value && /^[A-Za-z0-9_-]{8,128}$/.test(value) ? value : undefined;
}
function withOptionalAdFields(
	base: AcquisitionSource,
	term: string | undefined,
	content: string | undefined,
	msclkid: string | undefined,
): AcquisitionSource {
	if (term) base.term = term;
	if (content) base.content = content;
	if (msclkid) base.msclkid = msclkid;
	return base;
}
function referrerHostname(value: string): string | undefined {
	try {
		const url = new URL(value);
		return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
			? bounded(url.hostname)
			: undefined;
	} catch {
		return undefined;
	}
}
function hasControlChars(value: string): boolean {
	return Array.from(value).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127);
}
export function isOfficialConsoleUrl(value: string): boolean {
	if (hasControlChars(value)) return false;
	try {
		const url = new URL(value);
		return (
			url.protocol === 'https:' &&
			!url.username &&
			!url.password &&
			!url.port &&
			(OFFICIAL_CONSOLE_HOSTS as readonly string[]).includes(url.hostname)
		);
	} catch {
		return false;
	}
}
export function isAllowedHandoffTarget(value: string): boolean {
	if (hasControlChars(value)) return false;
	return isDesktopInstallerUrl(value) || isOfficialConsoleUrl(value);
}
export const SAFE_TEMPLATE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/;

export function sanitizeTemplateSlug(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();
	if (!SAFE_TEMPLATE_NAME_PATTERN.test(trimmed)) return undefined;
	if (isCircuitBrokenTemplateSlug(trimmed)) return undefined;
	if (hasPhoneOrLongDigits(trimmed)) return undefined;
	return trimmed;
}

export function decorateConsoleUrl(targetUrl: string, source?: AcquisitionSource, landingPath?: string): string {
	if (!isOfficialConsoleUrl(targetUrl)) return targetUrl;
	const safeLandingPath = sanitizeLandingPath(landingPath);
	if (!source && !safeLandingPath) return targetUrl;
	const url = new URL(targetUrl);
	let changed = false;
	const setIfMissing = (key: string, value?: string) => {
		if (value && !url.searchParams.has(key)) {
			url.searchParams.set(key, value);
			changed = true;
		}
	};
	if (source) {
		if (source.source && source.source !== 'direct') setIfMissing('utm_source', label(source.source));
		setIfMissing('utm_medium', label(source.medium ?? null));
		setIfMissing('utm_campaign', label(source.campaign ?? null));
		setIfMissing('utm_term', adParam(source.term ?? null));
		setIfMissing('utm_content', adParam(source.content ?? null));
		setIfMissing('msclkid', sanitizeClickId(source.msclkid ?? null));
	}
	setIfMissing('landing_page', safeLandingPath);
	return changed ? url.toString() : targetUrl;
}
const AI_REFERRAL_HOSTS = new Set([
	'chatgpt.com',
	'chat.openai.com',
	'claude.ai',
	'perplexity.ai',
	'www.perplexity.ai',
	'chat.deepseek.com',
	'deepseek.com',
	'kimi.moonshot.cn',
	'kimi.ai',
	'kimi.com',
	'www.kimi.com',
	'doubao.com',
	'www.doubao.com',
	'yuanbao.tencent.com',
	'metaso.cn',
	'www.metaso.cn',
	'gemini.google.com',
	'copilot.microsoft.com',
	'grok.com',
	'chat.qwen.ai',
	'tongyi.aliyun.com',
]);

const ORGANIC_SEARCH_HOST_PATTERNS = [
	/^(?:www\.|m\.)?google\.[a-z]{2,3}(?:\.[a-z]{2})?$/i,
	/^(?:www\.|m\.|wap\.)?baidu\.com$/i,
	/^(?:www\.|cn\.|m\.)?bing\.com$/i,
	/^(?:www\.|m\.)?sogou\.com$/i,
	/^(?:www\.|m\.)?so\.com$/i,
	/^(?:www\.|m\.)?sm\.cn$/i,
	/^(?:www\.|m\.)?quark\.cn$/i,
	/^(?:www\.|m\.)?duckduckgo\.com$/i,
	/^(?:search\.)?yahoo\.com$/i,
	/^(?:www\.|m\.)?yandex\.(?:com|ru)$/i,
	/^search\.brave\.com$/i,
	/^(?:www\.)?ecosia\.org$/i,
] as const;

const PAID_CLICK_ID_PARAMS = [
	'msclkid',
	'e_keywordid',
	'bd_vid',
	'gclid',
	'wbraid',
	'gbraid',
	'qz_gdt',
	'gdt_vid',
	'weixinadinfo',
	'wx_aid',
] as const;

function deriveReferrerMedium(referrerHost: string): 'organic' | 'ai_referral' | undefined {
	const normalized = referrerHost.toLowerCase();
	if (AI_REFERRAL_HOSTS.has(normalized)) return 'ai_referral';
	if (ORGANIC_SEARCH_HOST_PATTERNS.some((pattern) => pattern.test(normalized))) return 'organic';
	return undefined;
}

export function sanitizeLandingPath(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const safe = bounded(value, 160);
	if (!safe || !safe.startsWith('/')) return undefined;
	const candidates = [safe];
	let current = safe;
	for (let depth = 0; depth < 3; depth += 1) {
		try {
			const decoded = decodeURIComponent(current);
			if (decoded === current) break;
			candidates.push(decoded);
			current = decoded;
		} catch {
			return undefined;
		}
	}
	for (const candidate of candidates) {
		if (
			hasControlChars(candidate) ||
			/\p{Cc}/u.test(candidate) ||
			candidate.includes('//') ||
			candidate.includes('\\') ||
			candidate.includes('?') ||
			candidate.includes('#') ||
			candidate.includes('@') ||
			hasPhoneOrLongDigits(candidate)
		) {
			return undefined;
		}
	}
	return safe;
}

function sanitizeConsoleAttribution(targetUrl: string): string {
	const url = new URL(targetUrl);
	for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
		const value = url.searchParams.get(key);
		if (value === null) continue;
		const safe = label(value);
		if (safe) url.searchParams.set(key, safe);
		else url.searchParams.delete(key);
	}
	for (const key of ['utm_content', 'utm_term']) {
		const value = url.searchParams.get(key);
		if (value === null) continue;
		const safe = adParam(value);
		if (safe) url.searchParams.set(key, safe);
		else url.searchParams.delete(key);
	}
	const landingPage = url.searchParams.get('landing_page');
	if (landingPage !== null) {
		const safe = sanitizeLandingPath(landingPage);
		if (safe) url.searchParams.set('landing_page', safe);
		else url.searchParams.delete('landing_page');
	}
	const clickId = url.searchParams.get('msclkid');
	if (clickId !== null) {
		const safe = sanitizeClickId(clickId);
		if (safe) url.searchParams.set('msclkid', safe);
		else url.searchParams.delete('msclkid');
	}
	return url.toString();
}

function extractLandingPath(href: string): string | undefined {
	try {
		return sanitizeLandingPath(new URL(href).pathname);
	} catch {
		return undefined;
	}
}

export function resolveAcquisitionSource(runtime: Pick<AcquisitionRuntime, 'href' | 'referrer'>): AcquisitionSource {
	const url = new URL(runtime.href);
	const referrer = referrerHostname(runtime.referrer);
	const utmSource = label(url.searchParams.get('utm_source'));
	const externalReferrer = referrer && referrer !== url.hostname ? referrer : undefined;
	const utmMedium = label(url.searchParams.get('utm_medium'));
	const hasPaidClickId = PAID_CLICK_ID_PARAMS.some((key) => Boolean(url.searchParams.get(key)?.trim()));
	const derivedMedium =
		!utmSource && !hasPaidClickId && externalReferrer ? deriveReferrerMedium(externalReferrer) : undefined;
	const medium = utmMedium ?? derivedMedium;
	const campaign = label(url.searchParams.get('utm_campaign'));
	return withOptionalAdFields(
		{
			source: utmSource || externalReferrer || 'direct',
			...(medium ? { medium } : {}),
			...(campaign ? { campaign } : {}),
		},
		adParam(url.searchParams.get('utm_term')),
		adParam(url.searchParams.get('utm_content')),
		sanitizeClickId(url.searchParams.get('msclkid')),
	);
}

function captureSource(runtime: AcquisitionRuntime): AcquisitionSource {
	return resolveAcquisitionSource(runtime);
}
function coreCookieSource(
	source?: AcquisitionSource,
): Pick<AcquisitionSource, 'source' | 'medium' | 'campaign'> | undefined {
	if (!source) return undefined;
	const core: Pick<AcquisitionSource, 'source' | 'medium' | 'campaign'> = { source: source.source };
	if (source.medium) core.medium = source.medium;
	if (source.campaign) core.campaign = source.campaign;
	return core;
}
function storedCookieSource(value: unknown): Pick<AcquisitionSource, 'source' | 'medium' | 'campaign'> | undefined {
	const record = object(value);
	const source = typeof record?.['source'] === 'string' ? label(record['source']) : undefined;
	if (!source) return undefined;
	const core: Pick<AcquisitionSource, 'source' | 'medium' | 'campaign'> = { source };
	const medium = typeof record?.['medium'] === 'string' ? label(record['medium']) : undefined;
	const campaign = typeof record?.['campaign'] === 'string' ? label(record['campaign']) : undefined;
	if (medium) core.medium = medium;
	if (campaign) core.campaign = campaign;
	return core;
}
function storedSource(value: unknown): AcquisitionSource | undefined {
	const core = storedCookieSource(value);
	if (!core) return undefined;
	const record = object(value);
	return withOptionalAdFields(
		core,
		typeof record?.['term'] === 'string' ? adParam(record['term']) : undefined,
		typeof record?.['content'] === 'string' ? adParam(record['content']) : undefined,
		typeof record?.['msclkid'] === 'string' ? sanitizeClickId(record['msclkid']) : undefined,
	);
}
function base64url(value: string): string {
	return btoa(Array.from(new TextEncoder().encode(value), (byte) => String.fromCharCode(byte)).join(''))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}
function decode(value: string): unknown {
	return JSON.parse(
		new TextDecoder('utf-8', { fatal: true }).decode(
			Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0)),
		),
	);
}
function sharedContext(runtime: AcquisitionRuntime): Record<string, unknown> | undefined {
	try {
		const raw = runtime.cookie
			.split(';')
			.map((value) => value.trim())
			.find((value) => value.startsWith(`${ACQUISITION_COOKIE}=`))
			?.slice(ACQUISITION_COOKIE.length + 1);
		if (!raw || raw.length > 2400 || !/^[A-Za-z0-9_-]+$/.test(raw)) return undefined;
		const saved = object(decode(raw));
		if (
			saved?.['version'] !== 1 ||
			saved['realm'] !== 'china' ||
			typeof saved['visitor_id'] !== 'string' ||
			!UUID.test(saved['visitor_id']) ||
			object(saved['consent'])?.['analytics_storage'] !== 'granted'
		)
			return undefined;
		return saved;
	} catch {
		return undefined;
	}
}
function officialDomain(href: string, domains: readonly string[] = OFFICIAL_DOMAINS): boolean {
	try {
		const url = new URL(href);
		return url.protocol === 'https:' && domains.includes(url.hostname) && !url.port;
	} catch {
		return false;
	}
}
export function encodeAcquisitionCookie(context: AcquisitionContext): string {
	if (!context.visitor_id) return '';
	const cookieSource = coreCookieSource(context.source);
	const payload: AcquisitionContext = {
		version: context.version,
		realm: context.realm,
		visitor_id: context.visitor_id,
		consent: context.consent,
		...(cookieSource ? { source: cookieSource } : {}),
	};
	if (new TextEncoder().encode(JSON.stringify(payload)).length > 1800) {
		delete payload.source;
	}
	return base64url(JSON.stringify(payload));
}
export function acquisitionCookieHeader(value: string): string {
	return `${ACQUISITION_COOKIE}=${value}; Domain=${COOKIE_DOMAIN}; Path=/; Secure; SameSite=Lax; Max-Age=${value ? 2592000 : 0}`;
}
export function sanitizeInviteCode(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();
	return INVITE_CODE_PATTERN.test(trimmed) ? trimmed : undefined;
}
export function readInviteCookie(cookieHeader: string | null | undefined): string | undefined {
	if (!cookieHeader) return undefined;
	for (const part of cookieHeader.split(';')) {
		const trimmed = part.trim();
		if (!trimmed.startsWith(`${INVITE_COOKIE}=`)) continue;
		const raw = trimmed.slice(INVITE_COOKIE.length + 1);
		try {
			const valid = sanitizeInviteCode(decodeURIComponent(raw));
			if (valid) return valid;
		} catch {
			const valid = sanitizeInviteCode(raw);
			if (valid) return valid;
		}
	}
	return undefined;
}
export function inviteCookieHeader(
	code: string,
	options: { domain?: string; httpOnly?: boolean; secure?: boolean } = {},
): string {
	const parts = [`${INVITE_COOKIE}=${encodeURIComponent(code)}`];
	if (options.domain) parts.push(`Domain=${options.domain}`);
	parts.push('Path=/');
	if (options.httpOnly) parts.push('HttpOnly');
	if (options.secure) parts.push('Secure');
	parts.push('SameSite=Lax', `Max-Age=${INVITE_COOKIE_MAX_AGE}`);
	return parts.join('; ');
}
export function persistBrowserInviteCookie(
	runtime: Pick<AcquisitionRuntime, 'href' | 'cookie' | 'writeCookie'>,
	rawCode: string,
): string | undefined {
	const code = sanitizeInviteCode(rawCode);
	if (!code) return undefined;
	const existing = readInviteCookie(runtime.cookie);
	if (existing) return existing;
	let domain: string | undefined;
	let secure = false;
	try {
		const url = new URL(runtime.href);
		secure = url.protocol === 'https:';
		if (secure && !url.port) {
			if (url.hostname === COOKIE_DOMAIN || url.hostname === `www.${COOKIE_DOMAIN}`) {
				domain = COOKIE_DOMAIN;
			} else if (url.hostname === CN_COOKIE_DOMAIN || url.hostname === `www.${CN_COOKIE_DOMAIN}`) {
				domain = CN_COOKIE_DOMAIN;
			}
		}
	} catch {
		return undefined;
	}
	try {
		runtime.writeCookie(inviteCookieHeader(code, { domain, secure }));
	} catch {
		/* Cookie blocking cannot interrupt navigation. */
	}
	return code;
}
function writeSharedCookie(runtime: AcquisitionRuntime, context?: AcquisitionContext): void {
	// A sealos.cn page cannot set a Domain=sealos.run cookie; the console contract stays on the legacy domain.
	if (!officialDomain(runtime.href, [COOKIE_DOMAIN, `www.${COOKIE_DOMAIN}`])) return;
	try {
		runtime.writeCookie(acquisitionCookieHeader(context ? encodeAcquisitionCookie(context) : ''));
	} catch {
		/* Cookie blocking cannot interrupt navigation. */
	}
}
export const ACQUISITION_HANDOFF_URL = 'https://sealos.run/api/acquisition/handoff';
/**
 * Route a sealos.cn download or official console navigation through sealos.run
 * so the response can write the shared acquisition Cookie before redirecting.
 * Returns undefined when the click should keep the ordinary direct link.
 */
export function buildAcquisitionHandoffUrl(
	context: AcquisitionContext,
	targetUrl: string,
	inviteCode?: string,
): string | undefined {
	if (!isAllowedHandoffTarget(targetUrl)) return undefined;
	const safeInvite = sanitizeInviteCode(inviteCode);
	const destination =
		isOfficialConsoleUrl(targetUrl) && context.consent.analytics_storage === 'granted'
			? decorateConsoleUrl(sanitizeConsoleAttribution(targetUrl), context.source, context.landing_path)
			: targetUrl;
	const params = new URLSearchParams();
	let hasPayload = false;
	if (context.visitor_id) {
		params.set('vid', context.visitor_id);
		hasPayload = true;
		if (context.source) {
			const source = label(context.source.source);
			if (source) params.set('source', source);
			const medium = label(context.source.medium ?? null);
			if (medium) params.set('medium', medium);
			const campaign = label(context.source.campaign ?? null);
			if (campaign) params.set('campaign', campaign);
		}
	} else if (context.consent.analytics_storage === 'denied') {
		params.set('clear', '1');
		hasPayload = true;
	}
	if (safeInvite) {
		params.set('invite', safeInvite);
		hasPayload = true;
	}
	if (!hasPayload) {
		return undefined;
	}
	params.set('to', destination);
	return `${ACQUISITION_HANDOFF_URL}?${params.toString()}`;
}
/**
 * Validate a handoff request and decide the redirect. The shared Cookie is
 * only written when the request reaches this service on the sealos.run host;
 * on any other host the redirect still applies without a Cookie.
 */
export function resolveAcquisitionHandoff(
	requestUrl: string,
	host: string | null,
	requestCookie?: string | null,
): { status: 302; location: string; setCookie?: string; inviteSetCookie?: string } | { status: 400 } {
	let url: URL;
	try {
		url = new URL(requestUrl);
	} catch {
		return { status: 400 };
	}
	const to = url.searchParams.get('to') ?? '';
	if (!isAllowedHandoffTarget(to)) return { status: 400 };
	const location = isOfficialConsoleUrl(to) ? sanitizeConsoleAttribution(to) : new URL(to).toString();
	const invite = sanitizeInviteCode(url.searchParams.get('invite'));
	const hasExistingInvite = Boolean(readInviteCookie(requestCookie));
	let inviteSetCookie: string | undefined;
	if (invite && !hasExistingInvite) {
		if (host === COOKIE_DOMAIN) {
			inviteSetCookie = inviteCookieHeader(invite, {
				domain: COOKIE_DOMAIN,
				httpOnly: true,
				secure: true,
			});
		} else if (host === CN_COOKIE_DOMAIN) {
			inviteSetCookie = inviteCookieHeader(invite, {
				domain: CN_COOKIE_DOMAIN,
				secure: true,
			});
		}
	}
	if (host !== 'sealos.run') {
		return inviteSetCookie ? { status: 302, location, inviteSetCookie } : { status: 302, location };
	}
	if (url.searchParams.get('clear') === '1') {
		return {
			status: 302,
			location,
			setCookie: acquisitionCookieHeader(''),
			...(inviteSetCookie ? { inviteSetCookie } : {}),
		};
	}
	const visitor = url.searchParams.get('vid');
	if (visitor && UUID.test(visitor)) {
		const context: AcquisitionContext = {
			version: 1,
			realm: 'china',
			visitor_id: visitor,
			consent: {
				analytics_storage: 'granted',
				ad_storage: 'unspecified',
				ad_user_data: 'unspecified',
				ad_personalization: 'unspecified',
			},
		};
		const source = label(url.searchParams.get('source'));
		if (source) {
			const medium = label(url.searchParams.get('medium'));
			const campaign = label(url.searchParams.get('campaign'));
			context.source = {
				source,
				...(medium ? { medium } : {}),
				...(campaign ? { campaign } : {}),
			};
		}
		return {
			status: 302,
			location,
			setCookie: acquisitionCookieHeader(encodeAcquisitionCookie(context)),
			...(inviteSetCookie ? { inviteSetCookie } : {}),
		};
	}
	return inviteSetCookie ? { status: 302, location, inviteSetCookie } : { status: 302, location };
}
function sameCoreSource(
	a: Pick<AcquisitionSource, 'source' | 'medium' | 'campaign'> | undefined,
	b: Pick<AcquisitionSource, 'source' | 'medium' | 'campaign'>,
): boolean {
	return Boolean(a && a.source === b.source && a.medium === b.medium && a.campaign === b.campaign);
}
export function readAcquisitionContext(runtime: AcquisitionRuntime): AcquisitionContext {
	const consent = readAcquisitionConsent(runtime);
	const context: AcquisitionContext = { version: 1, realm: 'china', consent };
	if (consent.analytics_storage !== 'granted') {
		// Unknown consent on www must not erase a root-domain journey before a choice.
		clearIdentity(runtime, consent.analytics_storage === 'denied');
		return context;
	}
	try {
		const shared = sharedContext(runtime);
		const localVisitor = runtime.storage.getItem(VISITOR_KEY);
		const visitor =
			typeof shared?.['visitor_id'] === 'string'
				? shared['visitor_id']
				: localVisitor && UUID.test(localVisitor)
					? localVisitor
					: runtime.randomId();
		if (!UUID.test(visitor)) return context;
		if (visitor !== localVisitor) runtime.storage.setItem(VISITOR_KEY, visitor);
		context.visitor_id = visitor;
		const previous = object(readJson(runtime, SOURCE_KEY));
		const sharedSource = storedCookieSource(shared?.['source']);
		const localSource = visitor === localVisitor ? storedSource(previous?.['first_touch']) : undefined;
		const sameJourney = visitor === localVisitor && (!sharedSource || sameCoreSource(localSource, sharedSource));
		// The shared Cookie names the current 3-field journey across root/www origins;
		// keep or capture origin-local ad params (term/content/msclkid) only when they belong to the same journey.
		if (sharedSource) {
			const base = sameCoreSource(localSource, sharedSource) ? localSource : undefined;
			if (base && (base.term || base.content || base.msclkid)) {
				context.source = base;
			} else {
				const captured = captureSource(runtime);
				context.source = sameCoreSource(captured, sharedSource)
					? withOptionalAdFields(
							{ ...sharedSource },
							base?.term ?? captured.term,
							base?.content ?? captured.content,
							base?.msclkid ?? captured.msclkid,
						)
					: (base ?? sharedSource);
			}
		} else {
			context.source = localSource || captureSource(runtime);
		}
		const savedLandingPath = sameJourney ? sanitizeLandingPath(previous?.['landing_path']) : undefined;
		const landingPath = savedLandingPath ?? extractLandingPath(runtime.href);
		if (landingPath) {
			context.landing_path = landingPath;
		}
		runtime.storage.setItem(
			SOURCE_KEY,
			JSON.stringify({
				version: 1,
				first_touch: context.source,
				...(landingPath ? { landing_path: landingPath } : {}),
			}),
		);
	} catch {
		/* Without durable storage, do not invent a persistent visitor. */
	}
	if (!context.visitor_id) return context;
	writeSharedCookie(runtime, context);
	return context;
}

export function createBrowserAcquisitionRuntime(): AcquisitionRuntime {
	const runtimeWindow = window as Window & {
		dataLayer?: unknown[];
	};
	runtimeWindow.dataLayer = runtimeWindow.dataLayer || [];
	return {
		storage: {
			getItem: (key) => window.localStorage.getItem(key),
			setItem: (key, value) => window.localStorage.setItem(key, value),
			removeItem: (key) => window.localStorage.removeItem(key),
		},
		href: window.location.href,
		referrer: document.referrer,
		get cookie() {
			return document.cookie;
		},
		writeCookie: (value) => {
			// biome-ignore lint/suspicious/noDocumentCookie: Synchronous update must finish before ordinary installer navigation; supports browsers without Cookie Store.
			document.cookie = value;
		},
		consentUpdates: runtimeWindow.dataLayer,
		analyticsEnabled: Boolean(process.env['NEXT_PUBLIC_RYBBIT_HOST'] && process.env['NEXT_PUBLIC_RYBBIT_SITE_ID']),
		randomId: () => crypto.randomUUID(),
	};
}
