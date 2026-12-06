import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { blogImageObjectKey, ensureBlogImageUploaded, publishBlogCatalog, readExistingCatalog } from './storage.ts';

const storage = {
	endpoint: 'https://s3.example.com',
	bucket: 'sealos-blog',
	accessKey: 'ak',
	secretKey: 'sk',
	publicBaseUrl: 'https://cdn.example.com',
};

test('ensureBlogImageUploaded skips PUT when HEAD returns 200, uploads on 404, and rejects SVG covers', async () => {
	const png = await sharp({
		create: { width: 40, height: 20, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 1 } },
	})
		.png()
		.toBuffer();

	const dedupMethods: string[] = [];
	const dedupRes = await ensureBlogImageUploaded(
		storage,
		{ fileToken: 'img_dedup_1', buffer: png, contentType: 'image/png' },
		async (_url, init) => {
			dedupMethods.push(init?.method ?? 'GET');
			return new Response(null, { status: 200 });
		},
	);
	assert.deepEqual(dedupMethods, ['HEAD']);
	assert.equal(dedupRes.width, 40);
	assert.equal(dedupRes.height, 20);
	assert.equal(dedupRes.url, `https://cdn.example.com/${blogImageObjectKey('img_dedup_1', 'png')}`);

	const uploadMethods: string[] = [];
	let uploadCache = '';
	await ensureBlogImageUploaded(
		storage,
		{ fileToken: 'img_new_1', buffer: png, contentType: 'image/png' },
		async (_url, init) => {
			const method = init?.method ?? 'GET';
			uploadMethods.push(method);
			if (method === 'HEAD') return new Response(null, { status: 404 });
			uploadCache = new Headers(init?.headers).get('cache-control') ?? '';
			return new Response(null, { status: 200 });
		},
	);
	assert.deepEqual(uploadMethods, ['HEAD', 'PUT']);
	assert.equal(uploadCache, 'public, max-age=31536000, immutable');

	await assert.rejects(
		() =>
			ensureBlogImageUploaded(storage, {
				fileToken: 'img_svg_1',
				buffer: Buffer.from('<svg></svg>'),
				contentType: 'image/svg+xml',
				isCover: true,
			}),
		/SVG|位图/,
	);
});

test('publishBlogCatalog writes blog/catalog.json with no-store and readExistingCatalog separates 404 from 500', async () => {
	let capturedCache = '';
	let capturedUrl = '';
	await publishBlogCatalog(
		storage,
		{ version: 1, generatedAt: '2026-12-04T00:00:00.000Z', posts: [] },
		async (url, init) => {
			capturedUrl = String(url);
			capturedCache = new Headers(init?.headers).get('cache-control') ?? '';
			return new Response(null, { status: 200 });
		},
	);
	assert.ok(capturedUrl.endsWith('/sealos-blog/blog/catalog.json'));
	assert.equal(capturedCache, 'no-store');

	assert.equal(await readExistingCatalog(storage, async () => new Response('missing', { status: 404 })), null);
	await assert.rejects(
		() => readExistingCatalog(storage, async () => new Response('err', { status: 500 })),
		/500|读取失败/,
	);
});

test('ensureBlogImageUploaded normalizes EXIF orientation so stored dimensions match display orientation', async () => {
	// 40x20 image with EXIF orientation 6 (90deg CW) displays as 20x40
	const rotatedJpeg = await sharp({
		create: { width: 40, height: 20, channels: 3, background: { r: 200, g: 100, b: 50 } },
	})
		.jpeg()
		.withMetadata({ orientation: 6 })
		.toBuffer();

	let uploadedBytes: Uint8Array | null = null;
	const res = await ensureBlogImageUploaded(
		storage,
		{ fileToken: 'exif_rot_6', buffer: rotatedJpeg, contentType: 'image/jpeg' },
		async (_url, init) => {
			if (init?.method === 'HEAD') return new Response(null, { status: 404 });
			uploadedBytes = init?.body as Uint8Array;
			return new Response(null, { status: 200 });
		},
	);
	assert.equal(res.width, 20);
	assert.equal(res.height, 40);
	assert.ok(uploadedBytes !== null);
	const storedMeta = await sharp(Buffer.from(uploadedBytes)).metadata();
	assert.equal(storedMeta.width, 20);
	assert.equal(storedMeta.height, 40);
	assert.ok(!storedMeta.orientation || storedMeta.orientation === 1);
});
