import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const LOGIN_COOKIE = 'showcase_login';
export const SESSION_COOKIE = 'showcase_session';

export type AuthConfig = {
	origin: string;
	clientId: string;
	/** Exact callback URL per official site domain; the cloud redirects back to the one the trip started from. */
	callbacks: [string, ...string[]];
	/** Distinct origins of `callbacks`; the only site origins allowed to call the auth and vote APIs. */
	allowedOrigins: [string, ...string[]];
	secret: string;
	secure: boolean;
};

export type SessionAccount = { uid: string; name: string | null };
export type AuthErrorCode = 'expired' | 'failed';

export function parseAuthConfig(env: Record<string, string | undefined>): AuthConfig | null {
	// Kill switch: SHOWCASE_VOTING_DISABLED=1 turns voting off even when auth is fully configured.
	if (env['SHOWCASE_VOTING_DISABLED'] === '1') return null;
	const { SHOWCASE_AUTH_ORIGIN, SHOWCASE_AUTH_CLIENT_ID, SHOWCASE_AUTH_CALLBACK_URL, SHOWCASE_AUTH_SECRET } = env;
	if (
		!SHOWCASE_AUTH_ORIGIN ||
		!SHOWCASE_AUTH_CLIENT_ID?.trim() ||
		!SHOWCASE_AUTH_CALLBACK_URL ||
		!SHOWCASE_AUTH_SECRET
	) {
		return null;
	}
	if (Buffer.byteLength(SHOWCASE_AUTH_SECRET) < 32) return null;
	try {
		const origin = new URL(SHOWCASE_AUTH_ORIGIN);
		const validTransport = (url: URL) =>
			url.protocol === 'https:' ||
			(env['NODE_ENV'] !== 'production' &&
				url.protocol === 'http:' &&
				['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname));
		if (
			!validTransport(origin) ||
			origin.username ||
			origin.password ||
			origin.pathname !== '/' ||
			origin.search ||
			origin.hash
		) {
			return null;
		}
		// One callback per official domain; entries are separated by whitespace or commas.
		const candidates = [
			...new Set(
				SHOWCASE_AUTH_CALLBACK_URL.split(/[\s,]+/)
					.filter(Boolean)
					.map((href) => new URL(href).href),
			),
		];
		const valid = candidates.every((href) => {
			const url = new URL(href);
			return (
				validTransport(url) &&
				!url.username &&
				!url.password &&
				url.pathname === '/api/showcase/auth/callback' &&
				!url.search &&
				!url.hash
			);
		});
		const [primary, ...secondary] = candidates;
		if (!valid || !primary) return null;
		const origins = [...new Set(candidates.map((href) => new URL(href).origin))];
		const [primaryOrigin, ...secondaryOrigins] = origins;
		if (!primaryOrigin) return null;
		return {
			origin: origin.origin,
			clientId: SHOWCASE_AUTH_CLIENT_ID.trim(),
			callbacks: [primary, ...secondary],
			allowedOrigins: [primaryOrigin, ...secondaryOrigins],
			secret: SHOWCASE_AUTH_SECRET,
			secure: new URL(primary).protocol === 'https:',
		};
	} catch {
		return null;
	}
}

/** The exact callback registered for a site origin, or null when the origin may not use auth. */
export function callbackForOrigin(config: AuthConfig, origin: string | null): string | null {
	if (!origin) return null;
	return config.callbacks.find((href) => new URL(href).origin === origin) ?? null;
}

export function isAllowedOrigin(config: AuthConfig, origin: string | null): boolean {
	return callbackForOrigin(config, origin) !== null;
}

/** The site origin a top-level navigation arrived on, from ingress headers; null when unknown. */
export function requestOriginFromHeaders(headers: { get(name: string): string | null }): string | null {
	const host = headers.get('host')?.trim().toLowerCase();
	if (!host || host.length > 253 || !/^(?:[a-z0-9_:-]+\.)*[a-z0-9_-]+(?::\d{1,5})?$/.test(host)) return null;
	const proto = headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase() ?? 'http';
	return proto === 'http' || proto === 'https' ? `${proto}://${host}` : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE64URL = /^[A-Za-z0-9_-]+$/;
const attemptSchema = z.object({
	state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
	verifier: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
	returnTo: z.string(),
	callback: z.string().min(1).max(2048),
	exp: z.number().int(),
});
const sessionSchema = z.object({
	uid: z.string().regex(UUID),
	exp: z.number().int(),
	name: z.string().optional(),
});
const ACCOUNT_NAME_LIMIT = 64;
// biome-ignore lint/suspicious/noControlCharactersInRegex: Display names must reject control characters.
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/g;

// Accounts created by phone keep the phone number as their nickname; it must never be shown or stored whole.
const PHONE_NUMBER = /^1[3-9]\d{9}$/;

function normalizeAccountName(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const cleaned = value.replace(CONTROL_CHARACTERS, '').trim();
	if (!cleaned) return null;
	const shown = PHONE_NUMBER.test(cleaned) ? `${cleaned.slice(0, 3)}****${cleaned.slice(-4)}` : cleaned;
	return [...shown].slice(0, ACCOUNT_NAME_LIMIT).join('');
}

function sign(secret: string, purpose: string, value: unknown): string {
	if (Buffer.byteLength(secret) < 32) throw new Error('Showcase session secret must have at least 32 bytes');
	const payload = Buffer.from(JSON.stringify(value)).toString('base64url');
	const signature = createHmac('sha256', secret).update(`${purpose}:${payload}`).digest('base64url');
	return `${payload}.${signature}`;
}

function verify(secret: string, purpose: string, cookie: string | undefined): unknown {
	if (Buffer.byteLength(secret) < 32 || !cookie || cookie.length > 4096) return null;
	const parts = cookie.split('.');
	if (parts.length !== 2) return null;
	const [payload, signature] = parts;
	if (!payload || !signature || !BASE64URL.test(payload) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return null;
	const actual = Buffer.from(signature);
	const expected = Buffer.from(createHmac('sha256', secret).update(`${purpose}:${payload}`).digest('base64url'));
	if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
	try {
		return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
	} catch {
		return null;
	}
}

export function safeReturnPath(input: string | null): string | null {
	if (
		!input ||
		input.length > 2048 ||
		!input.startsWith('/') ||
		input.startsWith('//') ||
		// biome-ignore lint/suspicious/noControlCharactersInRegex: Return paths must reject control characters.
		/[\\\u0000-\u001f\u007f]/.test(input)
	) {
		return null;
	}
	const url = new URL(input, 'https://showcase.invalid');
	if (
		url.origin !== 'https://showcase.invalid' ||
		url.hash ||
		!/^\/(?:zh\/)?(?:showcase|vibegame)(?:\/|$)/.test(url.pathname)
	) {
		return null;
	}
	return `${url.pathname}${url.search}`;
}

export function createLoginAttempt(secret: string, returnTo: string, callback: string, now: number) {
	const target = safeReturnPath(returnTo);
	if (!target) throw new Error('Invalid showcase return path');
	const state = randomBytes(32).toString('base64url');
	const verifier = randomBytes(32).toString('base64url');
	return {
		state,
		challenge: createHash('sha256').update(verifier).digest('base64url'),
		cookie: sign(secret, 'attempt', { state, verifier, returnTo: target, callback, exp: now + 600 }),
	};
}

export function readLoginAttempt(
	cookie: string | undefined,
	secret: string,
	state: string | null,
	now: number,
	allowedCallbacks?: readonly string[],
) {
	const result = attemptSchema.safeParse(verify(secret, 'attempt', cookie));
	if (!result.success || result.data.exp <= now || result.data.state !== state) return null;
	if (safeReturnPath(result.data.returnTo) !== result.data.returnTo) return null;
	if (allowedCallbacks && !allowedCallbacks.includes(result.data.callback)) return null;
	return result.data;
}

export function createSession(
	secret: string,
	uid: string,
	expiresAt: number,
	now: number,
	name?: string | null,
): string {
	if (!UUID.test(uid) || !Number.isInteger(expiresAt) || expiresAt <= now) throw new Error('Invalid account session');
	const displayName = normalizeAccountName(name);
	return sign(secret, 'session', {
		uid: uid.toLowerCase(),
		exp: Math.min(expiresAt, now + 3600),
		...(displayName ? { name: displayName } : {}),
	});
}

export function readSessionAccount(cookie: string | undefined, secret: string, now: number): SessionAccount | null {
	const result = sessionSchema.safeParse(verify(secret, 'session', cookie));
	if (!result.success || result.data.exp <= now) return null;
	return { uid: result.data.uid.toLowerCase(), name: normalizeAccountName(result.data.name) };
}

export function readSession(cookie: string | undefined, secret: string, now: number): string | null {
	return readSessionAccount(cookie, secret, now)?.uid ?? null;
}

export function parseAuthError(value: string | null): AuthErrorCode | null {
	return value === 'expired' || value === 'failed' ? value : null;
}

/** Send recoverable callback failures back to a safe showcase page with an explicit error code. */
export function buildAuthErrorUrl(baseOrigin: string, returnTo: string | null, code: AuthErrorCode): URL {
	const url = new URL(safeReturnPath(returnTo) ?? '/showcase', baseOrigin);
	url.searchParams.set('authError', code);
	return url;
}

/** Only use with the trusted, direct JSON response of the cloud's phone verify endpoint (getGlobalTokenSvc). */
export function accountFromTrustedPhoneVerifyResponse(body: unknown): { uid: string; name: string | null } | null {
	const result = z
		.object({
			code: z.number(),
			data: z
				.object({
					token: z.string().min(1).max(8192),
					user: z.object({ userUid: z.string().regex(UUID), name: z.unknown().optional() }),
				})
				.nullable(),
		})
		.safeParse(body);
	if (!result.success || result.data.code !== 200 || !result.data.data) return null;
	return {
		uid: result.data.data.user.userUid.toLowerCase(),
		name: normalizeAccountName(result.data.data.user.name),
	};
}

export type PhoneChallenge = { challengeId: string; expiresIn: number; resendAfter: number };

/** Only use with the trusted, direct JSON response of the cloud's phone sms endpoint (sendSmsCodeResp). */
export function phoneChallengeFromCloudResponse(body: unknown): PhoneChallenge | null {
	const result = z
		.object({
			code: z.number(),
			data: z
				.object({ challengeId: z.string().regex(UUID), expiresIn: z.number(), resendAfter: z.number() })
				.nullable(),
		})
		.safeParse(body);
	if (!result.success || result.data.code !== 200 || !result.data.data) return null;
	return result.data.data;
}

export type PhoneCloudRejection = {
	status: 400 | 401 | 429 | 502;
	reason:
		| 'invalid'
		| 'unauthorized'
		| 'captcha'
		| 'expired_code'
		| 'invalid_code'
		| 'send_rate_limited'
		| 'attempts_exhausted'
		| 'upstream';
	remainingAttempts?: number;
	retryAfter?: number;
};

const UPSTREAM_REJECTION: PhoneCloudRejection = { status: 502, reason: 'upstream' };

/**
 * The cloud answers every phone request with HTTP 200 and the real status in `code`
 * (jsonRes and the sms middleware in its desktop backend). Known client rejections keep their
 * status class and retry details; server-side failures and unknown envelopes are upstream errors.
 */
export function phoneCloudRejection(body: unknown): PhoneCloudRejection {
	const envelope = z.object({ code: z.number(), data: z.unknown() }).safeParse(body);
	if (!envelope.success) return UPSTREAM_REJECTION;
	const { code, data } = envelope.data;
	if (code === 400) return { status: 400, reason: 'invalid' };
	if (code === 401) return { status: 401, reason: 'unauthorized' };
	const detail = z
		.object({
			error: z.string().optional(),
			remainingAttempts: z.number().optional(),
			retryAfter: z.number().optional(),
		})
		.safeParse(data);
	if (!detail.success) return UPSTREAM_REJECTION;
	const { error, remainingAttempts, retryAfter } = detail.data;
	if (code === 409) {
		if (error === undefined) return { status: 400, reason: 'captcha' };
		if (error === 'expired_code') return { status: 400, reason: 'expired_code' };
		if (error === 'invalid_code') {
			return {
				status: 400,
				reason: 'invalid_code',
				...(remainingAttempts !== undefined && { remainingAttempts }),
			};
		}
	}
	if (code === 429) {
		if (error === 'send_rate_limited') {
			return { status: 429, reason: 'send_rate_limited', ...(retryAfter !== undefined && { retryAfter }) };
		}
		if (error === 'attempts_exhausted') {
			return { status: 429, reason: 'attempts_exhausted', ...(retryAfter !== undefined && { retryAfter }) };
		}
	}
	return UPSTREAM_REJECTION;
}

/** Phone login is the domestic cloud's supported in-page method; it reuses the OAuth origin and needs the captcha scene. */
export function parsePhoneLoginConfig(env: Record<string, string | undefined>): {
	origin: string;
	sceneId: string;
	prefix: string;
} | null {
	const auth = parseAuthConfig(env);
	if (!auth) return null;
	const sceneId = env['SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID']?.trim();
	const prefix = env['SHOWCASE_ALIYUN_CAPTCHA_PREFIX']?.trim() || 'sealos';
	if (!sceneId || !/^[A-Za-z0-9]{4,64}$/.test(sceneId)) return null;
	return { origin: auth.origin, sceneId, prefix };
}

/** Only use with a direct, no-redirect HTTPS response from the configured Sealos token endpoint. */
export function accountFromTrustedTokenResponse(
	body: unknown,
	clientId: string,
	now: number,
): { uid: string; name: string | null; expiresAt: number } | null {
	const response = z.object({ token_type: z.literal('Bearer'), access_token: z.string().max(8192) }).safeParse(body);
	if (!response.success) return null;
	const parts = response.data.access_token.split('.');
	if (parts.length !== 3 || parts.some((part) => !part || !BASE64URL.test(part))) return null;
	try {
		const header: unknown = JSON.parse(Buffer.from(parts[0] ?? '', 'base64url').toString('utf8'));
		const payload: unknown = JSON.parse(Buffer.from(parts[1] ?? '', 'base64url').toString('utf8'));
		if (!z.object({ alg: z.literal('HS256') }).safeParse(header).success) return null;
		const claims = z
			.object({
				sub: z.string().regex(UUID),
				client_id: z.literal(clientId),
				token_type: z.literal('access_token'),
				exp: z.number().int(),
				preferred_username: z.unknown().optional(),
				user_id: z.unknown().optional(),
			})
			.safeParse(payload);
		if (!claims.success || claims.data.exp <= now) return null;
		return {
			uid: claims.data.sub.toLowerCase(),
			name: normalizeAccountName(claims.data.preferred_username) ?? normalizeAccountName(claims.data.user_id),
			expiresAt: claims.data.exp,
		};
	} catch {
		return null;
	}
}
