import assert from 'node:assert/strict';
import test from 'node:test';
import {
	BILIBILI_REPORTED_STORAGE_KEY,
	BILIBILI_TRACK_ID_STORAGE_KEY,
	type BilibiliGlobalSdk,
	type BilibiliStorageLike,
	extractBilibiliTrackId,
	flushPendingBilibiliConversion,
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

test('reportBilibiliDownloadConversion only fires when track_id exists and deduplicates per track_id per session', () => {
	const storage = createMemoryStorage();
	const reportedMemory = new Set<string>();
	let calls = 0;
	const globalObj: BilibiliGlobalSdk = {
		bilicm: {
			mbase: {
				report_data: () => {
					calls += 1;
				},
			},
		},
	};

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads',
			globalObj,
			storage,
			reportedMemory,
		}),
		false,
	);
	assert.equal(calls, 0);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test123',
			globalObj,
			storage,
			reportedMemory,
		}),
		true,
	);
	assert.equal(calls, 1);
	assert.deepEqual(JSON.parse(storage.data.get(BILIBILI_REPORTED_STORAGE_KEY) ?? '[]'), ['test123']);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test123',
			globalObj,
			storage,
			reportedMemory,
		}),
		false,
	);
	assert.equal(calls, 1);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test123',
			globalObj,
			storage,
			reportedMemory: new Set<string>(),
		}),
		false,
	);
	assert.equal(calls, 1);

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=test456',
			globalObj,
			storage,
			reportedMemory,
		}),
		true,
	);
	assert.equal(calls, 2);
});

test('reportBilibiliDownloadConversion queues and flushes once when clicked before SDK finishes loading', () => {
	const storage = createMemoryStorage();
	const reportedMemory = new Set<string>();
	const pendingMemory = new Set<string>();
	const globalObj: BilibiliGlobalSdk = {};

	assert.equal(
		reportBilibiliDownloadConversion({
			href: 'https://sealos.cn/downloads?track_id=early_click',
			globalObj,
			storage,
			reportedMemory,
			pendingMemory,
		}),
		false,
	);
	assert.equal(pendingMemory.has('early_click'), true);

	let calls = 0;
	globalObj.bilicm = {
		mbase: {
			report_data: () => {
				calls += 1;
			},
		},
	};

	assert.equal(
		flushPendingBilibiliConversion({
			href: 'https://sealos.cn/downloads?track_id=early_click',
			globalObj,
			storage,
			reportedMemory,
			pendingMemory,
		}),
		true,
	);
	assert.equal(calls, 1);
	assert.equal(pendingMemory.has('early_click'), false);

	assert.equal(
		flushPendingBilibiliConversion({
			href: 'https://sealos.cn/downloads?track_id=early_click',
			globalObj,
			storage,
			reportedMemory,
			pendingMemory,
		}),
		false,
	);
	assert.equal(calls, 1);
});
