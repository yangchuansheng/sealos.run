import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Queryable } from '../db/rate-limit.ts';
import { isTencentCnDeployment } from './tencent-conversion.ts';

export const TENCENT_OAUTH_TOKEN_ENDPOINT = 'https://api.e.qq.com/oauth/token';
export const TENCENT_TOKEN_DEFAULT_TTL_SECONDS = 30 * 24 * 60 * 60;
export const TENCENT_TOKEN_MEMORY_CACHE_TTL_MS = 60 * 1000;
export const TENCENT_TOKEN_PROACTIVE_REFRESH_SECONDS = 5 * 24 * 60 * 60;
export const TENCENT_TOKEN_ENDPOINT_REFRESH_SECONDS = 10 * 24 * 60 * 60;
export const TENCENT_TOKEN_GRACE_BUFFER_MS = 10 * 60 * 1000;
export const TENCENT_TOKEN_LOCK_LEASE_SECONDS = 30;
export const TENCENT_OAUTH_TIMEOUT_MS = 5000;
export const TENCENT_TOKEN_LOSER_RETRY_DELAYS_MS = [150, 350, 700] as const;

/**
 * Official Tencent Marketing API v3.0 access_token auth failure codes:
 * - 11000: Access token is expired.
 * - 11002: Access token is invalid.
 * Rate-limit codes (e.g. 11016/11017/11018) and business errors are explicitly excluded.
 */
export const TENCENT_TOKEN_INVALID_ERROR_CODES = new Set<number>([11000, 11002]);

const MAX_SANITIZED_ERROR_LENGTH = 500;
const ISO_8601_TIMESTAMP_PATTERN =
	/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export type TencentOAuthManagedConfig = {
	accountId: string;
	clientId: string;
	clientSecret: string;
	seedAccessToken: string;
	seedRefreshToken: string;
	tokenIssuedAtMs?: number;
};

type DbTokenRow = {
	accountId: string;
	accessToken: string;
	refreshToken: string;
	accessTokenExpiresAtMs: number;
	refreshTokenExpiresAtMs: number;
	refreshLockOwner: string | null;
	refreshLockUntilMs: number | null;
	lastRefreshedAtMs: number | null;
	lastError: string | null;
};

type CachedTokenEntry = {
	accessToken: string;
	accessTokenExpiresAtMs: number;
	refreshTokenExpiresAtMs: number;
	lastRefreshedAtMs: number | null;
	lastError: string | null;
	cachedAtMs: number;
	refreshCooldownUntilMs?: number;
};

export type TencentOAuthRefreshApiResult =
	| {
			ok: true;
			accessToken: string;
			refreshToken: string;
			accessTokenExpiresAtMs: number;
			refreshTokenExpiresAtMs: number;
	  }
	| {
			ok: false;
			error: string;
			timedOut?: boolean;
	  };

export type TencentTokenResolutionResult = {
	ok: boolean;
	mode: 'managed' | 'static';
	refreshed: boolean;
	accountId: string;
	accessToken?: string;
	accessTokenExpiresAt: string | null;
	refreshTokenExpiresAt: string | null;
	lastError: string | null;
	tableMissing?: boolean;
	busy?: boolean;
};

export type ResolveTencentTokenOptions = {
	db: Queryable | null;
	config: TencentOAuthManagedConfig | null;
	staticAccessToken?: string;
	accountId?: string;
	thresholdSeconds?: number;
	force?: boolean;
	bypassCache?: boolean;
	staleAccessToken?: string;
	allowStaticFallback?: boolean;
	allowStaleFallback?: boolean;
	cache?: MemoryTencentTokenCache;
	fetchImpl?: typeof fetch;
	now?: () => number;
	sleep?: (ms: number) => Promise<void>;
	loserRetryDelaysMs?: readonly number[];
	createLockOwner?: () => string;
	timeoutMs?: number;
};

const SELECT_TOKEN_SQL = `
SELECT account_id, access_token, refresh_token, access_token_expires_at, refresh_token_expires_at, refresh_lock_owner, refresh_lock_until, last_refreshed_at, last_error
FROM tencent_ads_oauth_tokens
WHERE account_id = $1
`;

const SEED_TOKEN_SQL = `
INSERT INTO tencent_ads_oauth_tokens (
	account_id,
	access_token,
	refresh_token,
	access_token_expires_at,
	refresh_token_expires_at,
	created_at,
	updated_at
) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
ON CONFLICT (account_id) DO NOTHING
`;

const ACQUIRE_REFRESH_LOCK_SQL = `
UPDATE tencent_ads_oauth_tokens
SET refresh_lock_owner = $2,
	refresh_lock_until = NOW() + INTERVAL '30 seconds',
	updated_at = NOW()
WHERE account_id = $1
	AND (refresh_lock_until IS NULL OR refresh_lock_until < NOW())
RETURNING account_id, access_token, refresh_token, access_token_expires_at, refresh_token_expires_at, last_refreshed_at, last_error
`;

const COMMIT_REFRESHED_TOKENS_SQL = `
UPDATE tencent_ads_oauth_tokens
SET access_token = $3,
	refresh_token = $4,
	access_token_expires_at = $5,
	refresh_token_expires_at = $6,
	refresh_lock_owner = NULL,
	refresh_lock_until = NULL,
	last_refreshed_at = NOW(),
	last_error = NULL,
	updated_at = NOW()
WHERE account_id = $1
	AND refresh_lock_owner = $2
RETURNING account_id, access_token, refresh_token, access_token_expires_at, refresh_token_expires_at, last_refreshed_at, last_error
`;

const RECORD_REFRESH_ERROR_SQL = `
UPDATE tencent_ads_oauth_tokens
SET refresh_lock_owner = NULL,
	refresh_lock_until = NULL,
	last_error = $3,
	updated_at = NOW()
WHERE account_id = $1
	AND refresh_lock_owner = $2
`;

const RELEASE_REFRESH_LOCK_SQL = `
UPDATE tencent_ads_oauth_tokens
SET refresh_lock_owner = NULL,
	refresh_lock_until = NULL,
	updated_at = NOW()
WHERE account_id = $1
	AND refresh_lock_owner = $2
`;

export function isTencentAccessTokenAuthError(code: number | undefined): boolean {
	return code !== undefined && TENCENT_TOKEN_INVALID_ERROR_CODES.has(code);
}

export function isPostgresUndefinedTableError(error: unknown): boolean {
	return Boolean(
		error && typeof error === 'object' && 'code' in error && (error as { code?: unknown }).code === '42P01',
	);
}

function sha256(text: string): Buffer {
	return createHash('sha256').update(text).digest();
}

export function authenticateTencentRefreshBearer(
	authHeader: string | null,
	secret: string | undefined,
): { ok: true } | { ok: false; status: 401 | 503 } {
	const trimmed = secret?.trim();
	if (!trimmed) {
		return { ok: false, status: 503 };
	}
	const givenDigest = sha256(authHeader ?? '');
	const expectedDigest = sha256(`Bearer ${trimmed}`);
	return timingSafeEqual(givenDigest, expectedDigest) ? { ok: true } : { ok: false, status: 401 };
}

function parsePositiveSafeIntString(raw: string | undefined): string | undefined {
	if (!raw) return undefined;
	const trimmed = raw.trim();
	if (!/^\d{1,16}$/.test(trimmed)) return undefined;
	const parsed = Number(trimmed);
	return Number.isSafeInteger(parsed) && parsed > 0 ? String(parsed) : undefined;
}

export function parseTencentTokenIssuedAtMs(raw: string | undefined): number | undefined {
	if (!raw) return undefined;
	const trimmed = raw.trim();
	if (!trimmed || !ISO_8601_TIMESTAMP_PATTERN.test(trimmed)) {
		return undefined;
	}
	const parsed = Date.parse(trimmed);
	return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseTencentOAuthManagedConfig(
	env: Record<string, string | undefined> = process.env,
): TencentOAuthManagedConfig | null {
	if (!isTencentCnDeployment(env)) {
		return null;
	}
	const accountId = parsePositiveSafeIntString(env['TENCENT_ADS_ACCOUNT_ID']);
	const clientId = env['TENCENT_ADS_CLIENT_ID']?.trim();
	const clientSecret = env['TENCENT_ADS_CLIENT_SECRET']?.trim();
	const seedAccessToken = env['TENCENT_ADS_ACCESS_TOKEN']?.trim();
	const seedRefreshToken = env['TENCENT_ADS_REFRESH_TOKEN']?.trim();
	if (!accountId || !clientId || !clientSecret || !seedAccessToken || !seedRefreshToken) {
		return null;
	}
	const tokenIssuedAtMs = parseTencentTokenIssuedAtMs(env['TENCENT_ADS_TOKEN_ISSUED_AT']);
	return {
		accountId,
		clientId,
		clientSecret,
		seedAccessToken,
		seedRefreshToken,
		...(tokenIssuedAtMs !== undefined ? { tokenIssuedAtMs } : {}),
	};
}

export function sanitizeTencentOAuthError(rawMessage: string, secrets: readonly (string | undefined)[] = []): string {
	let sanitized = rawMessage
		.replace(/https?:\/\/[^\s?#]+\?[^\s]*/gi, (match) => {
			const queryIdx = match.indexOf('?');
			return `${match.slice(0, queryIdx)}?[REDACTED]`;
		})
		.replace(/(access_token|refresh_token|client_secret)(\s*[=:]\s*)([^\s&'",;}\]]+)/gi, '$1$2[REDACTED]');

	const secretCandidates = new Set<string>();
	for (const candidate of secrets) {
		const trimmed = candidate?.trim();
		if (!trimmed) continue;
		secretCandidates.add(trimmed);
		try {
			const encoded = encodeURIComponent(trimmed);
			if (encoded !== trimmed) {
				secretCandidates.add(encoded);
			}
		} catch {
			// Ignore encoding edge cases.
		}
	}
	for (const secret of secretCandidates) {
		if (secret.length > 0 && sanitized.includes(secret)) {
			sanitized = sanitized.split(secret).join('[REDACTED]');
		}
	}

	sanitized = sanitized
		.replace(/\p{Cc}+/gu, ' ')
		.trim()
		.slice(0, MAX_SANITIZED_ERROR_LENGTH);

	return sanitized || 'oauth token refresh failed';
}

function parseDbTimestampMs(value: unknown): number | undefined {
	if (value instanceof Date) {
		const ms = value.getTime();
		return Number.isFinite(ms) ? ms : undefined;
	}
	if (typeof value === 'string') {
		const ms = Date.parse(value);
		return Number.isFinite(ms) ? ms : undefined;
	}
	if (typeof value === 'number') {
		return Number.isFinite(value) ? value : undefined;
	}
	return undefined;
}

function parseDbTokenRow(raw: Record<string, unknown> | undefined): DbTokenRow | null {
	if (!raw) return null;
	const accountId = typeof raw['account_id'] === 'string' ? raw['account_id'] : undefined;
	const accessToken = typeof raw['access_token'] === 'string' ? raw['access_token'] : undefined;
	const refreshToken = typeof raw['refresh_token'] === 'string' ? raw['refresh_token'] : undefined;
	const accessTokenExpiresAtMs = parseDbTimestampMs(raw['access_token_expires_at']);
	const refreshTokenExpiresAtMs = parseDbTimestampMs(raw['refresh_token_expires_at']);
	if (
		!accountId ||
		!accessToken ||
		!refreshToken ||
		accessTokenExpiresAtMs === undefined ||
		refreshTokenExpiresAtMs === undefined
	) {
		return null;
	}
	return {
		accountId,
		accessToken,
		refreshToken,
		accessTokenExpiresAtMs,
		refreshTokenExpiresAtMs,
		refreshLockOwner: typeof raw['refresh_lock_owner'] === 'string' ? raw['refresh_lock_owner'] : null,
		refreshLockUntilMs: parseDbTimestampMs(raw['refresh_lock_until']) ?? null,
		lastRefreshedAtMs: parseDbTimestampMs(raw['last_refreshed_at']) ?? null,
		lastError: typeof raw['last_error'] === 'string' ? raw['last_error'] : null,
	};
}

function toIsoOrNull(ms: number | null | undefined): string | null {
	if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
	return new Date(ms).toISOString();
}

export class MemoryTencentTokenCache {
	private readonly entries = new Map<string, CachedTokenEntry>();

	get(accountId: string, nowMs: number = Date.now()): CachedTokenEntry | undefined {
		const entry = this.entries.get(accountId);
		if (!entry) return undefined;
		if (nowMs - entry.cachedAtMs >= TENCENT_TOKEN_MEMORY_CACHE_TTL_MS) {
			this.entries.delete(accountId);
			return undefined;
		}
		return entry;
	}

	set(
		accountId: string,
		row: Pick<
			DbTokenRow,
			'accessToken' | 'accessTokenExpiresAtMs' | 'refreshTokenExpiresAtMs' | 'lastRefreshedAtMs' | 'lastError'
		>,
		nowMs: number = Date.now(),
		options: { refreshCooldownUntilMs?: number } = {},
	): void {
		this.entries.set(accountId, {
			accessToken: row.accessToken,
			accessTokenExpiresAtMs: row.accessTokenExpiresAtMs,
			refreshTokenExpiresAtMs: row.refreshTokenExpiresAtMs,
			lastRefreshedAtMs: row.lastRefreshedAtMs,
			lastError: row.lastError,
			cachedAtMs: nowMs,
			...(options.refreshCooldownUntilMs !== undefined
				? { refreshCooldownUntilMs: options.refreshCooldownUntilMs }
				: {}),
		});
	}

	delete(accountId: string): void {
		this.entries.delete(accountId);
	}

	clear(): void {
		this.entries.clear();
	}
}

const globalForTencentOAuthToken = globalThis as typeof globalThis & {
	tencentOAuthTokenCache?: MemoryTencentTokenCache;
};

export function getSharedMemoryTencentTokenCache(): MemoryTencentTokenCache {
	globalForTencentOAuthToken.tencentOAuthTokenCache ??= new MemoryTencentTokenCache();
	return globalForTencentOAuthToken.tencentOAuthTokenCache;
}

function parsePositiveExpiresInSeconds(raw: unknown): number | null {
	if (raw === undefined || raw === null) {
		return TENCENT_TOKEN_DEFAULT_TTL_SECONDS;
	}
	if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
		return Math.floor(raw);
	}
	return null;
}

export async function requestTencentOAuthTokenRefresh(
	params: {
		clientId: string;
		clientSecret: string;
		refreshToken: string;
		existingAccessToken?: string;
		timeoutMs?: number;
		nowMs?: number;
	},
	fetchImpl: typeof fetch = fetch,
): Promise<TencentOAuthRefreshApiResult> {
	const secrets: Array<string | undefined> = [params.clientSecret, params.refreshToken, params.existingAccessToken];
	const url = new URL(TENCENT_OAUTH_TOKEN_ENDPOINT);
	url.searchParams.set('client_id', params.clientId);
	url.searchParams.set('client_secret', params.clientSecret);
	url.searchParams.set('grant_type', 'refresh_token');
	url.searchParams.set('refresh_token', params.refreshToken);

	const timeoutMs = params.timeoutMs ?? TENCENT_OAUTH_TIMEOUT_MS;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetchImpl(url.toString(), {
			method: 'GET',
			cache: 'no-store',
			signal: controller.signal,
		});

		let payload: Record<string, unknown> | null = null;
		try {
			const parsed: unknown = await response.json();
			if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
				payload = parsed as Record<string, unknown>;
			}
		} catch {
			payload = null;
		}

		const data =
			payload?.['data'] && typeof payload['data'] === 'object' && !Array.isArray(payload['data'])
				? (payload['data'] as Record<string, unknown>)
				: null;
		const maybeAccessToken = typeof data?.['access_token'] === 'string' ? data['access_token'].trim() : undefined;
		const maybeRefreshToken =
			typeof data?.['refresh_token'] === 'string' ? data['refresh_token'].trim() : undefined;
		if (maybeAccessToken) secrets.push(maybeAccessToken);
		if (maybeRefreshToken) secrets.push(maybeRefreshToken);

		if (!response.ok) {
			const upstreamMsg =
				typeof payload?.['message_cn'] === 'string' && payload['message_cn']
					? payload['message_cn']
					: typeof payload?.['message'] === 'string'
						? payload['message']
						: '';
			const detail = upstreamMsg ? `: ${upstreamMsg}` : '';
			return {
				ok: false,
				error: sanitizeTencentOAuthError(
					`oauth token refresh failed with HTTP ${response.status}${detail}`,
					secrets,
				),
			};
		}

		if (!payload) {
			return { ok: false, error: 'oauth token refresh returned non-JSON response' };
		}

		const code = typeof payload['code'] === 'number' ? payload['code'] : undefined;
		if (code !== 0) {
			const upstreamMsg =
				typeof payload['message_cn'] === 'string' && payload['message_cn']
					? payload['message_cn']
					: typeof payload['message'] === 'string'
						? payload['message']
						: 'unknown upstream error';
			return {
				ok: false,
				error: sanitizeTencentOAuthError(
					`oauth token refresh rejected (code ${code ?? 'unknown'}): ${upstreamMsg}`,
					secrets,
				),
			};
		}

		if (!maybeAccessToken || !maybeRefreshToken) {
			return {
				ok: false,
				error: 'oauth token refresh response missing access_token or refresh_token',
			};
		}

		const accessExpiresInSec = parsePositiveExpiresInSeconds(data?.['access_token_expires_in']);
		const refreshExpiresInSec = parsePositiveExpiresInSeconds(data?.['refresh_token_expires_in']);
		if (accessExpiresInSec === null || refreshExpiresInSec === null) {
			return {
				ok: false,
				error: 'oauth token refresh response contained invalid expiry duration',
			};
		}

		const nowMs = params.nowMs ?? Date.now();
		return {
			ok: true,
			accessToken: maybeAccessToken,
			refreshToken: maybeRefreshToken,
			accessTokenExpiresAtMs: nowMs + accessExpiresInSec * 1000,
			refreshTokenExpiresAtMs: nowMs + refreshExpiresInSec * 1000,
		};
	} catch (error) {
		const timedOut = error instanceof Error && error.name === 'AbortError';
		const rawError = timedOut
			? 'oauth token refresh timed out'
			: error instanceof Error
				? error.message
				: 'oauth token refresh network error';
		return {
			ok: false,
			error: sanitizeTencentOAuthError(rawError, secrets),
			...(timedOut ? { timedOut: true } : {}),
		};
	} finally {
		clearTimeout(timer);
	}
}

async function defaultSleep(ms: number): Promise<void> {
	await new Promise((resolve) => setTimeout(resolve, ms));
}

function defaultCreateLockOwner(): string {
	return randomBytes(16).toString('hex');
}

async function readTokenRow(db: Queryable, accountId: string): Promise<DbTokenRow | null> {
	const { rows } = await db.query(SELECT_TOKEN_SQL, [accountId]);
	return parseDbTokenRow(rows[0]);
}

async function readOrSeedTokenRow(
	db: Queryable,
	config: TencentOAuthManagedConfig,
	nowMs: number,
): Promise<DbTokenRow | null> {
	const existing = await readTokenRow(db, config.accountId);
	if (existing) {
		return existing;
	}
	const issuedAtMs = config.tokenIssuedAtMs ?? nowMs;
	const initialExpiresAtIso = new Date(issuedAtMs + TENCENT_TOKEN_DEFAULT_TTL_SECONDS * 1000).toISOString();
	await db.query(SEED_TOKEN_SQL, [
		config.accountId,
		config.seedAccessToken,
		config.seedRefreshToken,
		initialExpiresAtIso,
		initialExpiresAtIso,
	]);
	// Always read back from Postgres so a concurrent pod's row or rotated token is strictly honored.
	return readTokenRow(db, config.accountId);
}

function isUsableToken(row: DbTokenRow, nowMs: number, staleAccessToken?: string): boolean {
	if (staleAccessToken && row.accessToken === staleAccessToken) {
		return false;
	}
	return nowMs < row.accessTokenExpiresAtMs + TENCENT_TOKEN_GRACE_BUFFER_MS;
}

function buildStaticFallback(
	staticAccessToken: string | undefined,
	accountId: string,
	options: { tableMissing?: boolean; lastError?: string | null } = {},
): TencentTokenResolutionResult {
	if (staticAccessToken) {
		return {
			ok: true,
			mode: 'static',
			refreshed: false,
			accountId,
			accessToken: staticAccessToken,
			accessTokenExpiresAt: null,
			refreshTokenExpiresAt: null,
			lastError: options.lastError ?? null,
			...(options.tableMissing ? { tableMissing: true } : {}),
		};
	}
	return {
		ok: false,
		mode: 'static',
		refreshed: false,
		accountId,
		accessTokenExpiresAt: null,
		refreshTokenExpiresAt: null,
		lastError: options.lastError ?? 'oauth_token_store_not_configured',
		...(options.tableMissing ? { tableMissing: true } : {}),
	};
}

/**
 * Resolve the active Tencent Ads access token using Postgres-hosted OAuth state with
 * 60-second in-memory caching, cold-start seeding (ON CONFLICT DO NOTHING), and
 * lease-locked proactive/forced token rotation.
 */
export async function resolveTencentAccessToken(
	options: ResolveTencentTokenOptions,
): Promise<TencentTokenResolutionResult> {
	const nowFn = options.now ?? Date.now;
	const nowMs = nowFn();
	const allowStaticFallback = options.allowStaticFallback ?? true;
	const allowStaleFallback = options.allowStaleFallback ?? true;
	const thresholdMs = (options.thresholdSeconds ?? TENCENT_TOKEN_PROACTIVE_REFRESH_SECONDS) * 1000;
	const force = options.force ?? false;
	const bypassCache = options.bypassCache ?? force;
	const cache = options.cache ?? getSharedMemoryTencentTokenCache();
	const fallbackToken = options.staticAccessToken ?? options.config?.seedAccessToken;
	const accountId = options.config?.accountId ?? options.accountId ?? '';

	if (!options.db || !options.config) {
		if (allowStaticFallback && fallbackToken) {
			return buildStaticFallback(fallbackToken, accountId);
		}
		return {
			ok: false,
			mode: 'static',
			refreshed: false,
			accountId,
			accessTokenExpiresAt: null,
			refreshTokenExpiresAt: null,
			lastError: 'oauth_token_store_not_configured',
		};
	}

	const config = options.config;
	const db = options.db;

	if (!bypassCache) {
		const cached = cache.get(config.accountId, nowMs);
		if (cached) {
			const freshEnough = cached.accessTokenExpiresAtMs - nowMs >= thresholdMs;
			const inFailureCooldown =
				cached.refreshCooldownUntilMs !== undefined &&
				nowMs < cached.refreshCooldownUntilMs &&
				nowMs < cached.accessTokenExpiresAtMs + TENCENT_TOKEN_GRACE_BUFFER_MS;
			if (freshEnough || inFailureCooldown) {
				return {
					ok: true,
					mode: 'managed',
					refreshed: false,
					accountId: config.accountId,
					accessToken: cached.accessToken,
					accessTokenExpiresAt: toIsoOrNull(cached.accessTokenExpiresAtMs),
					refreshTokenExpiresAt: toIsoOrNull(cached.refreshTokenExpiresAtMs),
					lastError: cached.lastError,
				};
			}
		}
	}

	let currentRow: DbTokenRow | null;
	try {
		currentRow = await readOrSeedTokenRow(db, config, nowMs);
	} catch (error) {
		const tableMissing = isPostgresUndefinedTableError(error);
		if (!tableMissing) {
			console.warn(
				'[tencent-oauth-token] Postgres token read failed',
				sanitizeTencentOAuthError(error instanceof Error ? error.message : 'db read error', [
					config.clientSecret,
					config.seedAccessToken,
					config.seedRefreshToken,
				]),
			);
		}
		if (allowStaticFallback && fallbackToken) {
			return buildStaticFallback(fallbackToken, config.accountId, { tableMissing });
		}
		return {
			ok: false,
			mode: 'managed',
			refreshed: false,
			accountId: config.accountId,
			accessTokenExpiresAt: null,
			refreshTokenExpiresAt: null,
			lastError: tableMissing ? 'oauth_token_table_missing' : 'oauth_token_store_read_failed',
			tableMissing,
		};
	}

	if (!currentRow) {
		if (allowStaticFallback && fallbackToken) {
			return buildStaticFallback(fallbackToken, config.accountId);
		}
		return {
			ok: false,
			mode: 'managed',
			refreshed: false,
			accountId: config.accountId,
			accessTokenExpiresAt: null,
			refreshTokenExpiresAt: null,
			lastError: 'oauth_token_row_missing',
		};
	}

	const needsRefresh = force || currentRow.accessTokenExpiresAtMs - nowMs < thresholdMs;
	if (!needsRefresh) {
		cache.set(config.accountId, currentRow, nowMs);
		return {
			ok: true,
			mode: 'managed',
			refreshed: false,
			accountId: currentRow.accountId,
			accessToken: currentRow.accessToken,
			accessTokenExpiresAt: toIsoOrNull(currentRow.accessTokenExpiresAtMs),
			refreshTokenExpiresAt: toIsoOrNull(currentRow.refreshTokenExpiresAtMs),
			lastError: currentRow.lastError,
		};
	}

	const lockOwner = (options.createLockOwner ?? defaultCreateLockOwner)();
	let lockedRow: DbTokenRow | null = null;
	try {
		const { rows } = await db.query(ACQUIRE_REFRESH_LOCK_SQL, [config.accountId, lockOwner]);
		lockedRow = parseDbTokenRow(rows[0]);
	} catch (error) {
		const sanitized = sanitizeTencentOAuthError(
			error instanceof Error ? error.message : 'lock acquisition failed',
			[config.clientSecret, currentRow.accessToken, currentRow.refreshToken],
		);
		console.warn('[tencent-oauth-token] failed to acquire refresh lock:', sanitized);
		if (allowStaleFallback && isUsableToken(currentRow, nowMs, options.staleAccessToken)) {
			cache.set(config.accountId, currentRow, nowMs, {
				refreshCooldownUntilMs: nowMs + TENCENT_TOKEN_MEMORY_CACHE_TTL_MS,
			});
			return {
				ok: true,
				mode: 'managed',
				refreshed: false,
				accountId: currentRow.accountId,
				accessToken: currentRow.accessToken,
				accessTokenExpiresAt: toIsoOrNull(currentRow.accessTokenExpiresAtMs),
				refreshTokenExpiresAt: toIsoOrNull(currentRow.refreshTokenExpiresAtMs),
				lastError: sanitized,
			};
		}
		return {
			ok: false,
			mode: 'managed',
			refreshed: false,
			accountId: currentRow.accountId,
			accessTokenExpiresAt: toIsoOrNull(currentRow.accessTokenExpiresAtMs),
			refreshTokenExpiresAt: toIsoOrNull(currentRow.refreshTokenExpiresAtMs),
			lastError: sanitized,
		};
	}

	// Lock winner path.
	if (lockedRow) {
		const checkNowMs = nowFn();
		const alreadyRotatedByPeer =
			(options.staleAccessToken !== undefined && lockedRow.accessToken !== options.staleAccessToken) ||
			(!force && lockedRow.accessTokenExpiresAtMs - checkNowMs >= thresholdMs);
		if (alreadyRotatedByPeer) {
			try {
				await db.query(RELEASE_REFRESH_LOCK_SQL, [config.accountId, lockOwner]);
			} catch {
				// Lease expires in 30s if release fails transiently.
			}
			cache.set(config.accountId, lockedRow, checkNowMs);
			return {
				ok: true,
				mode: 'managed',
				refreshed: false,
				accountId: lockedRow.accountId,
				accessToken: lockedRow.accessToken,
				accessTokenExpiresAt: toIsoOrNull(lockedRow.accessTokenExpiresAtMs),
				refreshTokenExpiresAt: toIsoOrNull(lockedRow.refreshTokenExpiresAtMs),
				lastError: lockedRow.lastError,
			};
		}

		const refreshResult = await requestTencentOAuthTokenRefresh(
			{
				clientId: config.clientId,
				clientSecret: config.clientSecret,
				refreshToken: lockedRow.refreshToken,
				existingAccessToken: lockedRow.accessToken,
				timeoutMs: options.timeoutMs,
				nowMs: checkNowMs,
			},
			options.fetchImpl ?? fetch,
		);

		if (refreshResult.ok) {
			const commitNowMs = nowFn();
			const accessExpiresIso = new Date(refreshResult.accessTokenExpiresAtMs).toISOString();
			const refreshExpiresIso = new Date(refreshResult.refreshTokenExpiresAtMs).toISOString();
			try {
				const { rows } = await db.query(COMMIT_REFRESHED_TOKENS_SQL, [
					config.accountId,
					lockOwner,
					refreshResult.accessToken,
					refreshResult.refreshToken,
					accessExpiresIso,
					refreshExpiresIso,
				]);
				const committed = parseDbTokenRow(rows[0]);
				if (committed) {
					cache.set(config.accountId, committed, commitNowMs);
					return {
						ok: true,
						mode: 'managed',
						refreshed: true,
						accountId: committed.accountId,
						accessToken: committed.accessToken,
						accessTokenExpiresAt: toIsoOrNull(committed.accessTokenExpiresAtMs),
						refreshTokenExpiresAt: toIsoOrNull(committed.refreshTokenExpiresAtMs),
						lastError: null,
					};
				}
				// Fence lost (lock expired during slow upstream call): honor authoritative DB row.
				const authoritative = await readTokenRow(db, config.accountId);
				if (authoritative) {
					cache.set(config.accountId, authoritative, commitNowMs);
					return {
						ok: true,
						mode: 'managed',
						refreshed: false,
						accountId: authoritative.accountId,
						accessToken: authoritative.accessToken,
						accessTokenExpiresAt: toIsoOrNull(authoritative.accessTokenExpiresAtMs),
						refreshTokenExpiresAt: toIsoOrNull(authoritative.refreshTokenExpiresAtMs),
						lastError: authoritative.lastError,
					};
				}
			} catch (error) {
				const sanitized = sanitizeTencentOAuthError(
					error instanceof Error ? error.message : 'failed to persist refreshed token',
					[
						config.clientSecret,
						lockedRow.refreshToken,
						refreshResult.accessToken,
						refreshResult.refreshToken,
					],
				);
				console.warn('[tencent-oauth-token] failed to persist refreshed tokens:', sanitized);
				return {
					ok: false,
					mode: 'managed',
					refreshed: false,
					accountId: lockedRow.accountId,
					accessTokenExpiresAt: toIsoOrNull(lockedRow.accessTokenExpiresAtMs),
					refreshTokenExpiresAt: toIsoOrNull(lockedRow.refreshTokenExpiresAtMs),
					lastError: sanitized,
				};
			}
		}

		// Refresh failed: persist sanitized error and release lock with owner fence.
		const sanitizedError = sanitizeTencentOAuthError(
			refreshResult.ok ? 'oauth token persistence lost lock ownership' : refreshResult.error,
			[config.clientSecret, lockedRow.accessToken, lockedRow.refreshToken],
		);
		try {
			await db.query(RECORD_REFRESH_ERROR_SQL, [config.accountId, lockOwner, sanitizedError]);
		} catch (error) {
			console.warn(
				'[tencent-oauth-token] failed to record refresh error:',
				sanitizeTencentOAuthError(error instanceof Error ? error.message : 'record error failed', [
					config.clientSecret,
					lockedRow.accessToken,
					lockedRow.refreshToken,
				]),
			);
		}
		console.warn(
			'[tencent-oauth-token] token refresh failed',
			JSON.stringify({ accountId: config.accountId, error: sanitizedError }),
		);

		const failNowMs = nowFn();
		if (allowStaleFallback && isUsableToken(lockedRow, failNowMs, options.staleAccessToken)) {
			cache.set(config.accountId, { ...lockedRow, lastError: sanitizedError }, failNowMs, {
				refreshCooldownUntilMs: failNowMs + TENCENT_TOKEN_MEMORY_CACHE_TTL_MS,
			});
			return {
				ok: true,
				mode: 'managed',
				refreshed: false,
				accountId: lockedRow.accountId,
				accessToken: lockedRow.accessToken,
				accessTokenExpiresAt: toIsoOrNull(lockedRow.accessTokenExpiresAtMs),
				refreshTokenExpiresAt: toIsoOrNull(lockedRow.refreshTokenExpiresAtMs),
				lastError: sanitizedError,
			};
		}

		return {
			ok: false,
			mode: 'managed',
			refreshed: false,
			accountId: lockedRow.accountId,
			accessTokenExpiresAt: toIsoOrNull(lockedRow.accessTokenExpiresAtMs),
			refreshTokenExpiresAt: toIsoOrNull(lockedRow.refreshTokenExpiresAtMs),
			lastError: sanitizedError,
		};
	}

	// Lock loser path: another replica currently holds the active refresh lease.
	const sleepFn = options.sleep ?? defaultSleep;
	const delays = options.loserRetryDelaysMs ?? TENCENT_TOKEN_LOSER_RETRY_DELAYS_MS;
	let latestRow = currentRow;

	for (const delayMs of delays) {
		await sleepFn(delayMs);
		try {
			const reRead = await readTokenRow(db, config.accountId);
			if (!reRead) continue;
			latestRow = reRead;
			const pollNowMs = nowFn();
			const tokenRotated =
				reRead.accessToken !== currentRow.accessToken ||
				(reRead.lastRefreshedAtMs !== null && reRead.lastRefreshedAtMs !== currentRow.lastRefreshedAtMs);
			const freshEnough = !force && reRead.accessTokenExpiresAtMs - pollNowMs >= thresholdMs;
			if (tokenRotated || freshEnough) {
				cache.set(config.accountId, reRead, pollNowMs);
				return {
					ok: true,
					mode: 'managed',
					refreshed: false,
					accountId: reRead.accountId,
					accessToken: reRead.accessToken,
					accessTokenExpiresAt: toIsoOrNull(reRead.accessTokenExpiresAtMs),
					refreshTokenExpiresAt: toIsoOrNull(reRead.refreshTokenExpiresAtMs),
					lastError: reRead.lastError,
				};
			}
			const lockReleased = reRead.refreshLockUntilMs === null || reRead.refreshLockUntilMs <= pollNowMs;
			if (lockReleased) {
				break;
			}
		} catch {
			// Keep bounded backoff loop resilient to transient read hiccups.
		}
	}

	const afterWaitNowMs = nowFn();
	const lockStillHeld = latestRow.refreshLockUntilMs !== null && latestRow.refreshLockUntilMs > afterWaitNowMs;
	if (allowStaleFallback && isUsableToken(latestRow, afterWaitNowMs, options.staleAccessToken)) {
		return {
			ok: true,
			mode: 'managed',
			refreshed: false,
			accountId: latestRow.accountId,
			accessToken: latestRow.accessToken,
			accessTokenExpiresAt: toIsoOrNull(latestRow.accessTokenExpiresAtMs),
			refreshTokenExpiresAt: toIsoOrNull(latestRow.refreshTokenExpiresAtMs),
			lastError: latestRow.lastError,
		};
	}

	return {
		ok: false,
		mode: 'managed',
		refreshed: false,
		accountId: latestRow.accountId,
		accessTokenExpiresAt: toIsoOrNull(latestRow.accessTokenExpiresAtMs),
		refreshTokenExpiresAt: toIsoOrNull(latestRow.refreshTokenExpiresAtMs),
		lastError: latestRow.lastError ?? (lockStillHeld ? 'refresh_in_progress' : 'oauth_token_refresh_failed'),
		busy: lockStillHeld,
	};
}
