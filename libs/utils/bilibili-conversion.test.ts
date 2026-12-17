import assert from 'node:assert/strict';
import test from 'node:test';
import {
	BILIBILI_CONVERSION_ROUTE,
	BILIBILI_DEFAULT_CONV_TYPE,
	BILIBILI_REPORTED_STORAGE_KEY,
	BILIBILI_TRACK_ID_STORAGE_KEY,
	type BilibiliConversionPayload,
	type BilibiliStorageLike,
	buildBilibiliApi2Url,
	extractBilibiliTrackId,
	extractClientIpv4,
	forwardBilibiliConversion,
	isDownloadsLandingPath,
	reportBilibiliDownloadConversion,
	syncBilibiliTrackId,
} from './bilibili-conversion.ts';

function createMemoryStorage(): BilibiliStorageLike & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => {
			data.set(key, value);
		},
	};
}

test('extractBilibiliTrackId reads non-empty track_id from URL or search string', () => {
	assert.equal(extractBilibiliTrackId('https://sealos.cn/downloads?track_id=test123'), 'test123');
	assert.equal(
		extractBilibiliTrackId('https://sealos.cn/downloads?from=/skills&track_id=abc_123-XYZ%3D'),
		'abc_123-XYZ=',
	);
	assert.equal(extractBilibiliTrackId('?track_id=test123'), 'test123');
	assert.equal(extractBilibiliTrackId('https://sealos.cn/downloads?track_id='), undefined);
	assert.equal(extractBilibiliTrackId('https://sealos.cn/downloads?track_id=__TRACKID__'), undefined);
	assert.equal(extractBilibiliTrackId('https://sealos.cn/downloads'), undefined);
	assert.equal(extractBilibiliTrackId('https://sealos.cn/downloads?track_id=bad%00id'), undefined);
	assert.equal(extractBilibiliTrackId(`https://sealos.cn/downloads?track_id=${'a'.repeat(1025)}`), undefined);
});

test('isDownloadsLandingPath matches /downloads and locale-prefixed variants', () => {
	assert.equal(isDownloadsLandingPath('https://sealos.cn/downloads'), true);
	assert.equal(isDownloadsLandingPath('https://sealos.cn/downloads/?track_id=test123'), true);
	assert.equal(isDownloadsLandingPath('https://sealos.cn/zh/downloads'), true);
	assert.equal(isDownloadsLandingPath('https://sealos.cn/skills'), false);
});

test('syncBilibiliTrackId persists track_id and restores it onto target page URL across cross-page navigation', () => {
	const storage = createMemoryStorage();
	let replacedUrl: string | undefined;

	const first = syncBilibiliTrackId({
		href: 'https://sealos.cn/skills?track_id=test123',
		storage,
		replaceUrl: (next) => {
			replacedUrl = next;
		},
	});
	assert.equal(first, 'test123');
	assert.equal(storage.data.get(BILIBILI_TRACK_ID_STORAGE_KEY), 'test123');
	assert.equal(replacedUrl, undefined);

	const second = syncBilibiliTrackId({
		href: 'https://sealos.cn/downloads?from=/skills#windows',
		storage,
		replaceUrl: (next) => {
			replacedUrl = next;
		},
	});
	assert.equal(second, 'test123');
	assert.equal(replacedUrl, '/downloads?from=%2Fskills&track_id=test123#windows');
});

test('reportBilibiliDownloadConversion sends APP_FIRST_ACTIVE to server route and deduplicates per track_id', () => {
	const storage = createMemoryStorage();
	const reportedMemory = new Set<string>();
	const sent: Array<{ endpoint: string; payload: BilibiliConversionPayload }> = [];
	const send = (endpoint: string, payload: BilibiliConversionPayload) => {
		sent.push({ endpoint, payload });
		return true;
	};

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads',
			storage,
			reportedMemory,
			send,
			now: () => 1765900000000,
		}),
		false,
	);
	assert.equal(sent.length, 0);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test123',
			storage,
			reportedMemory,
			send,
			now: () => 1765900000000,
		}),
		true,
	);
	assert.equal(sent.length, 1);
	assert.deepEqual(sent[0], {
		endpoint: BILIBILI_CONVERSION_ROUTE,
		payload: {
			trackId: 'test123',
			convType: BILIBILI_DEFAULT_CONV_TYPE,
			convTime: 1765900000000,
		},
	});
	assert.deepEqual(JSON.parse(storage.data.get(BILIBILI_REPORTED_STORAGE_KEY) ?? '[]'), ['test123']);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test123',
			storage,
			reportedMemory,
			send,
		}),
		false,
	);
	assert.equal(sent.length, 1);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test123',
			storage,
			reportedMemory: new Set<string>(),
			send,
		}),
		false,
	);
	assert.equal(sent.length, 1);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test456',
			storage,
			reportedMemory,
			send,
			now: () => 1765900001000,
		}),
		true,
	);
	assert.equal(sent.length, 2);
});

test('reportBilibiliDownloadConversion falls back to stored track_id and does not mark reported on transport failure', () => {
	const storage = createMemoryStorage();
	storage.setItem(BILIBILI_TRACK_ID_STORAGE_KEY, 'stored_id');
	const reportedMemory = new Set<string>();

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads',
			storage,
			reportedMemory,
			send: () => false,
		}),
		false,
	);
	assert.equal(reportedMemory.has('stored_id'), false);
});

test('buildBilibiliApi2Url builds compliant API2 callback URL with APP_FIRST_ACTIVE', () => {
	const callbackUrl = new URL(
		buildBilibiliApi2Url({
			trackId: 'pbaes.368zH_abc==_01',
			convTime: 1765900000000,
			clientIp: '203.0.113.10',
			userAgent: 'Mozilla/5.0 TestAgent',
		}),
	);
	assert.equal(callbackUrl.origin + callbackUrl.pathname, 'https://cm.bilibili.com/conv/api/conversion/ad/cb/v1');
	assert.equal(callbackUrl.searchParams.get('conv_type'), 'APP_FIRST_ACTIVE');
	assert.equal(callbackUrl.searchParams.get('conv_time'), '1765900000000');
	assert.equal(callbackUrl.searchParams.get('track_id'), 'pbaes.368zH_abc==_01');
	assert.equal(callbackUrl.searchParams.get('client_ip'), '203.0.113.10');
	assert.equal(callbackUrl.searchParams.get('ua'), 'Mozilla/5.0 TestAgent');
});

test('extractClientIpv4 extracts valid IPv4 from proxy headers', () => {
	const headers = new Headers({
		'x-forwarded-for': '::ffff:203.0.113.10, 10.0.0.1',
	});
	assert.equal(extractClientIpv4(headers), '203.0.113.10');
	assert.equal(extractClientIpv4(new Headers({ 'x-real-ip': '2001:db8::1' })), undefined);
});

test('forwardBilibiliConversion succeeds when Bilibili returns code 0 and fails otherwise', async () => {
	let capturedUrl = '';
	const okResult = await forwardBilibiliConversion(
		{
			trackId: 'track_ok_1',
			convTime: 1765900000000,
		},
		async (input) => {
			capturedUrl = String(input);
			return new Response(JSON.stringify({ code: 0, message: 'success', data: '' }), { status: 200 });
		},
	);
	assert.equal(okResult.ok, true);
	assert.equal(okResult.bilibiliCode, 0);
	assert.match(capturedUrl, /conv_type=APP_FIRST_ACTIVE/);
	assert.match(capturedUrl, /track_id=track_ok_1/);

	const errResult = await forwardBilibiliConversion(
		{
			trackId: 'track_bad_1',
			convTime: 1765900000000,
		},
		async () => new Response(JSON.stringify({ code: 1003, message: 'track_id 格式异常' }), { status: 200 }),
	);
	assert.equal(errResult.ok, false);
	assert.equal(errResult.bilibiliCode, 1003);
});
