import assert from 'node:assert/strict';
import test from 'node:test';
import type { TencentForwardParams } from '../../../../libs/utils/tencent-conversion.ts';
import {
	createDeterministicOuterActionId,
	extractClientRateLimitIp,
	MemoryRateLimiter,
	MemoryTencentDedupCache,
	normalizeClientRateLimitIp,
	TENCENT_PENDING_LEASE_SECONDS,
} from '../../../../libs/utils/tencent-conversion-server.ts';
import {
	MemoryTencentTokenCache,
	TENCENT_TOKEN_LOCK_LEASE_SECONDS,
} from '../../../../libs/utils/tencent-oauth-token.ts';
import { handleTencentConversionRequest } from './route.ts';

const VALID_WIN_INSTALLER =
	'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.9.13/Sealos-Desktop-0.9.13-win-x64.exe';

const BASE_ENV: Record<string, string | undefined> = {
	NEXT_PUBLIC_APP_URL: 'https://sealos.cn',
	TENCENT_ADS_ACCESS_TOKEN: 'super-secret-tencent-token',
	TENCENT_ADS_ACCOUNT_ID: '97952545',
	TENCENT_ADS_USER_ACTION_SET_ID: '1227976822',
	TENCENT_ADS_DOWNLOAD_ACTION_TYPE: 'LANDING_PAGE_CLICK',
	RATE_LIMIT_HASH_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
};

function createRequest(
	options: { headers?: Record<string, string>; body?: Record<string, unknown> | string } = {},
): Request {
	const rawBody =
		typeof options.body === 'string'
			? options.body
			: JSON.stringify({
					gdtVid: 'wx0im5kwh44gh2yq',
					landingUrl: 'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq',
					downloadUrl: VALID_WIN_INSTALLER,
					actionTime: 1_766_900_005,
					...(options.body ?? {}),
				});

	return new Request('https://sealos.cn/api/acquisition/tencent-conversion', {
		method: 'POST',
		headers: {
			host: 'sealos.cn',
			'x-forwarded-proto': 'https',
			origin: 'https://sealos.cn',
			'x-real-ip': '198.51.100.12',
			'content-type': 'application/json',
			...(options.headers ?? {}),
		},
		body: rawBody,
	});
}

test('Tencent conversion route is a strict no-op on overseas deployment or when disabled', async () => {
	let forwarded = false;
	for (const env of [
		{ ...BASE_ENV, NEXT_PUBLIC_APP_URL: 'https://sealos.io' },
		{ ...BASE_ENV, NEXT_PUBLIC_APP_URL: 'https://sealos.app' },
		{ ...BASE_ENV, TENCENT_ADS_CONVERSION_ENABLED: '0' },
	]) {
		const response = await handleTencentConversionRequest(createRequest(), {
			env,
			getPool: () => null,
			forwardConversion: async () => {
				forwarded = true;
				return { ok: true, status: 200, tencentCode: 0 };
			},
		});
		assert.equal(response.status, 200);
		const body = (await response.json()) as Record<string, unknown>;
		assert.equal(body['skipped'], true);
		assert.equal(body['reason'], 'non_cn_scope');
		assert.equal(forwarded, false);
	}
});

test('Tencent conversion route rejects cross-origin and non-CN origins with 403', async () => {
	let forwarded = false;
	for (const headers of [
		{ host: 'sealos.cn', origin: 'https://evil.test' },
		{ host: 'sealos.io', origin: 'https://sealos.io' },
		{ host: 'sealos.app', origin: 'https://sealos.app' },
		{ host: 'hzh.sealos.run', origin: 'https://hzh.sealos.run' },
	]) {
		const response = await handleTencentConversionRequest(createRequest({ headers }), {
			env: BASE_ENV,
			getPool: () => null,
			forwardConversion: async () => {
				forwarded = true;
				return { ok: true, status: 200, tencentCode: 0 };
			},
		});
		assert.equal(response.status, 403);
		assert.equal(forwarded, false);
	}
});

test('Tencent conversion route skips requests without real per-click IDs and falls back cleanly when body strings are empty', async () => {
	let forwarded = false;
	let dbQueries = 0;
	const mockPg = {
		query: async () => {
			dbQueries += 1;
			return { rows: [] };
		},
	};
	for (const body of [
		{ gdtVid: '', landingUrl: 'https://sealos.cn/downloads?wx_aid=180662151515' },
		{
			gdtVid: '',
			weixinadinfo: '180662151515.0.0',
			landingUrl: 'https://sealos.cn/downloads?weixinadinfo=180662151515.0.0',
		},
		{
			gdtVid: '',
			clickId: 'bypass_dotless',
			clickIdType: 'weixinadinfo',
			landingUrl: 'https://sealos.cn/downloads',
		},
	]) {
		const res = await handleTencentConversionRequest(createRequest({ body }), {
			env: BASE_ENV,
			getPool: () => mockPg,
			forwardConversion: async () => {
				forwarded = true;
				return { ok: true, status: 200, tencentCode: 0 };
			},
		});
		assert.equal(res.status, 200);
		const json = (await res.json()) as Record<string, unknown>;
		assert.equal(json['ok'], false);
		assert.equal(json['skipped'], true);
		assert.equal(json['reason'], 'missing_per_click_id');
	}
	assert.equal(forwarded, false);
	assert.equal(dbQueries, 0);

	// Empty string "" in body must NOT mask a valid click ID present in landingUrl.
	let capturedClickId = '';
	const fallbackToLanding = await handleTencentConversionRequest(
		createRequest({
			body: {
				gdtVid: '',
				qzGdt: '   ',
				landingUrl: 'https://sealos.cn/downloads?gdt_vid=wx_from_landing_url',
			},
		}),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache: new MemoryTencentDedupCache(),
			memoryRateLimiter: new MemoryRateLimiter(),
			forwardConversion: async (params) => {
				capturedClickId = params.clickId;
				return { ok: true, status: 200, tencentCode: 0 };
			},
		},
	);
	assert.equal(fallbackToLanding.status, 200);
	assert.equal(capturedClickId, 'wx_from_landing_url');

	// Valid non-zero weixinadinfo traceId proceeds to upload.
	const okTrace = await handleTencentConversionRequest(
		createRequest({
			body: {
				gdtVid: '',
				weixinadinfo: '180662151515.traceXYZ999.0.0',
				landingUrl: 'https://sealos.cn/downloads?weixinadinfo=180662151515.traceXYZ999.0.0',
			},
		}),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache: new MemoryTencentDedupCache(),
			memoryRateLimiter: new MemoryRateLimiter(),
			forwardConversion: async (params) => {
				capturedClickId = params.clickId;
				return { ok: true, status: 200, tencentCode: 0 };
			},
		},
	);
	assert.equal(okTrace.status, 200);
	assert.equal(capturedClickId, 'traceXYZ999');
});

test('Tencent conversion route validates JSON and installer URL', async () => {
	const invalidJson = await handleTencentConversionRequest(createRequest({ body: '{bad-json' }), {
		env: BASE_ENV,
		getPool: () => null,
		dedupCache: new MemoryTencentDedupCache(),
		memoryRateLimiter: new MemoryRateLimiter(),
	});
	assert.equal(invalidJson.status, 400);

	const invalidDownload = await handleTencentConversionRequest(
		createRequest({ body: { downloadUrl: 'https://sealos.cn/pricing' } }),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache: new MemoryTencentDedupCache(),
			memoryRateLimiter: new MemoryRateLimiter(),
		},
	);
	assert.equal(invalidDownload.status, 400);
});

test('Tencent conversion route generates dl_ outer_action_id server-side and ignores client-supplied outerActionId', async () => {
	const dedupCache = new MemoryTencentDedupCache();
	const memoryRateLimiter = new MemoryRateLimiter();
	const forwardedCalls: TencentForwardParams[] = [];

	const forwardConversion = async (params: TencentForwardParams) => {
		forwardedCalls.push(params);
		return { ok: true, status: 200, tencentCode: 0, tencentMessage: '' };
	};

	const expectedOuterId = createDeterministicOuterActionId({
		clickId: 'wx0im5kwh44gh2yq',
		actionType: 'LANDING_PAGE_CLICK',
	});
	assert.match(expectedOuterId, /^dl_[0-9a-f]{32}$/);

	const first = await handleTencentConversionRequest(
		createRequest({ body: { outerActionId: 'forged_client_id_1' } }),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache,
			memoryRateLimiter,
			forwardConversion,
			createNonce: () => 'fixednonce0123456789abcdef',
			now: () => 1_766_900_005_000,
		},
	);
	assert.equal(first.status, 200);
	const firstText = await first.text();
	assert.equal(firstText.includes('super-secret-tencent-token'), false);
	const firstJson = JSON.parse(firstText) as Record<string, unknown>;
	assert.equal(firstJson['ok'], true);
	assert.equal(firstJson['actionType'], 'LANDING_PAGE_CLICK');
	assert.equal(firstJson['outerActionId'], expectedOuterId);
	assert.equal(forwardedCalls.length, 1);
	assert.equal(forwardedCalls[0]?.accountId, 97952545);
	assert.equal(forwardedCalls[0]?.userActionSetId, 1227976822);
	assert.equal(forwardedCalls[0]?.actionType, 'LANDING_PAGE_CLICK');
	assert.equal(forwardedCalls[0]?.outerActionId, expectedOuterId);
	assert.equal(forwardedCalls[0]?.timestamp, 1_766_900_005);

	// Second request with a different forged outerActionId is still deduplicated by server-computed ID.
	const second = await handleTencentConversionRequest(
		createRequest({ body: { outerActionId: 'forged_client_id_2' } }),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache,
			memoryRateLimiter,
			forwardConversion,
			now: () => 1_766_900_006_000,
		},
	);
	assert.equal(second.status, 200);
	const secondJson = (await second.json()) as Record<string, unknown>;
	assert.equal(secondJson['deduplicated'], true);
	assert.equal(secondJson['outerActionId'], expectedOuterId);
	assert.equal(forwardedCalls.length, 1);
});

test('Tencent conversion route falls back gracefully when server secrets/env vars are missing', async () => {
	let forwarded = false;
	const response = await handleTencentConversionRequest(createRequest(), {
		env: { NEXT_PUBLIC_APP_URL: 'https://sealos.cn' },
		getPool: () => null,
		dedupCache: new MemoryTencentDedupCache(),
		memoryRateLimiter: new MemoryRateLimiter(),
		forwardConversion: async () => {
			forwarded = true;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(response.status, 200);
	const body = (await response.json()) as Record<string, unknown>;
	assert.equal(body['ok'], false);
	assert.equal(body['skipped'], true);
	assert.equal(body['reason'], 'not_configured');
	assert.equal(forwarded, false);
});

test('Postgres outbox retains failed rows, enforces attempts concurrency fence on finalization, reclaims stale pending rows, and keeps sent rows deduplicated', async () => {
	type OutboxRow = {
		outerActionId: string;
		status: 'pending' | 'failed' | 'sent';
		attempts: number;
		upstreamCode?: number | null;
		upstreamMessage?: string | null;
		updatedAtMs: number;
	};
	const rows = new Map<string, OutboxRow>();
	let currentNowMs = 1_766_900_000_000;
	let sawDelete = false;
	const finalizeSqlChecks: Array<{ sql: string; attemptsParam: unknown }> = [];

	const mockPg = {
		query: async (sql: string, values: unknown[] = []) => {
			const normalized = sql.toLowerCase();
			if (normalized.includes('delete from ad_conversion_outbox')) {
				sawDelete = true;
			}
			if (normalized.includes('insert into ad_conversion_outbox')) {
				const outerId = String(values[0] ?? '');
				const leaseSec = Number(values[7] ?? TENCENT_PENDING_LEASE_SECONDS);
				const existing = rows.get(outerId);
				if (!existing) {
					rows.set(outerId, {
						outerActionId: outerId,
						status: 'pending',
						attempts: 1,
						updatedAtMs: currentNowMs,
					});
					return { rows: [{ outer_action_id: outerId, attempts: 1 }] };
				}
				const isStalePending =
					existing.status === 'pending' && currentNowMs - existing.updatedAtMs > leaseSec * 1000;
				if (existing.status === 'failed' || isStalePending) {
					existing.status = 'pending';
					existing.attempts += 1;
					existing.updatedAtMs = currentNowMs;
					return { rows: [{ outer_action_id: outerId, attempts: existing.attempts }] };
				}
				return { rows: [] };
			}
			if (normalized.includes("set status = 'failed'")) {
				finalizeSqlChecks.push({ sql: normalized, attemptsParam: values[3] });
				const outerId = String(values[0] ?? '');
				const expectedAttempts = Number(values[3]);
				const existing = rows.get(outerId);
				if (existing && existing.status === 'pending' && existing.attempts === expectedAttempts) {
					existing.status = 'failed';
					existing.upstreamCode = typeof values[1] === 'number' ? values[1] : null;
					existing.upstreamMessage = typeof values[2] === 'string' ? values[2] : null;
					existing.updatedAtMs = currentNowMs;
				}
				return { rows: [] };
			}
			if (normalized.includes("set status = 'sent'")) {
				finalizeSqlChecks.push({ sql: normalized, attemptsParam: values[3] });
				const outerId = String(values[0] ?? '');
				const expectedAttempts = Number(values[3]);
				const existing = rows.get(outerId);
				if (existing && existing.status === 'pending' && existing.attempts === expectedAttempts) {
					existing.status = 'sent';
					existing.upstreamCode = typeof values[1] === 'number' ? values[1] : 0;
					existing.upstreamMessage = typeof values[2] === 'string' ? values[2] : null;
					existing.updatedAtMs = currentNowMs;
				}
				return { rows: [] };
			}
			return { rows: [] };
		},
	};

	const expectedOuterId = createDeterministicOuterActionId({
		clickId: 'wx0im5kwh44gh2yq',
		actionType: 'LANDING_PAGE_CLICK',
	});

	// 1. Upstream timeout retains status='failed' row with attempts=1 fence (no DELETE).
	const failRes = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		now: () => currentNowMs,
		forwardConversion: async () => ({
			ok: false,
			status: 504,
			timedOut: true,
			tencentMessage: 'upstream request timed out',
		}),
	});
	assert.equal(failRes.status, 502);
	assert.equal(sawDelete, false);
	assert.equal(rows.get(expectedOuterId)?.status, 'failed');
	assert.equal(rows.get(expectedOuterId)?.attempts, 1);
	assert.equal(rows.get(expectedOuterId)?.upstreamCode, 504);
	assert.equal(rows.get(expectedOuterId)?.upstreamMessage, 'upstream request timed out');
	assert.ok(finalizeSqlChecks[0]?.sql.includes('and attempts = $4'));
	assert.equal(finalizeSqlChecks[0]?.attemptsParam, 1);

	// 2. Retry reclaims the failed row (attempts=2) and marks it 'sent' with attempts=2 fence.
	currentNowMs += 5000;
	const okRes = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		now: () => currentNowMs,
		forwardConversion: async () => ({ ok: true, status: 200, tencentCode: 0 }),
	});
	assert.equal(okRes.status, 200);
	assert.equal(rows.get(expectedOuterId)?.status, 'sent');
	assert.equal(rows.get(expectedOuterId)?.attempts, 2);
	assert.ok(finalizeSqlChecks[1]?.sql.includes('and attempts = $4'));
	assert.equal(finalizeSqlChecks[1]?.attemptsParam, 2);

	// 3. Sent row remains deduplicated.
	let extraForward = false;
	const dupRes = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		now: () => currentNowMs + 1000,
		forwardConversion: async () => {
			extraForward = true;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(dupRes.status, 200);
	assert.equal(((await dupRes.json()) as Record<string, unknown>)['deduplicated'], true);
	assert.equal(extraForward, false);

	// 4. Stale 'pending' pod finishing late (attempts=1) CANNOT overwrite a reclaimed retry row (attempts=2).
	const raceOuterId = createDeterministicOuterActionId({
		clickId: 'wx_race_click_1',
		actionType: 'LANDING_PAGE_CLICK',
	});
	let releaseSlowPod1!: () => void;
	let markPod1InFlight!: () => void;
	const pod1InFlight = new Promise<void>((resolve) => {
		markPod1InFlight = resolve;
	});
	const slowPod1Promise = handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_race_click_1' } }), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		now: () => currentNowMs,
		forwardConversion: () =>
			new Promise((resolve) => {
				markPod1InFlight();
				releaseSlowPod1 = () =>
					resolve({ ok: false, status: 504, timedOut: true, tencentMessage: 'late pod 1 timeout' });
			}),
	});
	await pod1InFlight;

	// Within lease: second request is deduplicated.
	currentNowMs += 30_000;
	const withinLease = await handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_race_click_1' } }), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		now: () => currentNowMs,
		forwardConversion: async () => ({ ok: true, status: 200, tencentCode: 0 }),
	});
	assert.equal(((await withinLease.json()) as Record<string, unknown>)['deduplicated'], true);

	// After lease expiry: Pod 2 reclaims row (attempts=2) and marks it 'sent'.
	currentNowMs += TENCENT_PENDING_LEASE_SECONDS * 1000;
	const pod2Res = await handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_race_click_1' } }), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		now: () => currentNowMs,
		forwardConversion: async () => ({ ok: true, status: 200, tencentCode: 0 }),
	});
	assert.equal(pod2Res.status, 200);
	assert.equal(rows.get(raceOuterId)?.status, 'sent');
	assert.equal(rows.get(raceOuterId)?.attempts, 2);

	// Late Pod 1 finishes with failure (attempts=1): attempts fence blocks overwriting Pod 2's 'sent' row.
	releaseSlowPod1();
	await slowPod1Promise;
	assert.equal(rows.get(raceOuterId)?.status, 'sent');
	assert.equal(rows.get(raceOuterId)?.attempts, 2);

	// 5. Unmigrated DB (42P01) falls back cleanly to in-memory dedup.
	const unmigratedPg = {
		query: async () => {
			const err = new Error('relation "ad_conversion_outbox" does not exist') as Error & { code?: string };
			err.code = '42P01';
			throw err;
		},
	};
	let fallbackForwarded = false;
	const fallbackRes = await handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_fallback_001' } }), {
		env: BASE_ENV,
		getPool: () => unmigratedPg,
		enforceRateLimit: async () => 'allowed',
		dedupCache: new MemoryTencentDedupCache(),
		forwardConversion: async () => {
			fallbackForwarded = true;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(fallbackRes.status, 200);
	assert.equal(fallbackForwarded, true);

	// 6. MemoryTencentDedupCache enforces pending lease and allows reclaim after lease expiry or release.
	const mem = new MemoryTencentDedupCache();
	assert.equal(mem.claim('dl_mem_lease_test', 1_000_000), true);
	assert.equal(mem.claim('dl_mem_lease_test', 1_030_000), false);
	assert.equal(mem.claim('dl_mem_lease_test', 1_000_000 + (TENCENT_PENDING_LEASE_SECONDS + 1) * 1000), true);
	mem.release('dl_mem_lease_test');
	assert.equal(mem.claim('dl_mem_lease_test', 1_200_000), true);
	mem.markSent('dl_mem_lease_test', 1_200_000);
	assert.equal(mem.claim('dl_mem_lease_test', 1_500_000), false);
});

test('rate limiting supports IPv4, IPv4-mapped IPv6, and canonical /64 native IPv6 buckets without collapsing IPv6 into unknown_ip', async () => {
	assert.equal(normalizeClientRateLimitIp('203.0.113.10'), '203.0.113.10');
	assert.equal(normalizeClientRateLimitIp('::ffff:203.0.113.10'), '203.0.113.10');
	assert.equal(normalizeClientRateLimitIp('2408:8207:1921:abcd:1111:2222:3333:4444'), '2408:8207:1921:abcd::/64');
	assert.equal(normalizeClientRateLimitIp('2408:8207:1921:0abc::1'), '2408:8207:1921:abc::/64');
	assert.equal(normalizeClientRateLimitIp('[2409:8a1e:0000:0001::99]'), '2409:8a1e:0:1::/64');
	assert.equal(normalizeClientRateLimitIp('not-an-ip'), undefined);

	assert.equal(
		extractClientRateLimitIp(new Headers({ 'x-real-ip': '2408:8207:1921:abcd::42' })),
		'2408:8207:1921:abcd::/64',
	);

	// Exhausting one native IPv6 /64 bucket must NOT rate-limit a different IPv6 /64 subscriber.
	const memoryRateLimiter = new MemoryRateLimiter();
	const dedupCache = new MemoryTencentDedupCache();
	const nowMs = 1_766_900_000_000;
	for (let i = 0; i < 20; i += 1) {
		const res = await handleTencentConversionRequest(
			createRequest({
				headers: { 'x-real-ip': `2408:8207:1921:aaaa::${i + 1}` },
				body: { gdtVid: `wx_v6_a_${i}` },
			}),
			{
				env: BASE_ENV,
				getPool: () => null,
				dedupCache,
				memoryRateLimiter,
				now: () => nowMs,
				forwardConversion: async () => ({ ok: true, status: 200, tencentCode: 0 }),
			},
		);
		assert.equal(res.status, 200);
	}

	const limitedSamePrefix = await handleTencentConversionRequest(
		createRequest({
			headers: { 'x-real-ip': '2408:8207:1921:aaaa::999' },
			body: { gdtVid: 'wx_v6_a_21' },
		}),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache,
			memoryRateLimiter,
			now: () => nowMs,
			forwardConversion: async () => ({ ok: true, status: 200, tencentCode: 0 }),
		},
	);
	assert.equal(limitedSamePrefix.status, 429);

	const allowedOtherPrefix = await handleTencentConversionRequest(
		createRequest({
			headers: { 'x-real-ip': '2408:8207:1921:bbbb::1' },
			body: { gdtVid: 'wx_v6_b_1' },
		}),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache,
			memoryRateLimiter,
			now: () => nowMs,
			forwardConversion: async () => ({ ok: true, status: 200, tencentCode: 0 }),
		},
	);
	assert.equal(allowedOtherPrefix.status, 200);
});

test('Tencent conversion route returns 429 without forwarding when Postgres rate limited', async () => {
	let forwarded = false;
	const response = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => ({ query: async () => ({ rows: [] }) }),
		enforceRateLimit: async () => 'rate_limited',
		forwardConversion: async () => {
			forwarded = true;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(response.status, 429);
	assert.equal(forwarded, false);
});

test('Tencent conversion route evicts cache, forces 1 refresh, and retries ONCE with same outer_action_id on 11000/11002 without infinite retry or refreshing on 11017', async () => {
	const managedEnv: Record<string, string | undefined> = {
		...BASE_ENV,
		TENCENT_ADS_CLIENT_ID: '1112048379',
		TENCENT_ADS_CLIENT_SECRET: 'managed-client-secret',
		TENCENT_ADS_REFRESH_TOKEN: 'managed-refresh-v1',
		TENCENT_ADS_ACCESS_TOKEN: 'managed-access-v1',
	};

	const createCombinedDb = (now: () => number, initialAccessToken: string) => {
		const outbox = new Map<string, { status: string; attempts: number }>();
		const tokenRow = {
			account_id: '97952545',
			access_token: initialAccessToken,
			refresh_token: 'managed-refresh-v1',
			access_token_expires_at: new Date(now() + 20 * 24 * 60 * 60 * 1000),
			refresh_token_expires_at: new Date(now() + 20 * 24 * 60 * 60 * 1000),
			refresh_lock_owner: null as string | null,
			refresh_lock_until: null as Date | null,
			last_refreshed_at: null as Date | null,
			last_error: null as string | null,
		};

		const db = {
			query: async (sql: string, values: unknown[] = []) => {
				const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();
				const nowMs = now();
				if (normalized.includes('insert into ad_conversion_outbox')) {
					const outerId = String(values[0] ?? '');
					const existing = outbox.get(outerId);
					if (!existing) {
						outbox.set(outerId, { status: 'pending', attempts: 1 });
						return { rows: [{ outer_action_id: outerId, attempts: 1 }] };
					}
					if (existing.status === 'failed') {
						existing.status = 'pending';
						existing.attempts += 1;
						return { rows: [{ outer_action_id: outerId, attempts: existing.attempts }] };
					}
					return { rows: [] };
				}
				if (normalized.includes("set status = 'sent'")) {
					const row = outbox.get(String(values[0] ?? ''));
					if (row && row.status === 'pending' && row.attempts === Number(values[3])) {
						row.status = 'sent';
					}
					return { rows: [] };
				}
				if (normalized.includes("set status = 'failed'")) {
					const row = outbox.get(String(values[0] ?? ''));
					if (row && row.status === 'pending' && row.attempts === Number(values[3])) {
						row.status = 'failed';
					}
					return { rows: [] };
				}
				if (normalized.startsWith('select account_id')) {
					return { rows: [{ ...tokenRow }] };
				}
				if (normalized.startsWith('update tencent_ads_oauth_tokens set refresh_lock_owner = $2')) {
					if (tokenRow.refresh_lock_until === null || tokenRow.refresh_lock_until.getTime() < nowMs) {
						tokenRow.refresh_lock_owner = String(values[1] ?? '');
						tokenRow.refresh_lock_until = new Date(nowMs + TENCENT_TOKEN_LOCK_LEASE_SECONDS * 1000);
						return { rows: [{ ...tokenRow }] };
					}
					return { rows: [] };
				}
				if (normalized.startsWith('update tencent_ads_oauth_tokens set access_token = $3')) {
					if (tokenRow.refresh_lock_owner === String(values[1] ?? '')) {
						tokenRow.access_token = String(values[2] ?? '');
						tokenRow.refresh_token = String(values[3] ?? '');
						tokenRow.access_token_expires_at = new Date(String(values[4] ?? ''));
						tokenRow.refresh_token_expires_at = new Date(String(values[5] ?? ''));
						tokenRow.refresh_lock_owner = null;
						tokenRow.refresh_lock_until = null;
						tokenRow.last_refreshed_at = new Date(nowMs);
						tokenRow.last_error = null;
						return { rows: [{ ...tokenRow }] };
					}
					return { rows: [] };
				}
				if (normalized.includes('last_error = $3')) {
					if (tokenRow.refresh_lock_owner === String(values[1] ?? '')) {
						tokenRow.refresh_lock_owner = null;
						tokenRow.refresh_lock_until = null;
						tokenRow.last_error = typeof values[2] === 'string' ? values[2] : null;
					}
					return { rows: [] };
				}
				return { rows: [] };
			},
		};
		return { db, outbox, tokenRow };
	};

	const nowMs = Date.parse('2026-12-20T00:00:00.000Z');

	// 1. 11000 triggers cache eviction + 1 forced refresh + 1 retry reusing the exact same outer_action_id and outbox claim.
	const case1 = createCombinedDb(() => nowMs, 'managed-access-v1');
	const cache1 = new MemoryTencentTokenCache();
	// Pre-populate 60s cache with stale token to prove cache eviction occurs on 11000.
	cache1.set(
		'97952545',
		{
			accessToken: 'managed-access-v1',
			accessTokenExpiresAtMs: nowMs + 20 * 24 * 60 * 60 * 1000,
			refreshTokenExpiresAtMs: nowMs + 20 * 24 * 60 * 60 * 1000,
			lastRefreshedAtMs: null,
			lastError: null,
		},
		nowMs,
	);
	const attempts1: TencentForwardParams[] = [];
	let oauthRefreshCalls1 = 0;
	const res1 = await handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_retry_11000' } }), {
		env: managedEnv,
		getPool: () => case1.db,
		enforceRateLimit: async () => 'allowed',
		tokenCache: cache1,
		now: () => nowMs,
		oauthFetch: async () => {
			oauthRefreshCalls1 += 1;
			return new Response(
				JSON.stringify({
					code: 0,
					data: {
						access_token: 'managed-access-v2',
						refresh_token: 'managed-refresh-v2',
						access_token_expires_in: 2_592_000,
						refresh_token_expires_in: 2_592_000,
					},
				}),
				{ status: 200 },
			);
		},
		forwardConversion: async (params) => {
			attempts1.push(params);
			if (attempts1.length === 1) {
				return { ok: false, status: 200, tencentCode: 11000, tencentMessage: 'Access token is expired.' };
			}
			return { ok: true, status: 200, tencentCode: 0, tencentMessage: '' };
		},
	});
	assert.equal(res1.status, 200);
	assert.equal(oauthRefreshCalls1, 1);
	assert.equal(attempts1.length, 2);
	assert.equal(attempts1[0]?.accessToken, 'managed-access-v1');
	assert.equal(attempts1[1]?.accessToken, 'managed-access-v2');
	assert.equal(attempts1[0]?.outerActionId, attempts1[1]?.outerActionId);
	const expectedOuter1 = createDeterministicOuterActionId({
		clickId: 'wx_retry_11000',
		actionType: 'LANDING_PAGE_CLICK',
	});
	assert.deepEqual(case1.outbox.get(expectedOuter1), { status: 'sent', attempts: 1 });
	assert.equal(cache1.get('97952545', nowMs)?.accessToken, 'managed-access-v2');

	// 2. Persistent 11002 fails after exactly 1 retry (no infinite loop) and finalizes outbox as 'failed'.
	const case2 = createCombinedDb(() => nowMs, 'managed-access-v1');
	const attempts2: TencentForwardParams[] = [];
	let oauthRefreshCalls2 = 0;
	const res2 = await handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_retry_11002_fail' } }), {
		env: managedEnv,
		getPool: () => case2.db,
		enforceRateLimit: async () => 'allowed',
		tokenCache: new MemoryTencentTokenCache(),
		now: () => nowMs,
		oauthFetch: async () => {
			oauthRefreshCalls2 += 1;
			return new Response(
				JSON.stringify({
					code: 0,
					data: {
						access_token: 'managed-access-v2-still-bad',
						refresh_token: 'managed-refresh-v2',
						access_token_expires_in: 2_592_000,
						refresh_token_expires_in: 2_592_000,
					},
				}),
				{ status: 200 },
			);
		},
		forwardConversion: async (params) => {
			attempts2.push(params);
			return { ok: false, status: 200, tencentCode: 11002, tencentMessage: 'Access token is invalid.' };
		},
	});
	assert.equal(res2.status, 502);
	assert.equal(oauthRefreshCalls2, 1);
	assert.equal(attempts2.length, 2);
	const expectedOuter2 = createDeterministicOuterActionId({
		clickId: 'wx_retry_11002_fail',
		actionType: 'LANDING_PAGE_CLICK',
	});
	assert.deepEqual(case2.outbox.get(expectedOuter2), { status: 'failed', attempts: 1 });

	// 3. 11017 (per-minute rate limit) must NOT trigger token refresh or retry.
	const case3 = createCombinedDb(() => nowMs, 'managed-access-v1');
	let oauthRefreshCalls3 = 0;
	let forwardCalls3 = 0;
	const res3 = await handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_rate_limit_11017' } }), {
		env: managedEnv,
		getPool: () => case3.db,
		enforceRateLimit: async () => 'allowed',
		tokenCache: new MemoryTencentTokenCache(),
		now: () => nowMs,
		oauthFetch: async () => {
			oauthRefreshCalls3 += 1;
			throw new Error('must not refresh on 11017');
		},
		forwardConversion: async () => {
			forwardCalls3 += 1;
			return {
				ok: false,
				status: 200,
				tencentCode: 11017,
				tencentMessage: 'Application has reached the request limit per minute.',
			};
		},
	});
	assert.equal(res3.status, 502);
	assert.equal(oauthRefreshCalls3, 0);
	assert.equal(forwardCalls3, 1);

	// 4. Missing tencent_ads_oauth_tokens table (42P01) falls back seamlessly to static TENCENT_ADS_ACCESS_TOKEN.
	const missingTokenTableDb = {
		query: async (sql: string) => {
			if (sql.toLowerCase().includes('tencent_ads_oauth_tokens')) {
				const err = new Error('relation "tencent_ads_oauth_tokens" does not exist') as Error & {
					code?: string;
				};
				err.code = '42P01';
				throw err;
			}
			return { rows: [{ outer_action_id: 'dl_test', attempts: 1 }] };
		},
	};
	let usedToken = '';
	const res4 = await handleTencentConversionRequest(
		createRequest({ body: { gdtVid: 'wx_table_missing_fallback' } }),
		{
			env: managedEnv,
			getPool: () => missingTokenTableDb,
			enforceRateLimit: async () => 'allowed',
			tokenCache: new MemoryTencentTokenCache(),
			forwardConversion: async (params) => {
				usedToken = params.accessToken;
				return { ok: true, status: 200, tencentCode: 0 };
			},
		},
	);
	assert.equal(res4.status, 200);
	assert.equal(usedToken, 'managed-access-v1');
});
