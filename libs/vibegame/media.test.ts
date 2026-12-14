import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import sharp from 'sharp';
import { downloadVibegameAttachment, storeVibegameMedia, toVibegameImage } from './media.ts';

const config = {
	feishu: { appId: 'app', appSecret: ['fixture', 'app', 'secret'].join('-'), baseToken: 'base', tableId: 'table' },
	storage: {
		endpoint: 'https://objects.example',
		bucket: 'bucket',
		accessKey: ['fixture', 'access', 'key'].join('-'),
		secretKey: ['fixture', 'storage', 'secret'].join('-'),
		publicBaseUrl: 'https://cdn.example',
	},
};

type PutObject = { url: string; headers: Headers; body: Uint8Array };

function installFetch(t: TestContext, downloads: Map<string, Buffer>, puts: PutObject[]) {
	t.mock.method(globalThis, 'fetch', async (address: string | URL, init: RequestInit) => {
		const url = new URL(address);
		if (url.pathname.endsWith('/tenant_access_token/internal')) {
			return Response.json({ code: 0, tenant_access_token: 'tenant-token' });
		}
		if (url.pathname.endsWith('/get_attachments')) {
			return Response.json({
				code: 0,
				data: {
					attachments: {
						rec1: {
							field1: [...downloads.keys()].map((token) => ({
								file_token: token,
								extra_info: `grant-${token}`,
							})),
						},
					},
				},
			});
		}
		const media = /\/medias\/([^/]+)\/download$/.exec(url.pathname);
		if (media) {
			const token = decodeURIComponent(media[1] ?? '');
			assert.equal(url.searchParams.get('extra'), `grant-${token}`);
			const bytes = downloads.get(token);
			if (!bytes) return new Response(null, { status: 404 });
			return new Response(new Uint8Array(bytes));
		}
		if (init.method === 'PUT') {
			puts.push({ url: url.href, headers: new Headers(init.headers), body: init.body as Uint8Array });
			return new Response(null);
		}
		return new Response(null, { status: 404 });
	});
}

async function fixturePng(): Promise<Buffer> {
	return sharp({ create: { width: 32, height: 16, channels: 3, background: 'white' } })
		.png()
		.toBuffer();
}

test('stores cover and gallery as immutable WebP objects keyed by game id and token hash', async (t) => {
	const png = await fixturePng();
	const puts: PutObject[] = [];
	installFetch(
		t,
		new Map([
			['cover-token', png],
			['gallery-token', png],
		]),
		puts,
	);

	const result = await storeVibegameMedia(config, 'rec1', {
		cover: { token: 'cover-token', name: 'cover.png' },
		gallery: [{ token: 'gallery-token', name: 'gallery.png' }],
	});
	const coverHash = createHash('sha256').update('cover-token').digest('hex');
	const galleryHash = createHash('sha256').update('gallery-token').digest('hex');
	assert.equal(result.coverUrl, `https://cdn.example/vibegame/covers/rec1-${coverHash}.webp`);
	assert.deepEqual(result.gallery, [
		{ token: 'gallery-token', url: `https://cdn.example/vibegame/gallery/rec1-${galleryHash}.webp` },
	]);
	assert.equal(result.videoUrl, '');
	assert.equal(puts.length, 2);
	for (const put of puts) {
		assert.match(put.url, /^https:\/\/objects\.example\/bucket\/vibegame\/(covers|gallery)\//);
		assert.match(put.headers.get('cache-control') ?? '', /immutable/);
		assert.equal(put.headers.get('content-type'), 'image/webp');
		assert.equal((await sharp(Buffer.from(put.body)).metadata()).format, 'webp');
	}
});

test('reuses unchanged cover, gallery, and video assets without media requests', async (t) => {
	let mediaRequests = 0;
	t.mock.method(globalThis, 'fetch', async (address: string | URL) => {
		const url = new URL(address);
		if (url.pathname.endsWith('/tenant_access_token/internal')) {
			return Response.json({ code: 0, tenant_access_token: 'tenant-token' });
		}
		mediaRequests += 1;
		return new Response(null, { status: 404 });
	});

	const result = await storeVibegameMedia(
		config,
		'rec1',
		{
			cover: { token: 'cover-token', name: 'cover.png' },
			gallery: [{ token: 'gallery-token', name: 'gallery.png' }],
			video: { token: 'video-token', name: 'trailer.mp4' },
		},
		{
			coverToken: 'cover-token',
			coverUrl: 'https://cdn.example/cover.webp',
			gallery: [{ token: 'gallery-token', url: 'https://cdn.example/gallery.webp' }],
			videoToken: 'video-token',
			videoUrl: 'https://cdn.example/video.mp4',
		},
	);
	assert.deepEqual(result, {
		coverUrl: 'https://cdn.example/cover.webp',
		gallery: [{ token: 'gallery-token', url: 'https://cdn.example/gallery.webp' }],
		videoUrl: 'https://cdn.example/video.mp4',
	});
	assert.equal(mediaRequests, 0);
});

test('accepts only MP4 videos within 50MB and stores the downloaded bytes without transcoding', async (t) => {
	const png = await fixturePng();
	const video = Buffer.from('fixture-mp4-bytes');
	const puts: PutObject[] = [];
	installFetch(
		t,
		new Map([
			['cover-token', png],
			['video-token', video],
		]),
		puts,
	);

	const result = await storeVibegameMedia(config, 'rec1', {
		cover: { token: 'cover-token', name: 'cover.png' },
		video: { token: 'video-token', name: 'trailer.mp4', size: video.byteLength },
	});
	const videoHash = createHash('sha256').update('video-token').digest('hex');
	assert.equal(result.videoUrl, `https://cdn.example/vibegame/videos/rec1-${videoHash}.mp4`);
	const videoPut = puts.find((put) => put.url.includes('/vibegame/videos/'));
	assert.ok(videoPut);
	assert.equal(videoPut.headers.get('content-type'), 'video/mp4');
	assert.deepEqual(Buffer.from(videoPut.body), video);
});

test('rejects non-MP4 and oversized videos before any network request', async (t) => {
	t.mock.method(globalThis, 'fetch', async () => {
		assert.fail('invalid video must be rejected before downloading');
	});
	await assert.rejects(
		storeVibegameMedia(config, 'rec1', {
			cover: { token: 'cover-token', name: 'cover.png' },
			video: { token: 'video-token', name: 'trailer.mov' },
		}),
		/MP4/,
	);
	await assert.rejects(
		storeVibegameMedia(config, 'rec1', {
			cover: { token: 'cover-token', name: 'cover.png' },
			video: { token: 'video-token', name: 'trailer.mp4', size: 50 * 1024 * 1024 + 1 },
		}),
		/50MB/,
	);
});

test('enforces Sharp input pixel limits before decoding oversized images', async () => {
	const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100000" height="100000"></svg>');
	await assert.rejects(toVibegameImage(svg), /pixel|limit/i);
});

test('attachment downloads enforce their hard byte limit', async (t) => {
	t.mock.method(globalThis, 'fetch', async (address: string | URL) => {
		const url = new URL(address);
		if (url.pathname.endsWith('/get_attachments')) {
			return Response.json({
				code: 0,
				data: { attachments: { rec1: { field1: [{ file_token: 'file-token', extra_info: 'grant' }] } } },
			});
		}
		if (url.pathname.endsWith('/medias/file-token/download')) return new Response(new Uint8Array(5));
		return new Response(null, { status: 404 });
	});

	await assert.rejects(
		downloadVibegameAttachment(config.feishu, 'tenant-token', 'rec1', { token: 'file-token', name: 'x.png' }, 4),
		/超过|limit/i,
	);
});
