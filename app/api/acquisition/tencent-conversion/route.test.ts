import assert from 'node:assert/strict';
import test from 'node:test';
import type { TencentForwardParams } from '../../../../libs/utils/tencent-conversion.ts';
import {
	createDeterministicOuterActionId,
	MemoryRateLimiter,
	MemoryTencentDedupCache,
} from '../../../../libs/utils/tencent-conversion-server.ts';
import { handleTencentConversionRequest } from './route.ts';

const VALID_WIN_INSTALLER =
	'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.9.13/Sealos-Desktop-0.9.13-win-x64.exe';

const BASE_ENV: Record<string, string | undefined> = {
	NEXT_PUBLIC_APP_URL: 'https://sealos.cn',
	TENCENT_ADS_ACCESS_TOKEN: 'super-secret-tencent-token',
	TENCENT_ADS_ACCOUNT_ID: '97952545',
	TENCENT_ADS_USER_ACTION_SET_ID: '1200001234',
	TENCENT_ADS_DOWNLOAD_ACTION_TYPE: 'DOWNLOAD',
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
					wxAid: '180662151515',
					utmSource: 'tencent-mp-pc',
					utmMedium: 'paid-social',
					utmCampaign: '202701-desktop-retest',
					utmContent: '16284428223',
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

test('Tencent conversion route validates JSON, installer URL, and click_id before uploading', async () => {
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

	const missingClick = await handleTencentConversionRequest(
		createRequest({
			body: {
				gdtVid: '',
				wxAid: '',
				landingUrl: 'https://sealos.cn/downloads',
			},
		}),
		{
			env: BASE_ENV,
			getPool: () => null,
			dedupCache: new MemoryTencentDedupCache(),
			memoryRateLimiter: new MemoryRateLimiter(),
		},
	);
	assert.equal(missingClick.status, 400);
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

test('Tencent conversion route uploads to Marketing API v3.0, never leaks secrets, and deduplicates deterministically without DB', async () => {
	const dedupCache = new MemoryTencentDedupCache();
	const memoryRateLimiter = new MemoryRateLimiter();
	const forwardedCalls: TencentForwardParams[] = [];

	const forwardConversion = async (params: TencentForwardParams) => {
		forwardedCalls.push(params);
		return { ok: true, status: 200, tencentCode: 0, tencentMessage: '' };
	};

	const first = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => null,
		dedupCache,
		memoryRateLimiter,
		forwardConversion,
		createNonce: () => 'fixednonce0123456789abcdef',
		now: () => 1_766_900_005_000,
	});
	assert.equal(first.status, 200);
	const firstText = await first.text();
	assert.equal(firstText.includes('super-secret-tencent-token'), false, 'access_token must never appear in response');
	const firstJson = JSON.parse(firstText) as Record<string, unknown>;
	const expectedOuterId = createDeterministicOuterActionId({
		clickId: 'wx0im5kwh44gh2yq',
		actionType: 'DOWNLOAD',
	});
	assert.equal(firstJson['ok'], true);
	assert.equal(firstJson['outerActionId'], expectedOuterId);
	assert.equal(forwardedCalls.length, 1);
	assert.equal(forwardedCalls[0]?.['accountId'], 97952545);
	assert.equal(forwardedCalls[0]?.['userActionSetId'], 1200001234);
	assert.equal(forwardedCalls[0]?.['clickId'], 'wx0im5kwh44gh2yq');
	assert.equal(forwardedCalls[0]?.['outerActionId'], expectedOuterId);
	assert.equal(forwardedCalls[0]?.['nonce'], 'fixednonce0123456789abcdef');

	// Second identical click must be deduplicated without another upstream call.
	const second = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => null,
		dedupCache,
		memoryRateLimiter,
		forwardConversion,
		now: () => 1_766_900_006_000,
	});
	assert.equal(second.status, 200);
	const secondJson = (await second.json()) as Record<string, unknown>;
	assert.equal(secondJson['ok'], true);
	assert.equal(secondJson['deduplicated'], true);
	assert.equal(secondJson['outerActionId'], expectedOuterId);
	assert.equal(forwardedCalls.length, 1);
});

test('Tencent conversion route releases dedup lock on upstream failure and allows retry', async () => {
	const dedupCache = new MemoryTencentDedupCache();
	const memoryRateLimiter = new MemoryRateLimiter();
	let attempt = 0;

	const first = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => null,
		dedupCache,
		memoryRateLimiter,
		forwardConversion: async () => {
			attempt += 1;
			return { ok: false, status: 504, timedOut: true, tencentMessage: 'upstream request timed out' };
		},
	});
	assert.equal(first.status, 502);
	assert.equal(attempt, 1);

	const retry = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => null,
		dedupCache,
		memoryRateLimiter,
		forwardConversion: async () => {
			attempt += 1;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(retry.status, 200);
	assert.equal(attempt, 2);
});

test('Tencent conversion route uses Postgres outbox when available and gracefully falls back when table is unmigrated', async () => {
	const claimedOuterIds = new Set<string>();
	const finalizedUpdates: string[] = [];
	const mockPg = {
		query: async (sql: string, values?: unknown[]) => {
			if (sql.includes('insert into ad_download_attributions')) {
				return { rows: [] };
			}
			if (sql.includes('insert into ad_conversion_outbox')) {
				const outerId = String(values?.[0] ?? '');
				if (claimedOuterIds.has(outerId)) return { rows: [] };
				claimedOuterIds.add(outerId);
				return { rows: [{ outer_action_id: outerId }] };
			}
			if (sql.includes('update ad_conversion_outbox')) {
				finalizedUpdates.push(String(values?.[0] ?? ''));
				return { rows: [] };
			}
			return { rows: [] };
		},
	};

	let upstreamCalls = 0;
	const first = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		forwardConversion: async () => {
			upstreamCalls += 1;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(first.status, 200);
	assert.equal(upstreamCalls, 1);
	assert.equal(finalizedUpdates.length, 1);

	const dup = await handleTencentConversionRequest(createRequest(), {
		env: BASE_ENV,
		getPool: () => mockPg,
		enforceRateLimit: async () => 'allowed',
		forwardConversion: async () => {
			upstreamCalls += 1;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(dup.status, 200);
	const dupJson = (await dup.json()) as Record<string, unknown>;
	assert.equal(dupJson['deduplicated'], true);
	assert.equal(upstreamCalls, 1);

	// Unmigrated DB (42P01) falls back cleanly to in-memory dedup without failing the conversion.
	const unmigratedPg = {
		query: async () => {
			const err = new Error('relation "ad_download_attributions" does not exist') as Error & { code?: string };
			err.code = '42P01';
			throw err;
		},
	};
	const fallbackRes = await handleTencentConversionRequest(createRequest({ body: { gdtVid: 'wx_fallback_001' } }), {
		env: BASE_ENV,
		getPool: () => unmigratedPg,
		enforceRateLimit: async () => 'allowed',
		dedupCache: new MemoryTencentDedupCache(),
		forwardConversion: async () => {
			upstreamCalls += 1;
			return { ok: true, status: 200, tencentCode: 0 };
		},
	});
	assert.equal(fallbackRes.status, 200);
	assert.equal(upstreamCalls, 2);
});

test('Tencent conversion route returns 429 without forwarding when rate limited', async () => {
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
