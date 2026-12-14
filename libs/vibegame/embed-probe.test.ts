import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import test from 'node:test';
import { SITE_URL } from '../seo/site.ts';
import {
	type EmbedProbeDeps,
	probeEmbeddability,
	type SafeHttpRequest,
	type SafeRequestOptions,
} from './embed-probe.ts';
import type { LookupAll } from './url-safety.ts';

type MockResponse = {
	status: number;
	headers?: Record<string, string | string[]>;
	error?: Error;
	hang?: boolean;
	destroyed?: boolean;
};

const ipv4 = (...octets: number[]) => octets.join('.');
const publicIpv4 = ipv4(93, 184, 216, 34);
const loopbackIpv4 = ipv4(127, 0, 0, 1);

function lookupReturning(...addresses: string[]): LookupAll {
	return async () => addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }));
}

function requestQueue(responses: MockResponse[]) {
	const calls: Array<{ url: URL; options: SafeRequestOptions; method: string | undefined }> = [];
	const request = ((url: URL, options: SafeRequestOptions, callback: (response: IncomingMessage) => void) => {
		calls.push({ url, options, method: options.method });
		const req = new EventEmitter() as EventEmitter & {
			setTimeout: (ms: number, handler: () => void) => void;
			end: () => void;
			destroy: (error?: Error) => void;
		};
		let timeoutHandler: (() => void) | undefined;
		req.setTimeout = (_ms, handler) => {
			timeoutHandler = handler;
		};
		req.destroy = (error) => {
			if (error) req.emit('error', error);
		};
		req.end = () => {
			const next = responses.shift();
			if (!next) {
				req.emit('error', new Error('unexpected extra request'));
				return;
			}
			if (next.error) {
				req.emit('error', next.error);
				return;
			}
			if (next.hang) {
				timeoutHandler?.();
				return;
			}
			const response = {
				statusCode: next.status,
				headers: next.headers ?? {},
				destroy: () => {
					next.destroyed = true;
				},
			} as unknown as IncomingMessage;
			callback(response);
		};
		return req;
	}) as unknown as SafeHttpRequest;
	return { request, calls, responses };
}

const fixedNow = () => new Date('2026-12-09T00:00:00.000Z');
const officialOrigin = new URL(SITE_URL).origin;

test('HEAD 200 without framing restrictions is embeddable and pins the validated address', async () => {
	const mock = requestQueue([{ status: 200 }]);
	const result = await probeEmbeddability('https://game.example/', {
		lookup: lookupReturning(publicIpv4),
		request: mock.request,
		now: fixedNow,
	});
	assert.deepEqual(result, { ok: true, status: 200, checkedAt: '2026-12-09T00:00:00.000Z' });
	assert.equal(mock.calls[0]?.method, 'HEAD');
	assert.equal(mock.calls[0]?.options.servername, 'game.example');
	assert.equal((mock.calls[0]?.options.headers as Record<string, string>)?.['host'], 'game.example');

	const lookup = mock.calls[0]?.options.lookup as (
		hostname: string,
		options: { all: boolean },
		callback: (
			error: Error | null,
			address: string | Array<{ address: string; family: number }>,
			family?: number,
		) => void,
	) => void;
	const pinned = await new Promise<{ address: string; family: number }>((resolve, reject) => {
		lookup('game.example', { all: true }, (error, address) => {
			if (error) reject(error);
			else {
				const first = (address as Array<{ address: string; family: number }>)[0];
				if (!first) reject(new Error('missing pinned address'));
				else resolve(first);
			}
		});
	});
	assert.deepEqual(pinned, { address: publicIpv4, family: 4 });
});

test('official origins cannot be embedded or reached through redirects', async () => {
	const direct = await probeEmbeddability('https://sealos.cn/', {
		lookup: lookupReturning(publicIpv4),
		request: (() => {
			throw new Error('official origin must not be requested');
		}) as SafeHttpRequest,
	});
	assert.equal(direct.ok, false);
	assert.equal(direct.reason, 'official_origin');

	const redirect = requestQueue([{ status: 302, headers: { location: 'https://sealos.io/vibegame/rec1' } }]);
	const result = await probeEmbeddability('https://game.example/start', {
		lookup: lookupReturning(publicIpv4),
		request: redirect.request,
	});
	assert.equal(result.ok, false);
	assert.equal(result.reason, 'official_origin');
	assert.equal(redirect.calls.length, 1);
});

test('falls back from HEAD 405 or 501 to a header-only GET', async () => {
	for (const status of [405, 501]) {
		const headResponse: MockResponse = { status };
		const getResponse: MockResponse = { status: 200 };
		const mock = requestQueue([headResponse, getResponse]);
		const result = await probeEmbeddability('https://game.example/', {
			lookup: lookupReturning(publicIpv4),
			request: mock.request,
			now: fixedNow,
		});
		assert.equal(result.ok, true);
		assert.deepEqual(
			mock.calls.map((call) => call.method),
			['HEAD', 'GET'],
		);
		assert.equal(headResponse.destroyed, true);
		assert.equal(getResponse.destroyed, true);
	}
});

test('follows public redirects and revalidates every hop', async () => {
	const mock = requestQueue([{ status: 302, headers: { location: '/next' } }, { status: 200 }]);
	let lookups = 0;
	const lookup: LookupAll = async () => {
		lookups += 1;
		return [{ address: publicIpv4, family: 4 }];
	};
	const result = await probeEmbeddability('https://game.example/start', {
		lookup,
		request: mock.request,
		now: fixedNow,
	});
	assert.equal(result.ok, true);
	assert.equal(lookups, 2);
	assert.equal(mock.calls[1]?.url.href, 'https://game.example/next');
});

test('rejects a redirect to a private address before requesting it', async () => {
	const mock = requestQueue([{ status: 302, headers: { location: 'https://internal.example/' } }]);
	const lookup: LookupAll = async (hostname) => [
		{ address: hostname === 'internal.example' ? loopbackIpv4 : publicIpv4, family: 4 },
	];
	const result = await probeEmbeddability('https://game.example/', {
		lookup,
		request: ((url: URL, options: SafeRequestOptions, callback: (response: IncomingMessage) => void) => {
			if (url.hostname === 'internal.example') assert.fail('private redirect must not be requested');
			return mock.request(url, options, callback);
		}) as SafeHttpRequest,
		now: fixedNow,
	});
	assert.equal(result.ok, false);
	assert.equal(result.reason, 'private_address');
	assert.equal(mock.calls.length, 1);
});

test('stops after three redirects', async () => {
	const mock = requestQueue([
		{ status: 302, headers: { location: '/one' } },
		{ status: 302, headers: { location: '/two' } },
		{ status: 302, headers: { location: '/three' } },
		{ status: 302, headers: { location: '/four' } },
	]);
	const result = await probeEmbeddability('https://game.example/', {
		lookup: lookupReturning(publicIpv4),
		request: mock.request,
		now: fixedNow,
		maxRedirects: 3,
	});
	assert.equal(result.ok, false);
	assert.equal(result.reason, 'too_many_redirects');
});

test('rejects X-Frame-Options DENY and SAMEORIGIN', async () => {
	for (const value of ['DENY', 'SAMEORIGIN']) {
		const mock = requestQueue([{ status: 200, headers: { 'x-frame-options': value } }]);
		const result = await probeEmbeddability('https://game.example/', {
			lookup: lookupReturning(publicIpv4),
			request: mock.request,
			now: fixedNow,
		});
		assert.equal(result.ok, false);
		assert.equal(result.reason, 'x_frame_options');
	}
});

test('rejects when any CSP policy has a frame-ancestors directive that blocks the official site', async () => {
	const mock = requestQueue([
		{
			status: 200,
			headers: {
				'content-security-policy': [
					`frame-ancestors ${officialOrigin}; script-src 'self'`,
					"frame-ancestors 'none'; img-src *",
				],
			},
		},
	]);
	const result = await probeEmbeddability('https://game.example/', {
		lookup: lookupReturning(publicIpv4),
		request: mock.request,
		now: fixedNow,
	});
	assert.equal(result.ok, false);
	assert.equal(result.reason, 'frame_ancestors');
});

test('accepts CSP frame-ancestors that allows the official site, any HTTPS site, or any site', async () => {
	for (const source of [officialOrigin, 'https:', '*']) {
		const mock = requestQueue([
			{ status: 200, headers: { 'content-security-policy': `frame-ancestors ${source}` } },
		]);
		const result = await probeEmbeddability('https://game.example/', {
			lookup: lookupReturning(publicIpv4),
			request: mock.request,
			now: fixedNow,
		});
		assert.equal(result.ok, true, source);
	}
});

test('rejects CSP frame-ancestors self because the game is on another origin', async () => {
	const mock = requestQueue([{ status: 200, headers: { 'content-security-policy': "frame-ancestors 'self'" } }]);
	const result = await probeEmbeddability('https://game.example/', {
		lookup: lookupReturning(publicIpv4),
		request: mock.request,
		now: fixedNow,
	});
	assert.equal(result.ok, false);
	assert.equal(result.reason, 'frame_ancestors');
});

test('returns explicit timeout, network, and bad-status reasons', async () => {
	const cases: Array<[MockResponse, string]> = [
		[{ status: 200, hang: true }, 'timeout'],
		[{ status: 200, error: new Error('socket closed') }, 'network_error'],
		[{ status: 404 }, 'bad_status'],
	];
	for (const [response, reason] of cases) {
		const mock = requestQueue([response]);
		const result = await probeEmbeddability('https://game.example/', {
			lookup: lookupReturning(publicIpv4),
			request: mock.request,
			now: fixedNow,
			timeoutMs: 10,
		});
		assert.equal(result.ok, false);
		assert.equal(result.reason, reason);
	}
});

test('returns URL validation failures instead of throwing', async () => {
	const mock = requestQueue([]);
	const result = await probeEmbeddability('http://game.example/', {
		lookup: lookupReturning(publicIpv4),
		request: mock.request,
		now: fixedNow,
	});
	assert.equal(result.ok, false);
	assert.equal(result.reason, 'insecure_protocol');
	assert.equal(mock.calls.length, 0);
});

test('uses the injected clock for the probe timestamp', async () => {
	const mock = requestQueue([{ status: 200 }]);
	const deps: EmbedProbeDeps = {
		lookup: lookupReturning(publicIpv4),
		request: mock.request,
		now: fixedNow,
	};
	const result = await probeEmbeddability('https://game.example/', deps);
	assert.equal(result.checkedAt, '2026-12-09T00:00:00.000Z');
});
