import assert from 'node:assert/strict';
import test from 'node:test';
import type { Queryable } from '../db/rate-limit.ts';
import {
	authenticateTencentRefreshBearer,
	isTencentAccessTokenAuthError,
	MemoryTencentTokenCache,
	parseTencentOAuthManagedConfig,
	parseTencentTokenIssuedAtMs,
	requestTencentOAuthTokenRefresh,
	resolveTencentAccessToken,
	sanitizeTencentOAuthError,
	TENCENT_OAUTH_TOKEN_ENDPOINT,
	TENCENT_TOKEN_DEFAULT_TTL_SECONDS,
	TENCENT_TOKEN_GRACE_BUFFER_MS,
	TENCENT_TOKEN_LOCK_LEASE_SECONDS,
	TENCENT_TOKEN_MEMORY_CACHE_TTL_MS,
	TENCENT_TOKEN_PROACTIVE_REFRESH_SECONDS,
	type TencentOAuthManagedConfig,
} from './tencent-oauth-token.ts';

type MockTokenRow = {
	account_id: string;
	access_token: string;
	refresh_token: string;
	access_token_expires_at: Date;
	refresh_token_expires_at: Date;
	refresh_lock_owner: string | null;
	refresh_lock_until: Date | null;
	last_refreshed_at: Date | null;
	last_error: string | null;
	created_at: Date;
	updated_at: Date;
};

function createMockTokenDb(options: { now: () => number; initialRows?: MockTokenRow[] }) {
	const rows = new Map<string, MockTokenRow>();
	for (const row of options.initialRows ?? []) {
		rows.set(row.account_id, { ...row });
	}
	const queries: Array<{ sql: string; values: unknown[] }> = [];

	const db: Queryable = {
		query: async (sql: string, values: unknown[] = []) => {
			queries.push({ sql, values });
			const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();
			const nowMs = options.now();

			if (normalized.startsWith('select account_id, access_token')) {
				const accountId = String(values[0] ?? '');
				const existing = rows.get(accountId);
				return { rows: existing ? [{ ...existing }] : [] };
			}

			if (normalized.startsWith('insert into tencent_ads_oauth_tokens')) {
				const accountId = String(values[0] ?? '');
				if (!rows.has(accountId)) {
					rows.set(accountId, {
						account_id: accountId,
						access_token: String(values[1] ?? ''),
						refresh_token: String(values[2] ?? ''),
						access_token_expires_at: new Date(String(values[3] ?? '')),
						refresh_token_expires_at: new Date(String(values[4] ?? '')),
						refresh_lock_owner: null,
						refresh_lock_until: null,
						last_refreshed_at: null,
						last_error: null,
						created_at: new Date(nowMs),
						updated_at: new Date(nowMs),
					});
				}
				return { rows: [] };
			}

			if (normalized.startsWith('update tencent_ads_oauth_tokens set refresh_lock_owner = $2')) {
				const accountId = String(values[0] ?? '');
				const owner = String(values[1] ?? '');
				const existing = rows.get(accountId);
				if (
					existing &&
					(existing.refresh_lock_until === null || existing.refresh_lock_until.getTime() < nowMs)
				) {
					existing.refresh_lock_owner = owner;
					existing.refresh_lock_until = new Date(nowMs + TENCENT_TOKEN_LOCK_LEASE_SECONDS * 1000);
					existing.updated_at = new Date(nowMs);
					return { rows: [{ ...existing }] };
				}
				return { rows: [] };
			}

			if (normalized.startsWith('update tencent_ads_oauth_tokens set access_token = $3')) {
				const accountId = String(values[0] ?? '');
				const owner = String(values[1] ?? '');
				const existing = rows.get(accountId);
				if (existing && existing.refresh_lock_owner === owner) {
					existing.access_token = String(values[2] ?? '');
					existing.refresh_token = String(values[3] ?? '');
					existing.access_token_expires_at = new Date(String(values[4] ?? ''));
					existing.refresh_token_expires_at = new Date(String(values[5] ?? ''));
					existing.refresh_lock_owner = null;
					existing.refresh_lock_until = null;
					existing.last_refreshed_at = new Date(nowMs);
					existing.last_error = null;
					existing.updated_at = new Date(nowMs);
					return { rows: [{ ...existing }] };
				}
				return { rows: [] };
			}

			if (normalized.includes('last_error = $3')) {
				const accountId = String(values[0] ?? '');
				const owner = String(values[1] ?? '');
				const existing = rows.get(accountId);
				if (existing && existing.refresh_lock_owner === owner) {
					existing.refresh_lock_owner = null;
					existing.refresh_lock_until = null;
					existing.last_error = typeof values[2] === 'string' ? values[2] : null;
					existing.updated_at = new Date(nowMs);
				}
				return { rows: [] };
			}

			if (normalized.includes('set refresh_lock_owner = null, refresh_lock_until = null')) {
				const accountId = String(values[0] ?? '');
				const owner = String(values[1] ?? '');
				const existing = rows.get(accountId);
				if (existing && existing.refresh_lock_owner === owner) {
					existing.refresh_lock_owner = null;
					existing.refresh_lock_until = null;
					existing.updated_at = new Date(nowMs);
				}
				return { rows: [] };
			}

			return { rows: [] };
		},
	};

	return { db, rows, queries };
}

const SAMPLE_CONFIG: TencentOAuthManagedConfig = {
	accountId: '97952545',
	clientId: '1112048379',
	clientSecret: 'test-client-secret-value-xyz',
	seedAccessToken: 'seed-access-token-abc',
	seedRefreshToken: 'seed-refresh-token-def',
	tokenIssuedAtMs: Date.parse('2026-12-01T00:00:00.000Z'),
};

test('parseTencentOAuthManagedConfig enforces CN scope and validates required OAuth env vars and ISO 8601 issued_at', () => {
	assert.equal(parseTencentTokenIssuedAtMs('2026-12-29T08:50:00Z'), Date.parse('2026-12-29T08:50:00Z'));
	assert.equal(parseTencentTokenIssuedAtMs('not-a-timestamp'), undefined);
	assert.equal(parseTencentTokenIssuedAtMs('1766900000'), undefined);

	const baseEnv = {
		NEXT_PUBLIC_APP_URL: 'https://sealos.cn',
		TENCENT_ADS_ACCOUNT_ID: '97952545',
		TENCENT_ADS_CLIENT_ID: '1112048379',
		TENCENT_ADS_CLIENT_SECRET: 'secret-1',
		TENCENT_ADS_ACCESS_TOKEN: 'access-1',
		TENCENT_ADS_REFRESH_TOKEN: 'refresh-1',
		TENCENT_ADS_TOKEN_ISSUED_AT: '2026-12-29T08:50:00Z',
	};
	const parsed = parseTencentOAuthManagedConfig(baseEnv);
	assert.deepEqual(parsed, {
		accountId: '97952545',
		clientId: '1112048379',
		clientSecret: 'secret-1',
		seedAccessToken: 'access-1',
		seedRefreshToken: 'refresh-1',
		tokenIssuedAtMs: Date.parse('2026-12-29T08:50:00Z'),
	});

	assert.equal(parseTencentOAuthManagedConfig({ ...baseEnv, NEXT_PUBLIC_APP_URL: 'https://sealos.io' }), null);
	assert.equal(parseTencentOAuthManagedConfig({ ...baseEnv, TENCENT_ADS_CONVERSION_ENABLED: '0' }), null);
	assert.equal(parseTencentOAuthManagedConfig({ ...baseEnv, TENCENT_ADS_REFRESH_TOKEN: '' }), null);
	assert.equal(parseTencentOAuthManagedConfig({ ...baseEnv, TENCENT_ADS_CLIENT_SECRET: '' }), null);
	assert.equal(parseTencentOAuthManagedConfig({ ...baseEnv, TENCENT_ADS_CLIENT_ID: '' }), null);
});

test('isTencentAccessTokenAuthError matches only official v3.0 access_token expired/invalid codes (11000, 11002)', () => {
	assert.equal(isTencentAccessTokenAuthError(11000), true);
	assert.equal(isTencentAccessTokenAuthError(11002), true);
	// 11016/11017/11018 are rate-limit errors, NOT token errors.
	assert.equal(isTencentAccessTokenAuthError(11016), false);
	assert.equal(isTencentAccessTokenAuthError(11017), false);
	assert.equal(isTencentAccessTokenAuthError(11018), false);
	assert.equal(isTencentAccessTokenAuthError(11001), false);
	assert.equal(isTencentAccessTokenAuthError(30001), false);
	assert.equal(isTencentAccessTokenAuthError(0), false);
	assert.equal(isTencentAccessTokenAuthError(undefined), false);
});

test('cold-start seed uses ON CONFLICT DO NOTHING with issued_at + 30d and restarts never overwrite newer rotated DB tokens', async () => {
	let nowMs = Date.parse('2026-12-05T00:00:00.000Z');
	const { db, rows, queries } = createMockTokenDb({ now: () => nowMs });

	const first = await resolveTencentAccessToken({
		db,
		config: SAMPLE_CONFIG,
		cache: new MemoryTencentTokenCache(),
		now: () => nowMs,
	});
	assert.equal(first.ok, true);
	assert.equal(first.mode, 'managed');
	assert.equal(first.refreshed, false);
	assert.equal(first.accessToken, SAMPLE_CONFIG.seedAccessToken);

	const expectedExpiryIso = new Date(
		(SAMPLE_CONFIG.tokenIssuedAtMs ?? nowMs) + TENCENT_TOKEN_DEFAULT_TTL_SECONDS * 1000,
	).toISOString();
	assert.equal(first.accessTokenExpiresAt, expectedExpiryIso);
	assert.equal(first.refreshTokenExpiresAt, expectedExpiryIso);
	assert.ok(queries.some((q) => q.sql.toLowerCase().includes('on conflict (account_id) do nothing')));

	// Simulate token rotation already stored in DB before a fresh pod restarts with stale env seed vars.
	const rotatedRow = rows.get(SAMPLE_CONFIG.accountId);
	assert.ok(rotatedRow);
	rotatedRow.access_token = 'newer-rotated-access-token-v2';
	rotatedRow.refresh_token = 'newer-rotated-refresh-token-v2';
	rotatedRow.access_token_expires_at = new Date(nowMs + 28 * 24 * 60 * 60 * 1000);
	rotatedRow.refresh_token_expires_at = new Date(nowMs + 28 * 24 * 60 * 60 * 1000);

	const afterPodRestart = await resolveTencentAccessToken({
		db,
		config: SAMPLE_CONFIG,
		cache: new MemoryTencentTokenCache(), // fresh empty memory cache after pod restart
		now: () => nowMs,
	});
	assert.equal(afterPodRestart.ok, true);
	assert.equal(afterPodRestart.accessToken, 'newer-rotated-access-token-v2');
	assert.equal(rows.get(SAMPLE_CONFIG.accountId)?.access_token, 'newer-rotated-access-token-v2');
	assert.equal(rows.get(SAMPLE_CONFIG.accountId)?.refresh_token, 'newer-rotated-refresh-token-v2');

	// Simulate cold-start race where SELECT misses, INSERT hits ON CONFLICT DO NOTHING, and follow-up SELECT reads peer's newer row.
	let selectCount = 0;
	const racingDb: Queryable = {
		query: async (sql: string) => {
			const normalized = sql.toLowerCase();
			if (normalized.includes('select account_id')) {
				selectCount += 1;
				if (selectCount === 1) return { rows: [] };
				return {
					rows: [
						{
							account_id: SAMPLE_CONFIG.accountId,
							access_token: 'peer-seeded-newer-token',
							refresh_token: 'peer-seeded-newer-refresh',
							access_token_expires_at: new Date(nowMs + 25 * 24 * 60 * 60 * 1000),
							refresh_token_expires_at: new Date(nowMs + 25 * 24 * 60 * 60 * 1000),
							refresh_lock_owner: null,
							refresh_lock_until: null,
							last_refreshed_at: null,
							last_error: null,
						},
					],
				};
			}
			return { rows: [] };
		},
	};
	const raced = await resolveTencentAccessToken({
		db: racingDb,
		config: SAMPLE_CONFIG,
		cache: new MemoryTencentTokenCache(),
		now: () => nowMs,
	});
	assert.equal(raced.ok, true);
	assert.equal(raced.accessToken, 'peer-seeded-newer-token');
	assert.equal(selectCount, 2);

	// When tokenIssuedAtMs is omitted, initial expiry defaults to now + 30 days.
	nowMs = Date.parse('2026-12-29T08:50:00.000Z');
	const { db: defaultExpiryDb } = createMockTokenDb({ now: () => nowMs });
	const noIssuedAtConfig: TencentOAuthManagedConfig = {
		accountId: '97952545',
		clientId: '1112048379',
		clientSecret: 'test-client-secret-value-xyz',
		seedAccessToken: 'seed-access-token-abc',
		seedRefreshToken: 'seed-refresh-token-def',
	};
	const defaulted = await resolveTencentAccessToken({
		db: defaultExpiryDb,
		config: noIssuedAtConfig,
		cache: new MemoryTencentTokenCache(),
		now: () => nowMs,
	});
	assert.equal(
		defaulted.accessTokenExpiresAt,
		new Date(nowMs + TENCENT_TOKEN_DEFAULT_TTL_SECONDS * 1000).toISOString(),
	);
});

test('60-second memory cache avoids repeated Postgres reads and expires cleanly after 60 seconds', async () => {
	let nowMs = Date.parse('2026-12-10T00:00:00.000Z');
	const { db, queries } = createMockTokenDb({
		now: () => nowMs,
		initialRows: [
			{
				account_id: SAMPLE_CONFIG.accountId,
				access_token: 'cached-token-v1',
				refresh_token: 'cached-refresh-v1',
				access_token_expires_at: new Date(nowMs + 20 * 24 * 60 * 60 * 1000),
				refresh_token_expires_at: new Date(nowMs + 20 * 24 * 60 * 60 * 1000),
				refresh_lock_owner: null,
				refresh_lock_until: null,
				last_refreshed_at: null,
				last_error: null,
				created_at: new Date(nowMs),
				updated_at: new Date(nowMs),
			},
		],
	});
	const cache = new MemoryTencentTokenCache();

	const first = await resolveTencentAccessToken({ db, config: SAMPLE_CONFIG, cache, now: () => nowMs });
	assert.equal(first.accessToken, 'cached-token-v1');
	assert.equal(queries.length, 1);

	// Within 60s -> memory cache hit, zero DB queries.
	nowMs += 30_000;
	const second = await resolveTencentAccessToken({ db, config: SAMPLE_CONFIG, cache, now: () => nowMs });
	assert.equal(second.accessToken, 'cached-token-v1');
	assert.equal(queries.length, 1);

	// After 60s -> cache expired, re-reads DB.
	nowMs += TENCENT_TOKEN_MEMORY_CACHE_TTL_MS;
	const third = await resolveTencentAccessToken({ db, config: SAMPLE_CONFIG, cache, now: () => nowMs });
	assert.equal(third.accessToken, 'cached-token-v1');
	assert.equal(queries.length, 2);
});

test('proactive refresh within 5-day threshold rotates both tokens with refresh_lock_owner SQL fence', async () => {
	const nowMs = Date.parse('2026-12-27T00:00:00.000Z');
	const { db, rows, queries } = createMockTokenDb({
		now: () => nowMs,
		initialRows: [
			{
				account_id: SAMPLE_CONFIG.accountId,
				access_token: 'expiring-access-token',
				refresh_token: 'expiring-refresh-token',
				access_token_expires_at: new Date(nowMs + (TENCENT_TOKEN_PROACTIVE_REFRESH_SECONDS - 3600) * 1000),
				refresh_token_expires_at: new Date(nowMs + 4 * 24 * 60 * 60 * 1000),
				refresh_lock_owner: null,
				refresh_lock_until: null,
				last_refreshed_at: null,
				last_error: 'previous transient error',
				created_at: new Date(nowMs - 26 * 24 * 60 * 60 * 1000),
				updated_at: new Date(nowMs - 26 * 24 * 60 * 60 * 1000),
			},
		],
	});

	let capturedOAuthUrl = '';
	const cache = new MemoryTencentTokenCache();
	const result = await resolveTencentAccessToken({
		db,
		config: SAMPLE_CONFIG,
		cache,
		now: () => nowMs,
		createLockOwner: () => 'owner-pod-1',
		fetchImpl: async (input) => {
			capturedOAuthUrl = String(input);
			return new Response(
				JSON.stringify({
					code: 0,
					message: '',
					data: {
						access_token: 'rotated-access-token-v2',
						refresh_token: 'rotated-refresh-token-v2',
						access_token_expires_in: 2_592_000,
						refresh_token_expires_in: 2_592_000,
					},
				}),
				{ status: 200 },
			);
		},
	});

	assert.equal(result.ok, true);
	assert.equal(result.refreshed, true);
	assert.equal(result.accessToken, 'rotated-access-token-v2');
	assert.equal(result.lastError, null);
	assert.equal(result.accessTokenExpiresAt, new Date(nowMs + 2_592_000 * 1000).toISOString());

	const parsedUrl = new URL(capturedOAuthUrl);
	assert.equal(parsedUrl.origin + parsedUrl.pathname, TENCENT_OAUTH_TOKEN_ENDPOINT);
	assert.equal(parsedUrl.searchParams.get('client_id'), SAMPLE_CONFIG.clientId);
	assert.equal(parsedUrl.searchParams.get('client_secret'), SAMPLE_CONFIG.clientSecret);
	assert.equal(parsedUrl.searchParams.get('grant_type'), 'refresh_token');
	assert.equal(parsedUrl.searchParams.get('refresh_token'), 'expiring-refresh-token');

	const saved = rows.get(SAMPLE_CONFIG.accountId);
	assert.equal(saved?.access_token, 'rotated-access-token-v2');
	assert.equal(saved?.refresh_token, 'rotated-refresh-token-v2');
	assert.equal(saved?.refresh_lock_owner, null);
	assert.equal(saved?.refresh_lock_until, null);
	assert.equal(saved?.last_error, null);
	assert.ok(saved?.last_refreshed_at instanceof Date);

	const commitQuery = queries.find((q) => q.sql.toLowerCase().includes('set access_token = $3'));
	assert.ok(commitQuery?.sql.toLowerCase().includes('where account_id = $1'));
	assert.ok(commitQuery?.sql.toLowerCase().includes('and refresh_lock_owner = $2'));
	assert.equal(commitQuery?.values[1], 'owner-pod-1');
});

test('multi-replica lock contention lets loser pick up rotated token, falls back when still valid, and allows expired 30s lock takeover', async () => {
	let nowMs = Date.parse('2026-12-27T00:00:00.000Z');
	const { db, rows } = createMockTokenDb({
		now: () => nowMs,
		initialRows: [
			{
				account_id: SAMPLE_CONFIG.accountId,
				access_token: 'token-v1',
				refresh_token: 'refresh-v1',
				access_token_expires_at: new Date(nowMs + 2 * 24 * 60 * 60 * 1000),
				refresh_token_expires_at: new Date(nowMs + 2 * 24 * 60 * 60 * 1000),
				refresh_lock_owner: 'pod-winner',
				refresh_lock_until: new Date(nowMs + 25_000),
				last_refreshed_at: null,
				last_error: null,
				created_at: new Date(nowMs),
				updated_at: new Date(nowMs),
			},
		],
	});

	// 1. Lock loser backs off and picks up newly rotated token written by winner during backoff.
	let sleepCalls = 0;
	let oauthCalls = 0;
	const loserPickedUp = await resolveTencentAccessToken({
		db,
		config: SAMPLE_CONFIG,
		cache: new MemoryTencentTokenCache(),
		now: () => nowMs,
		loserRetryDelaysMs: [10, 20],
		sleep: async () => {
			sleepCalls += 1;
			if (sleepCalls === 1) {
				const row = rows.get(SAMPLE_CONFIG.accountId);
				assert.ok(row);
				row.access_token = 'token-v2-by-winner';
				row.refresh_token = 'refresh-v2-by-winner';
				row.access_token_expires_at = new Date(nowMs + 30 * 24 * 60 * 60 * 1000);
				row.refresh_lock_owner = null;
				row.refresh_lock_until = null;
				row.last_refreshed_at = new Date(nowMs);
			}
		},
		fetchImpl: async () => {
			oauthCalls += 1;
			throw new Error('loser must not call oauth endpoint');
		},
	});
	assert.equal(loserPickedUp.ok, true);
	assert.equal(loserPickedUp.refreshed, false);
	assert.equal(loserPickedUp.accessToken, 'token-v2-by-winner');
	assert.equal(oauthCalls, 0);

	// 2. Lock still held while existing token is within Tencent's 10-minute grace window -> non-blocking fallback.
	const rowForGrace = rows.get(SAMPLE_CONFIG.accountId);
	assert.ok(rowForGrace);
	rowForGrace.access_token = 'grace-window-token';
	rowForGrace.access_token_expires_at = new Date(nowMs - TENCENT_TOKEN_GRACE_BUFFER_MS + 60_000);
	rowForGrace.refresh_lock_owner = 'slow-winner';
	rowForGrace.refresh_lock_until = new Date(nowMs + 25_000);

	const graceFallback = await resolveTencentAccessToken({
		db,
		config: SAMPLE_CONFIG,
		cache: new MemoryTencentTokenCache(),
		now: () => nowMs,
		loserRetryDelaysMs: [5],
		sleep: async () => {},
		fetchImpl: async () => {
			oauthCalls += 1;
			throw new Error('loser must not call oauth endpoint');
		},
	});
	assert.equal(graceFallback.ok, true);
	assert.equal(graceFallback.accessToken, 'grace-window-token');
	assert.equal(oauthCalls, 0);

	// 3. After 30s lock lease expires, another replica takes over lock and completes rotation.
	nowMs += (TENCENT_TOKEN_LOCK_LEASE_SECONDS + 1) * 1000;
	const takeover = await resolveTencentAccessToken({
		db,
		config: SAMPLE_CONFIG,
		cache: new MemoryTencentTokenCache(),
		now: () => nowMs,
		createLockOwner: () => 'pod-takeover',
		fetchImpl: async () =>
			new Response(
				JSON.stringify({
					code: 0,
					data: {
						access_token: 'token-after-takeover',
						refresh_token: 'refresh-after-takeover',
						access_token_expires_in: 2_592_000,
						refresh_token_expires_in: 2_592_000,
					},
				}),
				{ status: 200 },
			),
	});
	assert.equal(takeover.ok, true);
	assert.equal(takeover.refreshed, true);
	assert.equal(takeover.accessToken, 'token-after-takeover');
	assert.equal(rows.get(SAMPLE_CONFIG.accountId)?.refresh_lock_owner, null);
});

test('OAuth refresh validates expires_in, handles failures with strict secret redaction, and preserves owner fence', async () => {
	const secrets = ['my-client-secret-999', 'my-refresh-token-888', 'my-access-token-777'];
	const scrubbed = sanitizeTencentOAuthError(
		'GET https://api.e.qq.com/oauth/token?client_secret=my-client-secret-999&refresh_token=my-refresh-token-888 failed: access_token=my-access-token-777',
		secrets,
	);
	assert.equal(scrubbed.includes('my-client-secret-999'), false);
	assert.equal(scrubbed.includes('my-refresh-token-888'), false);
	assert.equal(scrubbed.includes('my-access-token-777'), false);
	assert.ok(scrubbed.includes('?[REDACTED]'));

	// Omitted expires_in falls back to 30 days; invalid (<=0 / NaN / string) expires_in is rejected.
	const nowMs = Date.parse('2026-12-29T00:00:00.000Z');
	const omittedExpiry = await requestTencentOAuthTokenRefresh(
		{
			clientId: '1112048379',
			clientSecret: 'my-client-secret-999',
			refreshToken: 'my-refresh-token-888',
			nowMs,
		},
		async () =>
			new Response(
				JSON.stringify({
					code: 0,
					data: {
						access_token: 'new-access-ok',
						refresh_token: 'new-refresh-ok',
					},
				}),
				{ status: 200 },
			),
	);
	assert.equal(omittedExpiry.ok, true);
	if (omittedExpiry.ok) {
		assert.equal(omittedExpiry.accessTokenExpiresAtMs, nowMs + TENCENT_TOKEN_DEFAULT_TTL_SECONDS * 1000);
		assert.equal(omittedExpiry.refreshTokenExpiresAtMs, nowMs + TENCENT_TOKEN_DEFAULT_TTL_SECONDS * 1000);
	}

	const invalidExpiry = await requestTencentOAuthTokenRefresh(
		{
			clientId: '1112048379',
			clientSecret: 'my-client-secret-999',
			refreshToken: 'my-refresh-token-888',
			nowMs,
		},
		async () =>
			new Response(
				JSON.stringify({
					code: 0,
					data: {
						access_token: 'new-access-ok',
						refresh_token: 'new-refresh-ok',
						access_token_expires_in: -10,
					},
				}),
				{ status: 200 },
			),
	);
	assert.equal(invalidExpiry.ok, false);

	// Failure persists sanitized last_error and releases lock without leaking secrets.
	const { db, rows } = createMockTokenDb({
		now: () => nowMs,
		initialRows: [
			{
				account_id: SAMPLE_CONFIG.accountId,
				access_token: 'my-access-token-777',
				refresh_token: 'my-refresh-token-888',
				access_token_expires_at: new Date(nowMs + 2 * 24 * 60 * 60 * 1000),
				refresh_token_expires_at: new Date(nowMs + 2 * 24 * 60 * 60 * 1000),
				refresh_lock_owner: null,
				refresh_lock_until: null,
				last_refreshed_at: null,
				last_error: null,
				created_at: new Date(nowMs),
				updated_at: new Date(nowMs),
			},
		],
	});

	const origWarn = console.warn;
	const warnLogs: string[] = [];
	console.warn = (...args: unknown[]) => {
		warnLogs.push(args.map((item) => String(item)).join(' '));
	};
	try {
		const failed = await resolveTencentAccessToken({
			db,
			config: {
				...SAMPLE_CONFIG,
				clientSecret: 'my-client-secret-999',
				seedAccessToken: 'my-access-token-777',
				seedRefreshToken: 'my-refresh-token-888',
			},
			allowStaleFallback: false,
			cache: new MemoryTencentTokenCache(),
			now: () => nowMs,
			fetchImpl: async () =>
				new Response(
					JSON.stringify({
						code: 11012,
						message:
							'Refresh token my-refresh-token-888 expired for https://api.e.qq.com/oauth/token?client_secret=my-client-secret-999',
					}),
					{ status: 200 },
				),
		});
		assert.equal(failed.ok, false);
		assert.equal(failed.lastError?.includes('my-client-secret-999'), false);
		assert.equal(failed.lastError?.includes('my-refresh-token-888'), false);
		assert.equal(failed.lastError?.includes('my-access-token-777'), false);
		const savedRow = rows.get(SAMPLE_CONFIG.accountId);
		assert.equal(savedRow?.refresh_lock_owner, null);
		assert.equal(savedRow?.refresh_lock_until, null);
		assert.ok(savedRow?.last_error?.includes('11012'));
		assert.equal(savedRow?.last_error?.includes('my-client-secret-999'), false);
		assert.equal(savedRow?.last_error?.includes('my-refresh-token-888'), false);
		const combinedLogs = warnLogs.join('\n');
		assert.equal(combinedLogs.includes('my-client-secret-999'), false);
		assert.equal(combinedLogs.includes('my-refresh-token-888'), false);
		assert.equal(combinedLogs.includes('my-access-token-777'), false);
	} finally {
		console.warn = origWarn;
	}
});

test('fallback to static TENCENT_ADS_ACCESS_TOKEN works cleanly when DB, OAuth config, or table (42P01) is missing', async () => {
	const noDb = await resolveTencentAccessToken({
		db: null,
		config: SAMPLE_CONFIG,
		staticAccessToken: 'static-fallback-token',
	});
	assert.equal(noDb.ok, true);
	assert.equal(noDb.mode, 'static');
	assert.equal(noDb.accessToken, 'static-fallback-token');

	const noOAuthConfig = await resolveTencentAccessToken({
		db: { query: async () => ({ rows: [] }) },
		config: null,
		staticAccessToken: 'static-fallback-token',
	});
	assert.equal(noOAuthConfig.ok, true);
	assert.equal(noOAuthConfig.mode, 'static');
	assert.equal(noOAuthConfig.accessToken, 'static-fallback-token');

	const missingTableDb: Queryable = {
		query: async () => {
			const err = new Error('relation "tencent_ads_oauth_tokens" does not exist') as Error & { code?: string };
			err.code = '42P01';
			throw err;
		},
	};
	const missingTable = await resolveTencentAccessToken({
		db: missingTableDb,
		config: SAMPLE_CONFIG,
		staticAccessToken: 'static-fallback-token',
		cache: new MemoryTencentTokenCache(),
	});
	assert.equal(missingTable.ok, true);
	assert.equal(missingTable.mode, 'static');
	assert.equal(missingTable.tableMissing, true);
	assert.equal(missingTable.accessToken, 'static-fallback-token');
});

test('authenticateTencentRefreshBearer uses timing-safe comparison and fails closed when secret is unset', () => {
	assert.deepEqual(authenticateTencentRefreshBearer('Bearer anything', undefined), { ok: false, status: 503 });
	assert.deepEqual(authenticateTencentRefreshBearer('Bearer anything', '   '), { ok: false, status: 503 });
	assert.deepEqual(authenticateTencentRefreshBearer(null, 'super-secret-refresh-key'), { ok: false, status: 401 });
	assert.deepEqual(authenticateTencentRefreshBearer('Bearer wrong', 'super-secret-refresh-key'), {
		ok: false,
		status: 401,
	});
	assert.deepEqual(authenticateTencentRefreshBearer('Basic super-secret-refresh-key', 'super-secret-refresh-key'), {
		ok: false,
		status: 401,
	});
	assert.deepEqual(authenticateTencentRefreshBearer('Bearer super-secret-refresh-key', 'super-secret-refresh-key'), {
		ok: true,
	});
});
