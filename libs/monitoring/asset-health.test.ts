import assert from 'node:assert/strict';
import test from 'node:test';
import {
	ASSET_ALERT_FAILURE_THRESHOLD,
	createInitialAssetHealthState,
	DEFAULT_ASSET_CHECK_PAGES,
	extractPageAssetUrls,
	findSvgOptimizerUrls,
	runAssetHealthCheck,
} from './asset-health.ts';

const htmlResponse = (body: string): Response =>
	new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
const imageResponse = (): Response => new Response('x', { status: 200, headers: { 'content-type': 'image/png' } });
const notFoundResponse = (): Response =>
	new Response('nope', { status: 404, headers: { 'content-type': 'text/html' } });

function createRouteFetch(routes: Record<string, (url: string) => Response>) {
	const requested: string[] = [];
	const fetchImpl = async (url: string | URL | Request): Promise<Response> => {
		const target = String(url);
		requested.push(target);
		const route = Object.keys(routes).find((prefix) => target.startsWith(prefix));
		if (!route) {
			throw new Error(`unexpected fetch ${target}`);
		}
		const handler = routes[target] ?? routes[route];
		if (!handler) {
			throw new Error(`unexpected fetch ${target}`);
		}
		return handler(target);
	};
	return { fetchImpl, requested };
}

type LoggerSpy = { warns: string[]; errors: string[] };
const createLoggerSpy = (): LoggerSpy & Pick<Console, 'warn' | 'error'> => {
	const spy: LoggerSpy = { warns: [], errors: [] };
	return {
		warn: (message: string) => {
			spy.warns.push(message);
		},
		error: (message: string) => {
			spy.errors.push(message);
		},
		...spy,
	} as LoggerSpy & Pick<Console, 'warn' | 'error'>;
};

test('extractPageAssetUrls extracts media, optimizer, srcset and JSON-escaped URLs with dedupe', () => {
	const html = [
		'<html><body>',
		'<img src="/_next/static/media/hero.abc123.png">',
		'<img srcset="/_next/static/media/a.def.png 1x, /_next/static/media/b.456.png 2x">',
		'<img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fc.789.png&amp;w=1080&amp;q=75">',
		'<script>self.__next_f.push([1,"xxx\\/_next\\/static\\/media\\/d.012.png\\""])</script>',
		'<img src="/_next/static/media/hero.abc123.png">',
		'<a href="/_not_next/static/media/e.png">skip</a>',
		'</body></html>',
	].join('');

	const { mediaUrls, optimizerUrls } = extractPageAssetUrls(html);

	assert.deepEqual(mediaUrls, [
		'/_next/static/media/hero.abc123.png',
		'/_next/static/media/a.def.png',
		'/_next/static/media/b.456.png',
		'/_next/static/media/d.012.png',
	]);
	assert.deepEqual(optimizerUrls, ['/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fc.789.png&w=1080&q=75']);
});

test('findSvgOptimizerUrls matches svg targets and ignores png or missing url params', () => {
	const urls = [
		'/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fa.123.svg&w=640&q=75',
		'/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fb.456.SVG',
		'/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fc.789.png&w=1080&q=75',
		'/_next/image?w=640&q=75',
		'/_next/static/media/a.123.svg',
	];

	assert.deepEqual(findSvgOptimizerUrls(urls), [
		'/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fa.123.svg&w=640&q=75',
		'/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fb.456.SVG',
	]);
});

test('DEFAULT_ASSET_CHECK_PAGES covers the main live routes and threshold is 2', () => {
	assert.equal(ASSET_ALERT_FAILURE_THRESHOLD, 2);
	assert.ok(DEFAULT_ASSET_CHECK_PAGES.includes('/'));
	assert.ok(DEFAULT_ASSET_CHECK_PAGES.includes('/blog'));
});

function createHealthySiteFetch() {
	return createRouteFetch({
		'https://site.example/_next/': () => imageResponse(),
		'https://site.example/blog': () =>
			htmlResponse(
				'<a href="/blog/deploy-guide">guide</a><a href="/blog/page">pager</a><a href="/blog/category">cat</a><a href="/blog/run-app">run</a>',
			),
		'https://site.example/': () =>
			htmlResponse(
				'<img src="/_next/static/media/hero.abc.png"><img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fhero.abc.png&w=1080&q=75">',
			),
	});
}

test('runAssetHealthCheck with a fully healthy site checks assets, follows blog links, and never alerts', async () => {
	const { fetchImpl, requested } = createHealthySiteFetch();
	const logger = createLoggerSpy();
	const notifyCalls: string[] = [];

	const { result, state } = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/', '/blog'],
		notify: async (text) => {
			notifyCalls.push(text);
		},
		state: createInitialAssetHealthState(),
		logger,
	});

	assert.equal(result.failedAssets.length, 0);
	assert.equal(result.pageFailures.length, 0);
	assert.equal(result.svgOptimizerUrls.length, 0);
	assert.equal(result.checkedAssets, 2);
	assert.equal(result.optimizerChecked, 1);
	assert.match(result.summary, /^\[asset-health\]/);
	assert.match(result.summary, /failed=0/);
	assert.equal(state.alerted, false);
	assert.equal(state.lastAlertAtMs, null);
	assert.equal(notifyCalls.length, 0);
	assert.equal(logger.warns.length, 1);
	assert.equal(logger.errors.length, 0);
	// blog page link discovery skips page/category and follows the two real posts
	assert.ok(requested.includes('https://site.example/blog/deploy-guide'));
	assert.ok(requested.includes('https://site.example/blog/run-app'));
	assert.equal(requested.includes('https://site.example/blog/page'), false);
	assert.equal(requested.includes('https://site.example/blog/category'), false);
});

test('runAssetHealthCheck raises an alert once failures reach the threshold and cools down afterwards', async () => {
	let siteBroken = true;
	const { fetchImpl } = createRouteFetch({
		'https://site.example/': () =>
			siteBroken
				? htmlResponse(
						'<img src="/_next/static/media/a.1.png"><img src="/_next/static/media/b.2.png"><img src="/_next/static/media/c.3.png">',
					)
				: htmlResponse('<img src="/_next/static/media/a.1.png">'),
		'https://site.example/_next/static/media/a.1.png': () => imageResponse(),
		'https://site.example/_next/static/media/b.2.png': () => (siteBroken ? notFoundResponse() : imageResponse()),
		'https://site.example/_next/static/media/c.3.png': () => (siteBroken ? notFoundResponse() : imageResponse()),
	});
	const logger = createLoggerSpy();
	const notifyCalls: string[] = [];
	const nowMs = 1_000_000;

	const first = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		notify: async (text) => {
			notifyCalls.push(text);
		},
		state: createInitialAssetHealthState(),
		nowMs,
		logger,
	});

	assert.equal(first.result.failedAssets.length, 2);
	assert.equal(first.result.failedAssets[0]?.status, 404);
	assert.equal(first.state.alerted, true);
	assert.equal(first.state.lastAlertAtMs, nowMs);
	assert.equal(notifyCalls.length, 1);
	assert.match(notifyCalls[0] ?? '', /^\[官网图片\/优化器告警\]/);
	assert.match(notifyCalls[0] ?? '', /HTTP 404/);

	const second = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		notify: async (text) => {
			notifyCalls.push(text);
		},
		state: first.state,
		nowMs: nowMs + 60 * 60 * 1000,
		logger,
	});
	assert.equal(second.state.alerted, true);
	assert.equal(second.state.lastAlertAtMs, nowMs, 'cooldown keeps the previous alert timestamp');
	assert.equal(notifyCalls.length, 1, 'no duplicate alert inside the cooldown window');

	siteBroken = false;
	const recovered = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		notify: async (text) => {
			notifyCalls.push(text);
		},
		state: second.state,
		nowMs: nowMs + 2 * 60 * 60 * 1000,
		logger,
	});
	assert.equal(recovered.state.alerted, false);
	assert.equal(recovered.state.lastAlertAtMs, null);
	assert.equal(notifyCalls.length, 2);
	assert.match(notifyCalls[1] ?? '', /^\[官网图片\/优化器恢复\]/);
});

test('runAssetHealthCheck flags svg optimizer urls as defects and alerts even when they return 200', async () => {
	const { fetchImpl } = createRouteFetch({
		'https://site.example/_next/image?': (url) =>
			url.includes('broken.png') ? notFoundResponse() : imageResponse(),
		'https://site.example/': () =>
			htmlResponse(
				'<img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fa.svg&w=640&q=75"><img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fbroken.png&w=1080&q=75">',
			),
	});
	const notifyCalls: string[] = [];

	const { result, state } = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		notify: async (text) => {
			notifyCalls.push(text);
		},
		state: createInitialAssetHealthState(),
		nowMs: 5_000,
		logger: createLoggerSpy(),
	});

	assert.equal(result.svgOptimizerUrls.length, 1);
	assert.equal(result.failedAssets.length, 1);
	assert.equal(result.failedOptimizerUrls.length, 1);
	assert.equal(result.optimizerChecked, 2);
	assert.equal(state.alerted, true);
	assert.equal(notifyCalls.length, 1);
});

test('runAssetHealthCheck records page failures and keeps alerting through notify errors without crashing', async () => {
	const { fetchImpl } = createRouteFetch({
		'https://site.example/missing': () => new Response('gone', { status: 404 }),
		'https://site.example/gone': () => new Response('gone', { status: 500 }),
	});
	const logger = createLoggerSpy();
	let notifyAttempts = 0;
	const notify = async (): Promise<void> => {
		notifyAttempts += 1;
		throw new Error('feishu down');
	};

	const first = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/missing', '/gone'],
		notify,
		state: createInitialAssetHealthState(),
		nowMs: 10_000,
		logger,
	});
	assert.equal(first.result.checkedPages, 2);
	assert.equal(first.result.pageFailures.length, 2);
	assert.match(first.result.pageFailures[0] ?? '', /\/missing/);
	assert.match(first.result.pageFailures[0] ?? '', /404/);
	assert.equal(first.state.alerted, true);
	assert.equal(first.state.lastAlertAtMs, null, 'failed delivery must not advance the alert timestamp');
	assert.equal(notifyAttempts, 1);
	assert.equal(logger.errors.length, 1);

	const second = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/missing', '/gone'],
		notify,
		state: first.state,
		nowMs: 20_000,
		logger,
	});
	assert.equal(notifyAttempts, 2, 'delivery is retried on the next cycle after a failure');
	assert.equal(second.state.lastAlertAtMs, null);
});

test('runAssetHealthCheck without notify still tracks the alerted flag via logger', async () => {
	const { fetchImpl } = createRouteFetch({
		'https://site.example/_next/': () => notFoundResponse(),
		'https://site.example/': () =>
			htmlResponse('<img src="/_next/static/media/x.png"><img src="/_next/static/media/y.png">'),
	});
	const logger = createLoggerSpy();

	const first = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		state: createInitialAssetHealthState(),
		nowMs: 1,
		logger,
	});
	assert.equal(first.state.alerted, true);
	assert.equal(first.state.lastAlertAtMs, null);
	assert.ok(logger.warns.some((entry) => entry.startsWith('[asset-health]')));

	const second = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		state: first.state,
		nowMs: 2,
		logger,
	});
	assert.equal(second.state.alerted, true, 'without notify the alerted flag stays on until problems clear');

	const healthy = createRouteFetch({
		'https://site.example/_next/': () => imageResponse(),
		'https://site.example/': () => htmlResponse('<img src="/_next/static/media/x.png">'),
	});
	const third = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl: healthy.fetchImpl,
		pagePaths: ['/'],
		state: second.state,
		nowMs: 3,
		logger,
	});
	assert.equal(third.state.alerted, false);
	assert.equal(third.state.lastAlertAtMs, null);
});

test('runAssetHealthCheck caps asset requests at 60 entries', async () => {
	const imgTags = Array.from({ length: 70 }, (_, i) => `<img src="/_next/static/media/n${i}.h.png">`).join('');
	const { fetchImpl, requested } = createRouteFetch({
		'https://site.example/_next/': () => imageResponse(),
		'https://site.example/': () => htmlResponse(imgTags),
	});

	const { result } = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		state: createInitialAssetHealthState(),
		logger: createLoggerSpy(),
	});

	assert.equal(result.checkedAssets, 60);
	assert.equal(requested.filter((url) => url.includes('/_next/static/media/')).length, 60);
});

test('runAssetHealthCheck never mutates the caller-provided state object', async () => {
	const { fetchImpl } = createRouteFetch({
		'https://site.example/': () => htmlResponse('<img src="/_next/static/media/x.png">'),
		'https://site.example/_next/': () => notFoundResponse(),
	});
	const state = Object.freeze(createInitialAssetHealthState());

	await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		state,
		logger: createLoggerSpy(),
	});

	assert.deepEqual(state, { lastAlertAtMs: null, alerted: false });
});

test('createInitialAssetHealthState starts clean', () => {
	assert.deepEqual(createInitialAssetHealthState(), { lastAlertAtMs: null, alerted: false });
});

test('extractPageAssetUrls keeps image media only and excludes woff2/woff/ttf/mp4 files even with query strings', () => {
	const html = [
		'<link rel="preload" as="font" type="font/woff2" href="/_next/static/media/f1.abc.woff2">',
		'<link rel="preload" as="font" href="/_next/static/media/f2.abc.woff">',
		'<link href="/_next/static/media/f3.abc.ttf">',
		'<video src="/_next/static/media/clip.abc.mp4"></video>',
		'<img src="/_next/static/media/a.abc.png?x=1" srcset="/_next/static/media/b.def.webp 1x, /_next/static/media/c.123.SVG 2x">',
		'<img src="/_next/static/media/d.456.jpg"><img src="/_next/static/media/e.789.avif"><img src="/_next/static/media/f.ico">',
	].join('');
	const { mediaUrls } = extractPageAssetUrls(html);
	assert.deepEqual(mediaUrls, [
		'/_next/static/media/a.abc.png?x=1',
		'/_next/static/media/b.def.webp',
		'/_next/static/media/c.123.SVG',
		'/_next/static/media/d.456.jpg',
		'/_next/static/media/e.789.avif',
		'/_next/static/media/f.ico',
	]);
});

test('runAssetHealthCheck ignores font preload links and never pages on font/woff2 content-type', async () => {
	const html =
		'<link rel="preload" as="font" href="/_next/static/media/font.abc.woff2"><img src="/_next/static/media/pic.abc.png">';
	const requested: string[] = [];
	const fetchImpl = async (url: string | URL | Request): Promise<Response> => {
		const target = String(url);
		requested.push(target);
		if (target.includes('/_next/static/media/font.')) {
			return new Response('font', { status: 200, headers: { 'content-type': 'font/woff2' } });
		}
		if (target.includes('/_next/')) {
			return imageResponse();
		}
		return htmlResponse(html);
	};
	const notifications: string[] = [];
	const { result, state } = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		notify: async (text: string) => {
			notifications.push(text);
		},
		logger: { warn() {}, error() {} },
	});

	assert.equal(result.checkedAssets, 1);
	assert.deepEqual(result.failedAssets, []);
	assert.equal(notifications.length, 0);
	assert.equal(state.alerted, false);
	assert.equal(
		requested.some((url) => url.includes('.woff2')),
		false,
	);
});

test('runAssetHealthCheck suppresses phantom recovery and never claims 0 failures while 1 problem persists', async () => {
	let activeBadImages = ['a', 'b'];
	let deliveryOk = false;
	const delivered: string[] = [];
	const makeFetch = (): typeof fetch =>
		(async (url: string | URL | Request) => {
			const target = String(url);
			if (!target.includes('/_next/')) {
				return htmlResponse('<img src="/_next/static/media/a.png"><img src="/_next/static/media/b.png">');
			}
			const name = target.includes('a.png') ? 'a' : 'b';
			return activeBadImages.includes(name) ? notFoundResponse() : imageResponse();
		}) as typeof fetch;
	const notify = async (text: string): Promise<void> => {
		if (!deliveryOk) throw new Error('feishu down');
		delivered.push(text);
	};
	const logger = createLoggerSpy();

	const s1 = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl: makeFetch(),
		pagePaths: ['/'],
		notify,
		state: createInitialAssetHealthState(),
		nowMs: 1_000,
		logger,
	});
	assert.equal(delivered.length, 0);
	// Site heals before any alert ever reached chat -> must NOT emit recovery notice.
	activeBadImages = [];
	const s2 = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl: makeFetch(),
		pagePaths: ['/'],
		notify,
		state: s1.state,
		nowMs: 2_000,
		logger,
	});
	assert.equal(delivered.length, 0, 'no recovery notice for an incident the chat was never told about');
	assert.equal(s2.state.alerted, false);

	// Incident announced (2 broken) -> heals partially to 1 broken -> must NOT emit 失败数 0 recovery and must keep alerted.
	activeBadImages = ['a', 'b'];
	deliveryOk = true;
	const a1 = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl: makeFetch(),
		pagePaths: ['/'],
		notify,
		state: createInitialAssetHealthState(),
		nowMs: 10_000,
		logger,
	});
	assert.equal(delivered.length, 1);
	activeBadImages = ['a'];
	const a2 = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl: makeFetch(),
		pagePaths: ['/'],
		notify,
		state: a1.state,
		nowMs: 20_000,
		logger,
	});
	assert.equal(a2.result.failedAssets.length, 1);
	assert.equal(delivered.length, 1, 'no false recovery notice while 1 problem still fails');
	assert.equal(a2.state.alerted, true, 'incident stays open until fully recovered');
	// Fully heals -> exactly one recovery notice with 失败数 0.
	activeBadImages = [];
	const a3 = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl: makeFetch(),
		pagePaths: ['/'],
		notify,
		state: a2.state,
		nowMs: 30_000,
		logger,
	});
	assert.equal(delivered.length, 2);
	assert.match(delivered[1] ?? '', /恢复/);
	assert.equal(a3.state.alerted, false);
	assert.equal(a3.state.lastAlertAtMs, null);
});

test('runAssetHealthCheck monitors allowlisted blog object storage images and never probes arbitrary external origins', async () => {
	const blogBase = 'https://objectstorageapi.bja.sealos.run/mnq92rtf-showcase';
	const bad1 = `${blogBase}/blog/images/bad1.png`;
	const bad2 = `${blogBase}/blog/images/bad2.png`;
	const thirdParty = 'https://unrelated-third-party.example/pic.png';
	const requested: string[] = [];
	const fetchImpl = async (url: string | URL | Request): Promise<Response> => {
		const target = String(url);
		requested.push(target);
		if (target === bad1 || target === bad2) return notFoundResponse();
		if (target.startsWith('https://objectstorageapi.bja.sealos.run/')) return imageResponse();
		if (target.includes('/_next/')) return imageResponse();
		return htmlResponse(
			`<img src="${bad1}"><img src="${bad2}"><img src="${thirdParty}"><img src="https://objectstorageapi.bja.sealos.run/other-bucket/skip.png">`,
		);
	};
	const notifyCalls: string[] = [];
	const { result } = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		remoteImagePrefixes: [`${blogBase}/blog/images/`],
		notify: async (text) => {
			notifyCalls.push(text);
		},
		state: createInitialAssetHealthState(),
		logger: createLoggerSpy(),
	});
	assert.ok(
		result.failedAssets.some((f) => f.url.includes(bad1)),
		'blog storage 404 image must be reported',
	);
	assert.ok(
		result.failedAssets.some((f) => f.url.includes(bad2)),
		'second blog storage 404 image must be reported',
	);
	assert.equal(requested.includes(thirdParty), false, 'unrelated third-party images must never be probed');
	assert.equal(
		requested.some((u) => u.includes('other-bucket')),
		false,
		'paths outside BLOG_S3_PUBLIC_BASE_URL path prefix must not be probed',
	);
	assert.ok(notifyCalls.length >= 1, 'broken blog storage images trigger Feishu alert');
});

test('runAssetHealthCheck prioritizes optimizer urls within the asset budget so optimizer failures are counted', async () => {
	const mediaTags = Array.from({ length: 65 }, (_, i) => `<img src="/_next/static/media/m${i}.png">`).join('');
	const optimizerTags = Array.from(
		{ length: 4 },
		(_, i) => `<img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fm${i}.png&amp;w=640&amp;q=75">`,
	).join('');
	const { fetchImpl } = createRouteFetch({
		'https://site.example/_next/': () => imageResponse(),
		'https://site.example/': () => htmlResponse(mediaTags + optimizerTags),
	});

	const { result } = await runAssetHealthCheck({
		baseUrl: 'https://site.example',
		fetchImpl,
		pagePaths: ['/'],
		state: createInitialAssetHealthState(),
		logger: createLoggerSpy(),
	});

	assert.equal(result.checkedAssets, 60);
	assert.equal(result.optimizerChecked, 4, 'all 4 optimizer urls must be probed even when media urls exceed the cap');
});
