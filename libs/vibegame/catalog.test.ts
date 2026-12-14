import assert from 'node:assert/strict';
import test from 'node:test';
import { buildVibegameGallery, encodeVibegameCatalog, publishVibegameCatalog, readVibegameCatalog } from './catalog.ts';
import type { VibegamePublicGame } from './types.ts';

const config = {
	storage: {
		endpoint: 'https://objects.example',
		bucket: 'bucket',
		accessKey: ['fixture', 'access', 'key'].join('-'),
		secretKey: ['fixture', 'storage', 'secret'].join('-'),
		publicBaseUrl: 'https://objects.example/bucket',
	},
};

const game: VibegamePublicGame = {
	id: 'rec1',
	name: '星弹',
	subtitle: '炼金柏青哥',
	summary: '躲避弹幕，押上炼金产物。',
	url: 'https://game.example/',
	coverUrl: 'https://cdn.example/cover.webp',
	gallery: [],
	author: '阿星',
	authorRole: '独立游戏创作者',
	category: '动作',
	tags: ['弹幕'],
	aiTools: ['Claude'],
	controlsHint: '键鼠或触屏',
	controls: [{ keys: 'WASD', action: '移动' }],
	aboutParagraphs: ['第一段。'],
	highlights: [{ title: '炼金', detail: '产物改变关卡' }],
	creatorNote: '希望你喜欢。',
	platforms: ['桌面浏览器推荐'],
	awardBadge: '官方精选',
	socialLinks: ['https://example.com/post'],
	sortWeight: 10,
	listedAt: '2026-12-09T00:00:00.000Z',
};

test('builds a video-first gallery without inventing a duration', () => {
	assert.deepEqual(
		buildVibegameGallery('https://cdn.example/video.mp4', 'https://cdn.example/cover.webp', [
			{ token: 'one', url: 'https://cdn.example/one.webp' },
			{ token: 'two', url: 'https://cdn.example/two.webp' },
		]),
		[
			{
				type: 'video',
				src: 'https://cdn.example/video.mp4',
				poster: 'https://cdn.example/cover.webp',
				caption: '实机玩法演示',
			},
			{ type: 'image', src: 'https://cdn.example/one.webp', caption: '游戏截图 1' },
			{ type: 'image', src: 'https://cdn.example/two.webp', caption: '游戏截图 2' },
		],
	);
});

test('catalog encoding rejects internal tokens and probe state', () => {
	assert.deepEqual(JSON.parse(new TextDecoder().decode(encodeVibegameCatalog([game]))), {
		version: 1,
		games: [game],
	});
	assert.throws(() =>
		encodeVibegameCatalog([
			{
				...game,
				coverToken: 'cover-token',
				embeddable: false,
				embedCheckReason: 'private',
				embedCheckedAt: '2026-12-09T00:00:00.000Z',
			} as unknown as VibegamePublicGame,
		]),
	);
});

test('publishes and reads an empty catalog, and a failed replacement leaves the old catalog intact', async (t) => {
	const objects = new Map<string, string>();
	let failPut = false;
	t.mock.method(globalThis, 'fetch', async (address: string | URL, init: RequestInit) => {
		const url = new URL(address);
		if (init.method === 'PUT') {
			if (failPut) return new Response(null, { status: 503 });
			assert.equal(new Headers(init.headers).get('cache-control'), 'no-store');
			objects.set(url.href, new TextDecoder().decode(init.body as Uint8Array));
			return new Response(null);
		}
		return new Response(objects.get(url.href), { status: objects.has(url.href) ? 200 : 404 });
	});

	const emptyKey = await publishVibegameCatalog(config, []);
	assert.match(emptyKey, /^vibegame\/catalogs\/[a-f0-9]{64}\.json$/);
	assert.deepEqual(await readVibegameCatalog({ s3PublicBaseUrl: config.storage.publicBaseUrl }, emptyKey), []);
	const gameKey = await publishVibegameCatalog(config, [game]);
	assert.deepEqual(await readVibegameCatalog({ s3PublicBaseUrl: config.storage.publicBaseUrl }, gameKey), [game]);
	assert.ok(objects.has(`${config.storage.publicBaseUrl}/${gameKey}`));

	failPut = true;
	await assert.rejects(publishVibegameCatalog(config, []));
	assert.deepEqual(await readVibegameCatalog({ s3PublicBaseUrl: config.storage.publicBaseUrl }, gameKey), [game]);
});
