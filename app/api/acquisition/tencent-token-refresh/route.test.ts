import assert from 'node:assert/strict';
import test from 'node:test';
import type { Queryable } from '../../../../libs/db/rate-limit.ts';
import {
	MemoryTencentTokenCache,
	TENCENT_TOKEN_ENDPOINT_REFRESH_SECONDS,
	TENCENT_TOKEN_LOCK_LEASE_SECONDS,
} from '../../../../libs/utils/tencent-oauth-token.ts';
import { handleTencentTokenRefreshRequest } from './route.ts';

type TokenRow = {
	account_id: string;
	access_token: string;
	refresh_token: string;
	access_token_expires_at: Date;
	refresh_token_expires_at: Date;
	refresh_lock_owner: string | null;
	refresh_lock_until: Date | null;
	last_refreshed_at: Date | null;
	last_error: string | null;
};

const BASE_ENV: Record<string, string | undefined> = {
	NEXT_PUBLIC_APP_URL: 'https://sealos.cn',
	TENCENT_ADS_ACCOUNT_ID: '97952545',
	TENCENT_ADS_CLIENT_ID: '1112048379',
	TENCENT_ADS_CLIENT_SECRET: 'plaintext-client-secret-do-not-leak',
	TENCENT_ADS_ACCESS_TOKEN: 'plaintext-access-token-do-not-leak',
	TENCENT_ADS_REFRESH_TOKEN: 'plaintext-refresh-token-do-not-leak',
	TENCENT_ADS_TOKEN_ISSUED_AT: '2026-12-01T00:00:00Z',
	TENCENT_ADS_TOKEN_REFRESH_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
};

function createRefreshRequest(options: { auth?: string | null; body?: string } = {}): Request {
	const headers: Record<string, string> = {
		'content-type': 'application/json',
	};
	if (options.auth !== null) {
		headers['authorization'] = options.auth ?? `Bearer ${BASE_ENV['TENCENT_ADS_TOKEN_REFRESH_SECRET']}`;
	}
	return new Request('https://sealos.cn/api/acquisition/tencent-token-refresh', {
		method: 'POST',
		headers,
		body: options.body ?? '',
	});
}

function createTokenDb(now: () => number, initial?: TokenRow) {
	const rows = new Map<string, TokenRow>();
	if (initial) rows.set(initial.account_id, { ...initial });
	const db: Queryable = {
		query: async (sql: string, values: unknown[] = []) => {
			const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();
			const nowMs = now();
			if (normalized.startsWith('select account_id')) {
				const row = rows.get(String(values[0] ?? ''));
				return { rows: row ? [{ ...row }] : [] };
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
					});
				}
				return { rows: [] };
			}
			if (normalized.startsWith('update tencent_ads_oauth_tokens set refresh_lock_owner = $2')) {
				const row = rows.get(String(values[0] ?? ''));
				if (row && (row.refresh_lock_until === null || row.refresh_lock_until.getTime() < nowMs)) {
					row.refresh_lock_owner = String(values[1] ?? '');
					row.refresh_lock_until = new Date(nowMs + TENCENT_TOKEN_LOCK_LEASE_SECONDS * 1000);
					return { rows: [{ ...row }] };
				}
				return { rows: [] };
			}
			if (normalized.startsWith('update tencent_ads_oauth_tokens set access_token = $3')) {
				const row = rows.get(String(values[0] ?? ''));
				if (row && row.refresh_lock_owner === String(values[1] ?? '')) {
					row.access_token = String(values[2] ?? '');
					row.refresh_token = String(values[3] ?? '');
					row.access_token_expires_at = new Date(String(values[4] ?? ''));
					row.refresh_token_expires_at = new Date(String(values[5] ?? ''));
					row.refresh_lock_owner = null;
					row.refresh_lock_until = null;
					row.last_refreshed_at = new Date(nowMs);
					row.last_error = null;
					return { rows: [{ ...row }] };
				}
				return { rows: [] };
			}
			if (normalized.includes('last_error = $3')) {
				const row = rows.get(String(values[0] ?? ''));
				if (row && row.refresh_lock_owner === String(values[1] ?? '')) {
					row.refresh_lock_owner = null;
					row.refresh_lock_until = null;
					row.last_error = typeof values[2] === 'string' ? values[2] : null;
				}
				return { rows: [] };
			}
			return { rows: [] };
		},
	};
	return { db, rows };
}

test('tencent-token-refresh returns 404 no-store on non-CN / overseas deployments', async () => {
	for (const env of [
		{ ...BASE_ENV, NEXT_PUBLIC_APP_URL: 'https://sealos.io' },
		{ ...BASE_ENV, NEXT_PUBLIC_APP_URL: 'https://cloud.sealos.app' },
		{ ...BASE_ENV, TENCENT_ADS_CONVERSION_ENABLED: '0' },
	]) {
		const res = await handleTencentTokenRefreshRequest(createRefreshRequest(), {
			env,
			getPool: () => null,
		});
		assert.equal(res.status, 404);
		assert.equal(res.headers.get('cache-control'), 'no-store');
	}
});

test('tencent-token-refresh enforces fail-closed Bearer auth (503 unset, 401 invalid) and validates JSON body', async () => {
	const unsetRes = await handleTencentTokenRefreshRequest(createRefreshRequest(), {
		env: { ...BASE_ENV, TENCENT_ADS_TOKEN_REFRESH_SECRET: '' },
		getPool: () => null,
	});
	assert.equal(unsetRes.status, 503);
	assert.equal(unsetRes.headers.get('cache-control'), 'no-store');

	const missingHeader = await handleTencentTokenRefreshRequest(createRefreshRequest({ auth: null }), {
		env: BASE_ENV,
		getPool: () => null,
	});
	assert.equal(missingHeader.status, 401);

	const wrongSecret = await handleTencentTokenRefreshRequest(createRefreshRequest({ auth: 'Bearer wrong-token' }), {
		env: BASE_ENV,
		getPool: () => null,
	});
	assert.equal(wrongSecret.status, 401);

	const badJson = await handleTencentTokenRefreshRequest(createRefreshRequest({ body: '{invalid' }), {
		env: BASE_ENV,
		getPool: () => null,
	});
	assert.equal(badJson.status, 400);

	const nonBooleanForce = await handleTencentTokenRefreshRequest(
		createRefreshRequest({ body: JSON.stringify({ force: 'yes' }) }),
		{
			env: BASE_ENV,
			getPool: () => null,
		},
	);
	assert.equal(nonBooleanForce.status, 400);
});

test('tencent-token-refresh honors 10-day threshold vs force:true and never leaks tokens or client_secret in response or logs', async () => {
	let nowMs = Date.parse('2026-12-15T00:00:00.000Z');
	const { db, rows } = createTokenDb(() => nowMs, {
		account_id: '97952545',
		access_token: 'plaintext-access-token-do-not-leak',
		refresh_token: 'plaintext-refresh-token-do-not-leak',
		access_token_expires_at: new Date(nowMs + 15 * 24 * 60 * 60 * 1000),
		refresh_token_expires_at: new Date(nowMs + 15 * 24 * 60 * 60 * 1000),
		refresh_lock_owner: null,
		refresh_lock_until: null,
		last_refreshed_at: null,
		last_error: null,
	});

	let oauthCalls = 0;
	const newAccessToken = 'rotated-secret-access-token-v2';
	const newRefreshToken = 'rotated-secret-refresh-token-v2';

	// 1. 15 days left (> 10-day threshold) with default force=false -> skips OAuth call, returns ok:true, refreshed:false.
	const skipRes = await handleTencentTokenRefreshRequest(createRefreshRequest(), {
		env: BASE_ENV,
		getPool: () => db,
		tokenCache: new MemoryTencentTokenCache(),
		now: () => nowMs,
		fetchImpl: async () => {
			oauthCalls += 1;
			throw new Error('should not call oauth when > 10 days remain');
		},
	});
	assert.equal(skipRes.status, 200);
	assert.equal(skipRes.headers.get('cache-control'), 'no-store');
	const skipText = await skipRes.text();
	assert.equal(skipText.includes('plaintext-access-token-do-not-leak'), false);
	assert.equal(skipText.includes('plaintext-refresh-token-do-not-leak'), false);
	assert.equal(skipText.includes('plaintext-client-secret-do-not-leak'), false);
	const skipBody = JSON.parse(skipText) as Record<string, unknown>;
	assert.deepEqual(Object.keys(skipBody).sort(), [
		'accessTokenExpiresAt',
		'accountId',
		'lastError',
		'ok',
		'refreshTokenExpiresAt',
		'refreshed',
	]);
	assert.equal(skipBody['ok'], true);
	assert.equal(skipBody['refreshed'], false);
	assert.equal(skipBody['accountId'], '97952545');
	assert.equal(oauthCalls, 0);

	// 2. force:true refreshes immediately even with 15 days left, and response contains zero secrets.
	const forcedRes = await handleTencentTokenRefreshRequest(
		createRefreshRequest({ body: JSON.stringify({ force: true }) }),
		{
			env: BASE_ENV,
			getPool: () => db,
			tokenCache: new MemoryTencentTokenCache(),
			now: () => nowMs,
			fetchImpl: async () => {
				oauthCalls += 1;
				return new Response(
					JSON.stringify({
						code: 0,
						data: {
							access_token: newAccessToken,
							refresh_token: newRefreshToken,
							access_token_expires_in: 2_592_000,
							refresh_token_expires_in: 2_592_000,
						},
					}),
					{ status: 200 },
				);
			},
		},
	);
	assert.equal(forcedRes.status, 200);
	assert.equal(oauthCalls, 1);
	const forcedText = await forcedRes.text();
	for (const secret of [
		'plaintext-access-token-do-not-leak',
		'plaintext-refresh-token-do-not-leak',
		'plaintext-client-secret-do-not-leak',
		newAccessToken,
		newRefreshToken,
	]) {
		assert.equal(forcedText.includes(secret), false, `response leaked secret: ${secret}`);
	}
	const forcedBody = JSON.parse(forcedText) as Record<string, unknown>;
	assert.equal(forcedBody['ok'], true);
	assert.equal(forcedBody['refreshed'], true);
	assert.equal(forcedBody['accountId'], '97952545');
	assert.equal(forcedBody['lastError'], null);

	// 3. Advance time to 9 days before expiry (< 10-day endpoint threshold): default POST refreshes and sanitizes errors on failure.
	nowMs += 30 * 24 * 60 * 60 * 1000 - (TENCENT_TOKEN_ENDPOINT_REFRESH_SECONDS - 3600) * 1000;
	const origWarn = console.warn;
	const logs: string[] = [];
	console.warn = (...args: unknown[]) => {
		logs.push(args.map((item) => String(item)).join(' '));
	};
	try {
		const errRes = await handleTencentTokenRefreshRequest(createRefreshRequest(), {
			env: BASE_ENV,
			getPool: () => db,
			tokenCache: new MemoryTencentTokenCache(),
			now: () => nowMs,
			fetchImpl: async () =>
				new Response(
					JSON.stringify({
						code: 11012,
						message: `bad refresh_token=${newRefreshToken} client_secret=plaintext-client-secret-do-not-leak access_token=${newAccessToken}`,
					}),
					{ status: 200 },
				),
		});
		assert.equal(errRes.status, 502);
		const errText = await errRes.text();
		const combined = `${errText}\n${logs.join('\n')}\n${rows.get('97952545')?.last_error ?? ''}`;
		for (const secret of ['plaintext-client-secret-do-not-leak', newAccessToken, newRefreshToken]) {
			assert.equal(combined.includes(secret), false, `leaked secret on error: ${secret}`);
		}
		const errBody = JSON.parse(errText) as Record<string, unknown>;
		assert.equal(errBody['ok'], false);
		assert.equal(errBody['refreshed'], false);
		assert.ok(String(errBody['lastError']).includes('11012'));
	} finally {
		console.warn = origWarn;
	}
});
