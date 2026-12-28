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
