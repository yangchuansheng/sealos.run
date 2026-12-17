import assert from 'node:assert/strict';
import test from 'node:test';
import { handleBilibiliConversionRequest } from './route.ts';

function createRequest(headers: Record<string, string> = {}): Request {
	return new Request('https://sealos.run/api/acquisition/bilibili-conversion', {
		method: 'POST',
		headers: {
			host: 'sealos.run',
			'x-forwarded-proto': 'https',
			origin: 'https://sealos.run',
			'x-real-ip': '192.0.2.1',
			'content-type': 'application/json',
			...headers,
		},
		body: JSON.stringify({
			trackId: 'track-123',
			convType: 'APP_FIRST_ACTIVE',
			convTime: 1700000000000,
		}),
	});
}

function createDb() {
	return {
		query: async () => ({ rows: [{ count: 1 }] }),
	};
}

test('Bilibili conversion route rejects cross-origin requests before rate limiting or forwarding', async () => {
	let rateLimited = false;
	let forwarded = false;
	const response = await handleBilibiliConversionRequest(createRequest({ origin: 'https://evil.test' }), {
		getPool: () => createDb(),
		enforceRateLimit: async () => {
			rateLimited = true;
			return 'allowed';
		},
		forwardConversion: async () => {
			forwarded = true;
			return { ok: true, status: 200, bilibiliCode: 0, bilibiliMessage: 'ok' };
		},
	});

	assert.equal(response.status, 403);
	assert.equal(rateLimited, false);
	assert.equal(forwarded, false);
});

test('Bilibili conversion route fails closed when the rate-limit database is unavailable', async () => {
	const response = await handleBilibiliConversionRequest(createRequest(), {
		getPool: () => null,
	});

	assert.equal(response.status, 503);
});

test('Bilibili conversion route returns 429 without forwarding when rate limited', async () => {
	let forwarded = false;
	const response = await handleBilibiliConversionRequest(createRequest(), {
		getPool: () => createDb(),
		enforceRateLimit: async () => 'rate_limited',
		forwardConversion: async () => {
			forwarded = true;
			return { ok: true, status: 200, bilibiliCode: 0, bilibiliMessage: 'ok' };
		},
	});

	assert.equal(response.status, 429);
	assert.equal(forwarded, false);
});

test('Bilibili conversion route trusts x-real-ip before x-forwarded-for and forwards allowed conversions', async () => {
	let rateLimitKey: string | undefined;
	let forwardedIp: string | undefined;
	const response = await handleBilibiliConversionRequest(
		createRequest({ 'x-forwarded-for': '203.0.113.9', 'x-real-ip': '192.0.2.1' }),
		{
			getPool: () => createDb(),
			enforceRateLimit: async (params) => {
				rateLimitKey = params.rawKey;
				return 'allowed';
			},
			forwardConversion: async (params) => {
				forwardedIp = params.clientIp;
				return { ok: true, status: 200, bilibiliCode: 0, bilibiliMessage: 'ok' };
			},
		},
	);

	assert.equal(response.status, 200);
	assert.equal(rateLimitKey, '192.0.2.1');
	assert.equal(forwardedIp, '192.0.2.1');
});
