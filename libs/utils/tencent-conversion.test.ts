import assert from 'node:assert/strict';
import test from 'node:test';
import {
	buildTencentApiUrl,
	buildTencentUserActionsPayload,
	extractTencentClickAttribution,
	forwardTencentConversion,
	isTencentCnDeployment,
	isTencentCnHref,
	normalizeTencentActionType,
	normalizeTencentOuterActionId,
	parseWeixinAdInfo,
	readPersistedTencentAttribution,
	reportTencentDownloadConversion,
	resolveDesktopDownloadUrl,
	resolveTencentClick,
	sendBrowserTencentConversion,
	syncTencentAttribution,
	TENCENT_ACTIVE_SESSION_STORAGE_KEY,
	TENCENT_ADS_API_ENDPOINT,
	TENCENT_ATTRIBUTION_COOKIE,
	TENCENT_ATTRIBUTION_STORAGE_KEY,
	TENCENT_ATTRIBUTION_TTL_MS,
	TENCENT_CONVERSION_ROUTE,
	TENCENT_DEFAULT_ACTION_TYPE,
	TENCENT_REPORTED_STORAGE_KEY,
	type TencentConversionClientPayload,
	type TencentStorageLike,
} from './tencent-conversion.ts';

const VALID_WIN_INSTALLER =
	'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.9.13/Sealos-Desktop-0.9.13-win-x64.exe';
const VALID_MAC_INSTALLER =
	'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.9.13/Sealos-Desktop-0.9.13-mac-arm64.dmg';

function createMemoryStorage(options: { throwOnWrite?: boolean; throwOnRead?: boolean } = {}): TencentStorageLike & {
	data: Map<string, string>;
} {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (key: string) => {
			if (options.throwOnRead) throw new Error('storage read blocked');
			return data.get(key) ?? null;
		},
		setItem: (key: string, value: string) => {
			if (options.throwOnWrite) throw new Error('storage write blocked');
			data.set(key, value);
		},
		removeItem: (key: string) => {
			data.delete(key);
		},
	};
}

test('extractTencentClickAttribution prioritizes gdt_vid > qz_gdt > non-zero weixinadinfo traceId and rejects wx_aid-only or zero-trace weixinadinfo', () => {
	const now = 1_766_900_000_000;
	const full = extractTencentClickAttribution(
		'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq&qz_gdt=qz999888&weixinadinfo=180662151515.traceABC.0.0&wx_aid=180662151515&utm_source=tencent-mp-pc#top',
		{ now },
	);
	assert.deepEqual(full, {
		version: 1,
		clickId: 'wx0im5kwh44gh2yq',
		clickIdType: 'gdt_vid',
		gdtVid: 'wx0im5kwh44gh2yq',
		qzGdt: 'qz999888',
		weixinadinfo: '180662151515.traceABC.0.0',
		landingUrl:
			'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq&qz_gdt=qz999888&weixinadinfo=180662151515.traceABC.0.0&wx_aid=180662151515&utm_source=tencent-mp-pc',
		capturedAt: now,
	});

	const qzOnly = extractTencentClickAttribution(
		'https://sealos.cn/?qz_gdt=qz_click_001&weixinadinfo=180680173713.traceXYZ.0.0&wx_aid=180680173713',
		{ now },
	);
	assert.equal(qzOnly?.clickId, 'qz_click_001');
	assert.equal(qzOnly?.clickIdType, 'qz_gdt');

	const weixinInfoWithTrace = extractTencentClickAttribution(
		'https://sealos.cn/skills?weixinadinfo=180662151515.trace_from_wxinfo.0.0',
		{ now },
	);
	assert.equal(weixinInfoWithTrace?.clickId, 'trace_from_wxinfo');
	assert.equal(weixinInfoWithTrace?.clickIdType, 'weixinadinfo');
	assert.deepEqual(parseWeixinAdInfo('180662151515.trace_123.0.0'), {
		traceId: 'trace_123',
	});

	// Ad-level wx_aid and zero-trace weixinadinfo must never produce a per-click attribution ID.
	assert.equal(extractTencentClickAttribution('https://sealos.cn/?wx_aid=180662151515', { now }), undefined);
	assert.equal(
		extractTencentClickAttribution('https://sealos.cn/skills?weixinadinfo=180662151515.0.0', { now }),
		undefined,
	);
	assert.equal(
		extractTencentClickAttribution('https://sealos.cn/skills?weixinadinfo=180662151515', { now }),
		undefined,
	);
	assert.equal(resolveTencentClick({ weixinadinfo: '180662151515.0.0' }), undefined);
	assert.equal(resolveTencentClick({ weixinadinfo: 'dotless_no_trace' }), undefined);

	// Rejects unreplaced macros, empty values, control chars, and non-Tencent URLs.
	assert.equal(extractTencentClickAttribution('https://sealos.cn/?gdt_vid=__GDT_VID__&qz_gdt={qz_gdt}'), undefined);
	assert.equal(extractTencentClickAttribution('https://sealos.cn/?gdt_vid=bad%00id'), undefined);
	assert.equal(extractTencentClickAttribution('https://sealos.cn/downloads?utm_source=bing'), undefined);
});

test('CN-only domain and deployment scope guards strictly reject overseas sites', () => {
	for (const cnHref of [
		'https://sealos.cn/',
		'https://www.sealos.cn/downloads?gdt_vid=wx12345678',
		'https://sealos.run/skills?qz_gdt=qz12345678',
		'https://www.sealos.run/',
	]) {
		assert.equal(isTencentCnHref(cnHref), true, cnHref);
	}

	for (const disallowed of [
		'https://sealos.io/?gdt_vid=wx12345678',
		'https://www.sealos.io/downloads?gdt_vid=wx12345678',
		'https://sealos.app/?qz_gdt=qz12345678',
		'https://hzh.sealos.run/?gdt_vid=wx12345678',
		'https://sealos.cn.attacker.test/?gdt_vid=wx12345678',
		'http://sealos.cn/?gdt_vid=wx12345678',
		'https://sealos.cn:3000/?gdt_vid=wx12345678',
	]) {
		assert.equal(isTencentCnHref(disallowed), false, disallowed);
		assert.equal(extractTencentClickAttribution(disallowed), undefined, disallowed);
	}

	assert.equal(isTencentCnDeployment({ NEXT_PUBLIC_APP_URL: 'https://sealos.cn' }), true);
	assert.equal(isTencentCnDeployment({ NEXT_PUBLIC_APP_URL: 'https://sealos.io' }), false);
	assert.equal(isTencentCnDeployment({ NEXT_PUBLIC_APP_URL: 'https://cloud.sealos.app' }), false);
	assert.equal(
		isTencentCnDeployment({ NEXT_PUBLIC_APP_URL: 'https://sealos.cn', TENCENT_ADS_CONVERSION_ENABLED: '0' }),
		false,
	);
	assert.equal(isTencentCnDeployment({ TENCENT_ADS_CONVERSION_ENABLED: 'false' }), false);
});

test('triple-layer persistence recovers attribution across storage fallbacks while scoping replaceState strictly to active tab session', () => {
	const now = 1_766_900_000_000;
	const local = createMemoryStorage();
	const activeTabSession = createMemoryStorage();
	const writtenCookies: string[] = [];

	// Step 1: Land on sealos.cn inside active tab with gdt_vid.
	const landed = syncTencentAttribution({
		href: 'https://sealos.cn/?gdt_vid=wx_pc_click_01&wx_aid=180662151515&utm_source=tencent-mp-pc',
		localStorage: local,
		sessionStorage: activeTabSession,
		writeCookie: (value) => writtenCookies.push(value),
		now: () => now,
	});
	assert.equal(landed?.clickId, 'wx_pc_click_01');
	assert.equal(local.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY), true);
	assert.equal(activeTabSession.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY), true);
	assert.equal(activeTabSession.data.has(TENCENT_ACTIVE_SESSION_STORAGE_KEY), true);
	assert.equal(writtenCookies.length, 1);
	assert.match(
		writtenCookies[0] ?? '',
		new RegExp(`^${TENCENT_ATTRIBUTION_COOKIE}=[A-Za-z0-9_-]+; Domain=sealos\\.cn;`),
	);

	// Step 2: Same active tab navigation to /downloads restores gdt_vid onto URL.
	let activeTabReplacedUrl: string | undefined;
	const navigated = syncTencentAttribution({
		href: 'https://sealos.cn/downloads?from=/#windows',
		localStorage: local,
		sessionStorage: activeTabSession,
		cookie: writtenCookies[0]?.split(';')[0],
		writeCookie: (value) => writtenCookies.push(value),
		replaceUrl: (next) => {
			activeTabReplacedUrl = next;
		},
		now: () => now + 5000,
	});
	assert.equal(
		navigated?.landingUrl,
		'https://sealos.cn/?gdt_vid=wx_pc_click_01&wx_aid=180662151515&utm_source=tencent-mp-pc',
	);
	assert.equal(activeTabReplacedUrl, '/downloads?from=%2F&gdt_vid=wx_pc_click_01#windows');

	// Step 3: Fresh tab during 7-day window (empty sessionStorage, localStorage + cookie still present)
	// retains attribution for download reporting but MUST NOT inject click IDs into the address bar.
	const newTabSession = createMemoryStorage();
	let newTabReplacedUrl: string | undefined;
	const inNewTab = syncTencentAttribution({
		href: 'https://sealos.cn/blog/some-post',
		localStorage: local,
		sessionStorage: newTabSession,
		cookie: writtenCookies[0]?.split(';')[0],
		writeCookie: (value) => writtenCookies.push(value),
		replaceUrl: (next) => {
			newTabReplacedUrl = next;
		},
		now: () => now + 3_600_000,
	});
	assert.equal(inNewTab?.clickId, 'wx_pc_click_01');
	assert.equal(newTabReplacedUrl, undefined, 'fresh tab must not rewrite address bar with personal click ID');

	// Step 4: If localStorage is blocked/cleared, sessionStorage fallback succeeds.
	const blockedLocal = createMemoryStorage({ throwOnRead: true, throwOnWrite: true });
	const fromSession = readPersistedTencentAttribution({
		href: 'https://sealos.cn/downloads',
		localStorage: blockedLocal,
		sessionStorage: activeTabSession,
		now: () => now + 10_000,
	});
	assert.equal(fromSession?.clickId, 'wx_pc_click_01');

	// Step 5: If both localStorage and sessionStorage are empty, first-party cookie fallback recovers attribution.
	const freshLocal = createMemoryStorage();
	const freshSession = createMemoryStorage();
	const fromCookie = readPersistedTencentAttribution({
		href: 'https://www.sealos.cn/downloads',
		localStorage: freshLocal,
		sessionStorage: freshSession,
		cookie: writtenCookies[0]?.split(';')[0],
		now: () => now + 20_000,
	});
	assert.equal(fromCookie?.clickId, 'wx_pc_click_01');
	assert.equal(freshLocal.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY), true);
	assert.equal(freshSession.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY), true);

	// Step 6: Expired attribution (>7d TTL) is ignored.
	const expired = readPersistedTencentAttribution({
		href: 'https://sealos.cn/downloads',
		localStorage: freshLocal,
		sessionStorage: freshSession,
		cookie: writtenCookies[0]?.split(';')[0],
		now: () => now + TENCENT_ATTRIBUTION_TTL_MS + 1000,
	});
	assert.equal(expired, undefined);
});

test('resolveDesktopDownloadUrl accepts only CN OSS installer URLs (direct or handoff-wrapped)', () => {
	assert.equal(resolveDesktopDownloadUrl(VALID_WIN_INSTALLER), VALID_WIN_INSTALLER);
	assert.equal(resolveDesktopDownloadUrl(VALID_MAC_INSTALLER), VALID_MAC_INSTALLER);
	assert.equal(
		resolveDesktopDownloadUrl(
			`https://sealos.run/api/acquisition/handoff?vid=abc&to=${encodeURIComponent(VALID_WIN_INSTALLER)}`,
		),
		VALID_WIN_INSTALLER,
	);
	assert.equal(
		resolveDesktopDownloadUrl('https://sealox-global.oss-us-west-1.aliyuncs.com/app/releases/0.9.13/Sealos.dmg'),
		undefined,
	);
	assert.equal(resolveDesktopDownloadUrl('https://sealos.cn/downloads'), undefined);
	assert.equal(resolveDesktopDownloadUrl('https://evil.test/malware.exe'), undefined);
});

test('sendBrowserTencentConversion confirms ONLY on HTTP 2xx with JSON ok=true', async () => {
	const samplePayload: TencentConversionClientPayload = {
		gdtVid: 'wx_browser_test_1',
		landingUrl: 'https://sealos.cn/downloads?gdt_vid=wx_browser_test_1',
		downloadUrl: VALID_WIN_INSTALLER,
		actionTime: 1_766_900_005,
	};

	const runCase = async (fetchImpl: typeof fetch) => {
		let confirmed = 0;
		let failed = 0;
		const dispatched = sendBrowserTencentConversion(
			TENCENT_CONVERSION_ROUTE,
			samplePayload,
			{
				onConfirmed: () => {
					confirmed += 1;
				},
				onFailed: () => {
					failed += 1;
				},
			},
			{ fetchImpl },
		);
		// Flush microtask queue for async fetch response handling.
		await new Promise((resolve) => setTimeout(resolve, 0));
		return { dispatched, confirmed, failed };
	};

	// HTTP 200 { ok: true } -> confirms.
	const okCase = await runCase(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
	assert.deepEqual(okCase, { dispatched: true, confirmed: 1, failed: 0 });

	// HTTP 200 { ok: false, skipped: true } -> does NOT confirm so retries remain possible once configured.
	const skippedCase = await runCase(
		async () =>
			new Response(JSON.stringify({ ok: false, skipped: true, reason: 'not_configured' }), { status: 200 }),
	);
	assert.deepEqual(skippedCase, { dispatched: true, confirmed: 0, failed: 1 });

	// HTTP 502 -> does NOT confirm.
	const errStatusCase = await runCase(async () => new Response(JSON.stringify({ ok: false }), { status: 502 }));
	assert.deepEqual(errStatusCase, { dispatched: true, confirmed: 0, failed: 1 });

	// HTTP 200 with malformed JSON -> does NOT confirm.
	const badJsonCase = await runCase(async () => new Response('not-json', { status: 200 }));
	assert.deepEqual(badJsonCase, { dispatched: true, confirmed: 0, failed: 1 });

	// Network rejection -> does NOT confirm.
	const networkErrCase = await runCase(async () => {
		throw new Error('offline');
	});
	assert.deepEqual(networkErrCase, { dispatched: true, confirmed: 0, failed: 1 });
});

test('reportTencentDownloadConversion skips wx_aid-only/overseas clicks, retries after failure, and persists reported state on confirmation', () => {
	const local = createMemoryStorage();
	const session = createMemoryStorage();
	const reportedMemory = new Set<string>();
	const sent: Array<{ endpoint: string; payload: TencentConversionClientPayload }> = [];

	// Non-CN site is a strict no-op.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.io/downloads?gdt_vid=wx_overseas_01',
			downloadUrl: VALID_WIN_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send: () => true,
		}),
		false,
	);

	// wx_aid-only or zero-trace weixinadinfo must not dispatch or write dedup state.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads?wx_aid=180662151515&weixinadinfo=180662151515.0.0',
			downloadUrl: VALID_WIN_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send: () => true,
		}),
		false,
	);
	assert.equal(local.data.has(TENCENT_REPORTED_STORAGE_KEY), false);

	// Async transport failure releases in-memory lock and does NOT persist TENCENT_REPORTED_STORAGE_KEY.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads?gdt_vid=wx_cn_click_01',
			downloadUrl: VALID_WIN_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send: (_endpoint, _payload, callbacks) => {
				callbacks?.onFailed();
				return true;
			},
			now: () => 1_766_900_000_000,
		}),
		true,
	);
	assert.equal(reportedMemory.size, 0);
	assert.equal(local.data.has(TENCENT_REPORTED_STORAGE_KEY), false);

	// Retry succeeds when transport confirms, then subsequent downloads deduplicate.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads',
			downloadUrl: VALID_WIN_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send: (endpoint, payload, callbacks) => {
				sent.push({ endpoint, payload });
				callbacks?.onConfirmed();
				return true;
			},
			now: () => 1_766_900_005_000,
		}),
		true,
	);
	assert.equal(sent.length, 1);
	assert.equal(sent[0]?.endpoint, TENCENT_CONVERSION_ROUTE);
	assert.deepEqual(sent[0]?.payload, {
		gdtVid: 'wx_cn_click_01',
		landingUrl: 'https://sealos.cn/downloads?gdt_vid=wx_cn_click_01',
		downloadUrl: VALID_WIN_INSTALLER,
		actionTime: 1_766_900_005,
	});
	assert.equal(local.data.has(TENCENT_REPORTED_STORAGE_KEY), true);

	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads',
			downloadUrl: VALID_MAC_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory: new Set<string>(),
			send: (endpoint, payload, callbacks) => {
				sent.push({ endpoint, payload });
				callbacks?.onConfirmed();
				return true;
			},
			now: () => 1_766_900_009_000,
		}),
		false,
	);
	assert.equal(sent.length, 1);
});

test('buildTencentApiUrl, normalizeTencentOuterActionId, and buildTencentUserActionsPayload enforce dl_ format and v3.0 LANDING_PAGE_CLICK + channel=TENCENT', () => {
	assert.equal(TENCENT_DEFAULT_ACTION_TYPE, 'LANDING_PAGE_CLICK');
	assert.equal(normalizeTencentActionType('DOWNLOAD'), 'LANDING_PAGE_CLICK');
	assert.equal(normalizeTencentActionType('LANDING_PAGE_CLICK'), 'LANDING_PAGE_CLICK');
	assert.equal(normalizeTencentActionType('RESERVATION'), 'RESERVATION');

	// Tightened OUTER_ACTION_ID_PATTERN accepts dl_<hex> and strictly rejects colons.
	assert.equal(
		normalizeTencentOuterActionId('dl_0123456789abcdef0123456789abcdef'),
		'dl_0123456789abcdef0123456789abcdef',
	);
	assert.equal(normalizeTencentOuterActionId('dl:0123456789abcdef0123456789abcdef'), undefined);

	const apiUrl = new URL(
		buildTencentApiUrl({
			accessToken: 'secret-token-value',
			timestamp: 1_766_900_005,
			nonce: '0123456789abcdef0123456789abcdef',
		}),
	);
	assert.equal(apiUrl.origin + apiUrl.pathname, TENCENT_ADS_API_ENDPOINT);
	assert.equal(apiUrl.searchParams.get('access_token'), 'secret-token-value');
	assert.equal(apiUrl.searchParams.get('timestamp'), '1766900005');
	assert.match(apiUrl.searchParams.get('timestamp') ?? '', /^\d{10}$/);
	assert.equal(apiUrl.searchParams.get('nonce'), '0123456789abcdef0123456789abcdef');

	const payload = buildTencentUserActionsPayload({
		accountId: 97952545,
		userActionSetId: 1227976822,
		clickId: 'wx0im5kwh44gh2yq',
		actionTime: 1_766_900_005_000,
		outerActionId: 'dl_0123456789abcdef0123456789abcdef',
		landingUrl: 'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq',
	});
	assert.deepEqual(payload, {
		account_id: 97952545,
		user_action_set_id: 1227976822,
		actions: [
			{
				outer_action_id: 'dl_0123456789abcdef0123456789abcdef',
				action_time: 1_766_900_005,
				action_type: 'LANDING_PAGE_CLICK',
				channel: 'TENCENT',
				url: 'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq',
				trace: {
					click_id: 'wx0im5kwh44gh2yq',
				},
			},
		],
	});
});

test('forwardTencentConversion verifies v3.0 fields and handles non-zero code, HTTP 500, and timeout gracefully', async () => {
	let capturedUrl = '';
	let capturedBody = '';
	const okResult = await forwardTencentConversion(
		{
			accessToken: 'test-token',
			accountId: 97952545,
			userActionSetId: 1227976822,
			clickId: 'wx0im5kwh44gh2yq',
			actionTime: 1_766_900_005,
			outerActionId: 'dl_0123456789abcdef0123456789abcdef',
			landingUrl: 'https://sealos.cn/downloads',
			timestamp: 1_766_900_005,
			nonce: 'nonce1234567890',
		},
		async (input, init) => {
			capturedUrl = String(input);
			capturedBody = String(init?.body ?? '');
			return new Response(JSON.stringify({ code: 0, message: '', message_cn: '' }), { status: 200 });
		},
	);
	assert.equal(okResult.ok, true);
	assert.equal(okResult.tencentCode, 0);
	const parsedUrl = new URL(capturedUrl);
	assert.equal(parsedUrl.origin + parsedUrl.pathname, TENCENT_ADS_API_ENDPOINT);
	assert.equal(parsedUrl.searchParams.get('access_token'), 'test-token');
	assert.match(parsedUrl.searchParams.get('timestamp') ?? '', /^\d{10}$/);
	assert.equal(parsedUrl.searchParams.get('nonce'), 'nonce1234567890');

	const parsedBody = JSON.parse(capturedBody) as {
		account_id: number;
		user_action_set_id: number;
		actions: Array<{
			channel: string;
			action_type: string;
			action_time: number;
			url: string;
			outer_action_id: string;
			trace: { click_id: string };
		}>;
	};
	assert.equal(parsedBody.account_id, 97952545);
	assert.equal(parsedBody.user_action_set_id, 1227976822);
	assert.equal(parsedBody.actions[0]?.channel, 'TENCENT');
	assert.equal(parsedBody.actions[0]?.action_type, 'LANDING_PAGE_CLICK');
	assert.match(String(parsedBody.actions[0]?.action_time), /^\d{10}$/);
	assert.equal(parsedBody.actions[0]?.url, 'https://sealos.cn/downloads');
	assert.equal(parsedBody.actions[0]?.trace.click_id, 'wx0im5kwh44gh2yq');
	assert.equal(parsedBody.actions[0]?.outer_action_id, 'dl_0123456789abcdef0123456789abcdef');

	const apiErr = await forwardTencentConversion(
		{
			accessToken: 'test-token',
			accountId: 97952545,
			userActionSetId: 1227976822,
			clickId: 'wx0im5kwh44gh2yq',
			actionTime: 1_766_900_005,
			outerActionId: 'dl_0123456789abcdef0123456789abcdef',
			landingUrl: 'https://sealos.cn/downloads',
			nonce: 'nonce2',
		},
		async () => new Response(JSON.stringify({ code: 30001, message: 'invalid click_id' }), { status: 200 }),
	);
	assert.equal(apiErr.ok, false);
	assert.equal(apiErr.tencentCode, 30001);
	assert.equal(apiErr.tencentMessage, 'invalid click_id');

	const httpErr = await forwardTencentConversion(
		{
			accessToken: 'test-token',
			accountId: 97952545,
			userActionSetId: 1227976822,
			clickId: 'wx0im5kwh44gh2yq',
			actionTime: 1_766_900_005,
			outerActionId: 'dl_0123456789abcdef0123456789abcdef',
			landingUrl: 'https://sealos.cn/downloads',
			nonce: 'nonce3',
		},
		async () => new Response('Internal Server Error', { status: 500 }),
	);
	assert.equal(httpErr.ok, false);
	assert.equal(httpErr.status, 500);

	const timeoutErr = await forwardTencentConversion(
		{
			accessToken: 'test-token',
			accountId: 97952545,
			userActionSetId: 1227976822,
			clickId: 'wx0im5kwh44gh2yq',
			actionTime: 1_766_900_005,
			outerActionId: 'dl_0123456789abcdef0123456789abcdef',
			landingUrl: 'https://sealos.cn/downloads',
			nonce: 'nonce4',
			timeoutMs: 15,
		},
		async (_input, init) =>
			new Promise((_resolve, reject) => {
				init?.signal?.addEventListener('abort', () => {
					const err = new Error('aborted');
					err.name = 'AbortError';
					reject(err);
				});
			}),
	);
	assert.equal(timeoutErr.ok, false);
	assert.equal(timeoutErr.status, 504);
	assert.equal(timeoutErr.timedOut, true);
});
