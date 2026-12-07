import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { createIndexNowResponse } from './indexnow.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('createIndexNowResponse serves exact /<key>.txt match with text/plain and rejects non-exact or reserved paths', async () => {
	const key = '1a2b3c4d5e6f7a8b';
	const hit = createIndexNowResponse(`/${key}.txt`, `  ${key}  `);
	assert.ok(hit);
	assert.equal(hit.status, 200);
	assert.equal(hit.headers.get('content-type'), 'text/plain; charset=utf-8');
	assert.equal(hit.headers.get('cache-control'), 'no-store');
	assert.equal(await hit.text(), key);

	for (const [pathname, rawKey] of [
		[`/${key}.txt/`, key],
		[`/${key.toUpperCase()}.txt`, key],
		['/other.txt', key],
		[`/zh/${key}.txt`, key],
		['/short.txt', 'short'],
		['/robots.txt', 'robots'],
		['/llms.txt', 'llms'],
		['/api-key123.txt', 'api-key123'],
		[`/${key}.txt`, undefined],
		[`/${key}.txt`, '   '],
		['/bad/key.txt', 'bad/key1234'],
	] as const) {
		assert.equal(createIndexNowResponse(pathname, rawKey), null, `${pathname} / ${String(rawKey)}`);
	}
});

test('IndexNow batch submission CLI validates INDEXNOW_KEY strictly, chunks batches, and redacts key on errors', async () => {
	const scriptHref = pathToFileURL(path.join(repoRoot, 'scripts/submit-indexnow-urls.mjs')).href;
	const mod = (await import(scriptHref)) as {
		SITEMAP_URLS?: string[];
		getIndexNowKey?: (env?: Record<string, string | undefined>) => string;
		chunkUrls?: (urls: string[], batchSize: number) => string[][];
		submitIndexNowUrls?: (options?: {
			env?: Record<string, string | undefined>;
			fetchImpl?: typeof fetch;
			batchSize?: number;
		}) => Promise<{ submittedCount: number; batches: number }>;
	};

	assert.deepEqual(mod.SITEMAP_URLS, ['https://sealos.cn/sitemap.xml', 'https://sealos.cn/blog/sitemap.xml']);
	assert.ok(typeof mod.submitIndexNowUrls === 'function', 'submitIndexNowUrls must be exported');
	const submitIndexNowUrls = mod.submitIndexNowUrls;
	assert.throws(() => mod.getIndexNowKey?.({}), /INDEXNOW_KEY/);
	assert.throws(() => mod.getIndexNowKey?.({ INDEXNOW_KEY: 'short' }), /INDEXNOW_KEY/);
	assert.throws(() => mod.getIndexNowKey?.({ INDEXNOW_KEY: 'api123456' }), /INDEXNOW_KEY/);
	assert.equal(mod.getIndexNowKey?.({ INDEXNOW_KEY: 'API-key123' }), 'API-key123');
	assert.ok(createIndexNowResponse('/API-key123.txt', 'API-key123'), 'mixed-case API* keys match proxy.ts matcher');
	assert.equal(mod.getIndexNowKey?.({ INDEXNOW_KEY: '  test-indexnow-key-1234  ' }), 'test-indexnow-key-1234');
	assert.equal(mod.getIndexNowKey?.({ INDEXNOW_KEY: 'AbCd1234-EfGh5678' }), 'AbCd1234-EfGh5678');
	const mixedCaseHit = createIndexNowResponse('/AbCd1234-EfGh5678.txt', 'AbCd1234-EfGh5678');
	assert.ok(mixedCaseHit, 'server verification route must accept mixed-case keys identically to CLI');
	assert.deepEqual(mod.chunkUrls?.(['a', 'b', 'c'], 2), [['a', 'b'], ['c']]);

	const postedBatches: Array<{ host: string; key: string; keyLocation: string; urlList: string[] }> = [];
	const res = await submitIndexNowUrls({
		env: { INDEXNOW_KEY: 'test-indexnow-key-1234' },
		batchSize: 2,
		fetchImpl: async (input, init) => {
			const url = String(input);
			if (url.endsWith('/blog/sitemap.xml')) {
				return new Response('<urlset><url><loc>https://sealos.cn/blog/p1</loc></url></urlset>', {
					status: 200,
				});
			}
			if (url.endsWith('/sitemap.xml')) {
				return new Response(
					'<urlset><url><loc>https://sealos.cn/</loc></url><url><loc>https://sealos.cn/docs</loc></url></urlset>',
					{ status: 200 },
				);
			}
			postedBatches.push(JSON.parse(String(init?.body ?? '{}')));
			return new Response(null, { status: 202 });
		},
	});
	assert.deepEqual(res, { submittedCount: 3, batches: 2 });
	assert.equal(postedBatches.length, 2);
	assert.equal(postedBatches[0]?.host, 'sealos.cn');
	assert.equal(postedBatches[0]?.keyLocation, 'https://sealos.cn/test-indexnow-key-1234.txt');
	assert.equal(postedBatches[0]?.urlList.length, 2);
	assert.equal(postedBatches[1]?.urlList.length, 1);

	await assert.rejects(
		() =>
			submitIndexNowUrls({
				env: { INDEXNOW_KEY: 'secret-indexnow-key-9999' },
				fetchImpl: async (input) => {
					const url = String(input);
					if (url.endsWith('sitemap.xml')) {
						return new Response('<urlset><url><loc>https://sealos.cn/</loc></url></urlset>', {
							status: 200,
						});
					}
					return new Response('rejected key=secret-indexnow-key-9999', { status: 403 });
				},
			}),
		(err: unknown) => {
			assert.ok(err instanceof Error);
			assert.equal(err.message.includes('secret-indexnow-key-9999'), false, 'error must redact INDEXNOW_KEY');
			assert.ok(err.message.includes('[REDACTED]'));
			return true;
		},
	);
});

test('IndexNow and Baidu CLI direct-execution guards handle spaces, percent-encoding, relative paths, and symlinks', async () => {
	const indexNowPath = path.join(repoRoot, 'scripts/submit-indexnow-urls.mjs');
	const baiduPath = path.join(repoRoot, 'scripts/submit-baidu-urls.mjs');
	const indexNowSource = await fs.readFile(indexNowPath, 'utf8');
	const baiduSource = await fs.readFile(baiduPath, 'utf8');

	const rawFileUrlGuard = /file:\/\/\$\{process\.argv\[1\]\}/;
	assert.equal(
		rawFileUrlGuard.test(indexNowSource),
		false,
		'submit-indexnow-urls.mjs must not compare import.meta.url with raw process.argv[1] file URL string',
	);
	assert.equal(
		rawFileUrlGuard.test(baiduSource),
		false,
		'submit-baidu-urls.mjs must not compare import.meta.url with raw process.argv[1] file URL string',
	);

	const baiduMod = (await import(pathToFileURL(baiduPath).href)) as {
		isDirectExecution?: (moduleUrl: string, argvPath?: string) => boolean;
	};
	assert.ok(typeof baiduMod.isDirectExecution === 'function', 'isDirectExecution must be exported');
	const { isDirectExecution } = baiduMod;

	const spacedPath = '/tmp/sealos repo %25/scripts/submit-indexnow-urls.mjs';
	assert.equal(isDirectExecution(pathToFileURL(spacedPath).href, spacedPath), true);
	assert.equal(isDirectExecution(pathToFileURL(indexNowPath).href, path.relative(process.cwd(), indexNowPath)), true);
	assert.equal(isDirectExecution(pathToFileURL(indexNowPath).href, baiduPath), false);
	assert.equal(isDirectExecution(pathToFileURL(indexNowPath).href, undefined), false);

	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-cli-guard-'));
	try {
		const linkPath = path.join(tmpDir, 'submit-indexnow-link.mjs');
		await fs.symlink(indexNowPath, linkPath);
		assert.equal(isDirectExecution(pathToFileURL(indexNowPath).href, linkPath), true);
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});
