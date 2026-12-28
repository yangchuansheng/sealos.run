import assert from 'node:assert/strict';
import test from 'node:test';
import {
	buildTencentApiUrl,
	buildTencentUserActionsPayload,
	extractTencentClickAttribution,
	forwardTencentConversion,
	isPcWeChatBrowser,
	isTencentCnDeployment,
	isTencentCnHref,
	isWeChatBuiltInBrowser,
	parseWeixinAdInfo,
	readPersistedTencentAttribution,
	reportTencentDownloadConversion,
	resolveDesktopDownloadUrl,
	syncTencentAttribution,
	TENCENT_ADS_API_ENDPOINT,
	TENCENT_ATTRIBUTION_COOKIE,
	TENCENT_ATTRIBUTION_STORAGE_KEY,
	TENCENT_ATTRIBUTION_TTL_MS,
	TENCENT_CONVERSION_ROUTE,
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

test('extractTencentClickAttribution enforces gdt_vid > qz_gdt > weixinadinfo > wx_aid priority and captures UTMs + landingUrl', () => {
	const now = 1_766_900_000_000;
	const full = extractTencentClickAttribution(
		'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq&qz_gdt=qz999888&weixinadinfo=180662151515.traceABC.0.0&wx_aid=180662151515&utm_source=tencent-mp-pc&utm_medium=paid-social&utm_campaign=202701-desktop-retest&utm_content=16284428223#top',
		{ now, randomId: () => 'attr1234567890ab' },
	);
	assert.deepEqual(full, {
		version: 1,
		attributionId: 'attr1234567890ab',
		clickId: 'wx0im5kwh44gh2yq',
		clickIdType: 'gdt_vid',
		gdtVid: 'wx0im5kwh44gh2yq',
		qzGdt: 'qz999888',
		weixinadinfo: '180662151515.traceABC.0.0',
		wxAid: '180662151515',
		utmSource: 'tencent-mp-pc',
		utmMedium: 'paid-social',
		utmCampaign: '202701-desktop-retest',
		utmContent: '16284428223',
		landingUrl:
			'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq&qz_gdt=qz999888&weixinadinfo=180662151515.traceABC.0.0&wx_aid=180662151515&utm_source=tencent-mp-pc&utm_medium=paid-social&utm_campaign=202701-desktop-retest&utm_content=16284428223',
		capturedAt: now,
	});

	const qzOnly = extractTencentClickAttribution(
		'https://sealos.cn/?qz_gdt=qz_click_001&weixinadinfo=180680173713.traceXYZ.0.0&wx_aid=180680173713',
		{ now, randomId: () => 'attr_qz_12345678' },
	);
	assert.equal(qzOnly?.clickId, 'qz_click_001');
	assert.equal(qzOnly?.clickIdType, 'qz_gdt');

	const weixinInfoOnly = extractTencentClickAttribution(
		'https://sealos.cn/skills?weixinadinfo=180662151515.trace_from_wxinfo.0.0',
		{ now, randomId: () => 'attr_wxinfo_1234' },
	);
	assert.equal(weixinInfoOnly?.clickId, 'trace_from_wxinfo');
	assert.equal(weixinInfoOnly?.clickIdType, 'weixinadinfo');
	assert.equal(weixinInfoOnly?.wxAid, '180662151515');
	assert.equal(weixinInfoOnly?.weixinadinfo, '180662151515.trace_from_wxinfo.0.0');

	const weixinInfoRaw = extractTencentClickAttribution('https://sealos.cn/skills?weixinadinfo=180662151515.0.0', {
		now,
		randomId: () => 'attr_wxinfo_raw1',
	});
	assert.equal(weixinInfoRaw?.clickId, '180662151515.0.0');
	assert.equal(weixinInfoRaw?.clickIdType, 'weixinadinfo');
	assert.deepEqual(parseWeixinAdInfo('180662151515.trace_123.0.0'), {
		wxAid: '180662151515',
		traceId: 'trace_123',
	});

	const wxAidOnly = extractTencentClickAttribution('https://sealos.cn/?wx_aid=180662151515', {
		now,
		randomId: () => 'attr_wxaid_12345',
	});
	assert.equal(wxAidOnly?.clickId, '180662151515');
	assert.equal(wxAidOnly?.clickIdType, 'wx_aid');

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

test('PC WeChat built-in browser detection and triple-layer storage fallback preserve attribution across internal navigation', () => {
	const pcWechatUa =
		'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 NetType/WIFI MicroMessenger/7.0.20.1781(0x6700143B) WindowsWechat(0x63090c11)';
	const mobileWechatUa =
		'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.48';
	assert.equal(isWeChatBuiltInBrowser(pcWechatUa), true);
	assert.equal(isPcWeChatBrowser(pcWechatUa), true);
	assert.equal(isWeChatBuiltInBrowser(mobileWechatUa), true);
	assert.equal(isPcWeChatBrowser(mobileWechatUa), false);

	const now = 1_766_900_000_000;
	const local = createMemoryStorage();
	const session = createMemoryStorage();
	const writtenCookies: string[] = [];

	// Step 1: Land on sealos.cn inside PC WeChat with gdt_vid.
	const landed = syncTencentAttribution({
		href: 'https://sealos.cn/?gdt_vid=wx_pc_click_01&wx_aid=180662151515&utm_source=tencent-mp-pc',
		localStorage: local,
		sessionStorage: session,
		writeCookie: (value) => writtenCookies.push(value),
		now: () => now,
		randomId: () => 'attr_pc_wechat01',
	});
	assert.equal(landed?.clickId, 'wx_pc_click_01');
	assert.equal(local.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY), true);
	assert.equal(session.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY), true);
	assert.equal(writtenCookies.length, 1);
	assert.match(
		writtenCookies[0] ?? '',
		new RegExp(`^${TENCENT_ATTRIBUTION_COOKIE}=[A-Za-z0-9_-]+; Domain=sealos\\.cn;`),
	);

	// Step 2: Internal navigation to /downloads restores gdt_vid onto URL for "Open in default browser" continuity.
	let replacedUrl: string | undefined;
	const navigated = syncTencentAttribution({
		href: 'https://sealos.cn/downloads?from=/#windows',
		localStorage: local,
		sessionStorage: session,
		cookie: writtenCookies[0]?.split(';')[0],
		writeCookie: (value) => writtenCookies.push(value),
		replaceUrl: (next) => {
			replacedUrl = next;
		},
		now: () => now + 5000,
	});
	assert.equal(navigated?.attributionId, 'attr_pc_wechat01');
	assert.equal(
		navigated?.landingUrl,
		'https://sealos.cn/?gdt_vid=wx_pc_click_01&wx_aid=180662151515&utm_source=tencent-mp-pc',
	);
	assert.equal(replacedUrl, '/downloads?from=%2F&gdt_vid=wx_pc_click_01#windows');

	// Step 3: If localStorage is blocked/cleared, sessionStorage fallback succeeds and self-heals.
	const blockedLocal = createMemoryStorage({ throwOnRead: true, throwOnWrite: true });
	const fromSession = readPersistedTencentAttribution({
		href: 'https://sealos.cn/downloads',
		localStorage: blockedLocal,
		sessionStorage: session,
		now: () => now + 10_000,
	});
	assert.equal(fromSession?.clickId, 'wx_pc_click_01');

	// Step 4: If both localStorage and sessionStorage are empty/blocked, first-party cookie fallback recovers attribution.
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
	assert.equal(freshLocal.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY), true, 're-hydrates localStorage from cookie');
	assert.equal(
		freshSession.data.has(TENCENT_ATTRIBUTION_STORAGE_KEY),
		true,
		're-hydrates sessionStorage from cookie',
	);

	// Step 5: Expired attribution (>7d TTL) is ignored.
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

test('reportTencentDownloadConversion dispatches once per click, skips overseas sites, and does not throw on transport failure', () => {
	const local = createMemoryStorage();
	const session = createMemoryStorage();
	const reportedMemory = new Set<string>();
	const sent: Array<{ endpoint: string; payload: TencentConversionClientPayload }> = [];
	const send = (endpoint: string, payload: TencentConversionClientPayload) => {
		sent.push({ endpoint, payload });
		return true;
	};

	// Non-CN site is a strict no-op.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.io/downloads?gdt_vid=wx_overseas_01',
			downloadUrl: VALID_WIN_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send,
		}),
		false,
	);
	assert.equal(sent.length, 0);

	// Non-installer download URL is ignored.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads?gdt_vid=wx_cn_click_01',
			downloadUrl: 'https://sealos.cn/docs',
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send,
		}),
		false,
	);
	assert.equal(sent.length, 0);

	// Transport failure returns false without marking reported so retry can succeed.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads?gdt_vid=wx_cn_click_01&utm_source=tencent-mp-pc',
			downloadUrl: VALID_WIN_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send: () => {
				throw new Error('beacon failed');
			},
			now: () => 1_766_900_000_000,
			randomId: () => 'attr_cn_click001',
		}),
		false,
	);

	// Valid CN download succeeds and sends structured payload.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads',
			downloadUrl: VALID_WIN_INSTALLER,
			visitorId: 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643',
			localStorage: local,
			sessionStorage: session,
			reportedMemory,
			send,
			now: () => 1_766_900_005_000,
		}),
		true,
	);
	assert.equal(sent.length, 1);
	assert.equal(sent[0]?.endpoint, TENCENT_CONVERSION_ROUTE);
	assert.equal(sent[0]?.payload.clickId, 'wx_cn_click_01');
	assert.equal(sent[0]?.payload.clickIdType, 'gdt_vid');
	assert.equal(sent[0]?.payload.installerPlatform, 'windows');
	assert.equal(sent[0]?.payload.actionTime, 1_766_900_005);
	assert.equal(sent[0]?.payload.downloadUrl, VALID_WIN_INSTALLER);

	// Repeated download clicks for same click_id are deduplicated even with a fresh in-memory Set.
	assert.equal(
		reportTencentDownloadConversion({
			href: 'https://sealos.cn/downloads',
			downloadUrl: VALID_MAC_INSTALLER,
			localStorage: local,
			sessionStorage: session,
			reportedMemory: new Set<string>(),
			send,
			now: () => 1_766_900_009_000,
		}),
		false,
	);
	assert.equal(sent.length, 1);
});

test('buildTencentApiUrl and buildTencentUserActionsPayload construct compliant Marketing API v3.0 payloads', () => {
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
	assert.equal(apiUrl.searchParams.get('nonce'), '0123456789abcdef0123456789abcdef');

	const payload = buildTencentUserActionsPayload({
		accountId: 97952545,
		userActionSetId: 1200001234,
		clickId: 'wx0im5kwh44gh2yq',
		actionType: 'DOWNLOAD',
		actionTime: 1_766_900_005_000,
		outerActionId: 'dl:0123456789abcdef0123456789abcdef',
		landingUrl: 'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq',
	});
	assert.deepEqual(payload, {
		account_id: 97952545,
		user_action_set_id: 1200001234,
		actions: [
			{
				outer_action_id: 'dl:0123456789abcdef0123456789abcdef',
				action_time: 1_766_900_005,
				action_type: 'DOWNLOAD',
				url: 'https://sealos.cn/downloads?gdt_vid=wx0im5kwh44gh2yq',
				trace: {
					click_id: 'wx0im5kwh44gh2yq',
				},
			},
		],
	});

	const customPayload = buildTencentUserActionsPayload({
		accountId: 97952545,
		userActionSetId: 1200001234,
		clickId: 'qz_click_001',
		actionType: 'CUSTOM',
		customAction: 'download_click',
		actionTime: 1_766_900_005,
		outerActionId: 'dl:abcdef0123456789abcdef0123456789',
		landingUrl: 'https://sealos.cn/downloads',
	});
	assert.equal(customPayload.actions[0].action_type, 'CUSTOM');
	assert.equal(customPayload.actions[0].custom_action, 'download_click');
});

test('forwardTencentConversion handles success, non-zero Tencent code, HTTP 500, and timeout gracefully', async () => {
	let capturedUrl = '';
	let capturedBody = '';
	const okResult = await forwardTencentConversion(
		{
			accessToken: 'test-token',
			accountId: 97952545,
			userActionSetId: 1200001234,
			clickId: 'wx0im5kwh44gh2yq',
			actionType: 'DOWNLOAD',
			actionTime: 1_766_900_005,
			outerActionId: 'dl:0123456789abcdef0123456789abcdef',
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
	assert.match(capturedUrl, /api\.e\.qq\.com\/v3\.0\/user_actions\/add/);
	assert.match(capturedUrl, /access_token=test-token/);
	assert.match(capturedBody, /"account_id":97952545/);
	assert.match(capturedBody, /"outer_action_id":"dl:0123456789abcdef0123456789abcdef"/);

	const apiErr = await forwardTencentConversion(
		{
			accessToken: 'test-token',
			accountId: 97952545,
			userActionSetId: 1200001234,
			clickId: 'wx0im5kwh44gh2yq',
			actionTime: 1_766_900_005,
			outerActionId: 'dl:0123456789abcdef0123456789abcdef',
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
			userActionSetId: 1200001234,
			clickId: 'wx0im5kwh44gh2yq',
			actionTime: 1_766_900_005,
			outerActionId: 'dl:0123456789abcdef0123456789abcdef',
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
			userActionSetId: 1200001234,
			clickId: 'wx0im5kwh44gh2yq',
			actionTime: 1_766_900_005,
			outerActionId: 'dl:0123456789abcdef0123456789abcdef',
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
