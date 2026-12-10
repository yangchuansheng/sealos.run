import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { parseStaticPagesPushArgs, submitStaticSitemapPages } from '../../scripts/submit-static-pages.ts';
import {
	buildBlogPublishUrls,
	extractSitemapLocUrls,
	normalizeSearchPushUrls,
	notifySearchEnginesForUrls,
	notifySearchEnginesOnBlogPublish,
} from './search-push.ts';

test('buildBlogPublishUrls builds deduplicated canonical article URLs without duplicating /blog', () => {
	assert.deepEqual(buildBlogPublishUrls(['post-a', ' post-b ', 'post-a', '/blog/post-c/', '']), [
		'https://sealos.cn/blog/post-a',
		'https://sealos.cn/blog/post-b',
		'https://sealos.cn/blog/post-c',
	]);
	assert.deepEqual(buildBlogPublishUrls([]), []);
});

test('notifySearchEnginesOnBlogPublish submits /blog+articles to IndexNow and article-only URLs to Bing Webmaster & Baidu when configured', async () => {
	const requests: Array<{ url: string; method?: string; body?: string; contentType?: string | null }> = [];
	const warned: string[] = [];
	const origWarn = console.warn;
	console.warn = (...args: unknown[]) => {
		warned.push(args.map(String).join(' '));
	};
	try {
		const report = await notifySearchEnginesOnBlogPublish(
			['deploy-n8n', 'deploy-dify'],
			{
				INDEXNOW_KEY: 'test-indexnow-key-1234',
				BING_WEBMASTER_API_KEY: 'test-bing-api-key-9482',
				BAIDU_PUSH_TOKEN: 'test-baidu-token-1234',
			},
			async (input, init) => {
				const headers = new Headers(init?.headers);
				requests.push({
					url: String(input),
					method: init?.method,
					body: typeof init?.body === 'string' ? init.body : undefined,
					contentType: headers.get('content-type'),
				});
				return new Response(JSON.stringify({ d: null, success: 2 }), { status: 200 });
			},
		);

		assert.equal(report.indexNow.status, 'ok');
		assert.equal(report.indexNow.submittedCount, 3);
		assert.equal(report.bingWebmaster.status, 'ok');
		assert.equal(report.bingWebmaster.submittedCount, 2);
		assert.equal(report.baidu.status, 'ok');
		assert.equal(report.baidu.submittedCount, 2);
		assert.equal(requests.length, 3);
		assert.equal(warned.length, 0, 'configured all-ok run must not emit skip or error warnings');

		const indexNowReq = requests[0];
		assert.equal(indexNowReq?.url, 'https://api.indexnow.org/indexnow');
		assert.equal(indexNowReq?.method, 'POST');
		assert.deepEqual(JSON.parse(indexNowReq?.body ?? '{}'), {
			host: 'sealos.cn',
			key: 'test-indexnow-key-1234',
			keyLocation: 'https://sealos.cn/test-indexnow-key-1234.txt',
			urlList: [
				'https://sealos.cn/blog',
				'https://sealos.cn/blog/deploy-n8n',
				'https://sealos.cn/blog/deploy-dify',
			],
		});

		const bingReq = requests[1];
		assert.equal(
			bingReq?.url,
			'https://ssl.bing.com/webmaster/api.svc/json/SubmitUrlbatch?apikey=test-bing-api-key-9482',
		);
		assert.equal(bingReq?.method, 'POST');
		assert.equal(bingReq?.contentType, 'application/json; charset=utf-8');
		assert.deepEqual(JSON.parse(bingReq?.body ?? '{}'), {
			siteUrl: 'https://sealos.cn',
			urlList: ['https://sealos.cn/blog/deploy-n8n', 'https://sealos.cn/blog/deploy-dify'],
		});

		const baiduReq = requests[2];
		assert.equal(baiduReq?.url, 'http://data.zz.baidu.com/urls?site=sealos.cn&token=test-baidu-token-1234');
		assert.equal(baiduReq?.method, 'POST');
		assert.equal(baiduReq?.body, 'https://sealos.cn/blog/deploy-n8n\nhttps://sealos.cn/blog/deploy-dify');
	} finally {
		console.warn = origWarn;
	}
});

test('notifySearchEnginesOnBlogPublish chunks oversized URL lists per provider batch limit', async () => {
	const indexNowBatches: string[][] = [];
	const bingBatches: string[][] = [];
	const baiduBatches: string[][] = [];

	const report = await notifySearchEnginesOnBlogPublish(
		['p1', 'p2', 'p3', 'p4', 'p5'],
		{
			INDEXNOW_KEY: 'test-batch-key-1234',
			BING_WEBMASTER_API_KEY: 'test-bing-key-5120',
			BAIDU_PUSH_TOKEN: 'test-baidu-token-1234',
		},
		async (input, init) => {
			const url = String(input);
			const body = typeof init?.body === 'string' ? init.body : '';
			if (url.includes('indexnow')) {
				const parsed = JSON.parse(body) as { urlList: string[] };
				indexNowBatches.push(parsed.urlList);
				return new Response('', { status: 200 });
			}
			if (url.includes('bing.com/webmaster')) {
				const parsed = JSON.parse(body) as { urlList: string[] };
				bingBatches.push(parsed.urlList);
				return new Response(JSON.stringify({ d: null }), { status: 200 });
			}
			baiduBatches.push(body.split('\n'));
			return new Response(JSON.stringify({ success: body.split('\n').length }), { status: 200 });
		},
		{ indexNowBatchSize: 2, bingWebmasterBatchSize: 2, baiduBatchSize: 2 },
	);

	assert.equal(report.indexNow.status, 'ok');
	assert.equal(report.indexNow.submittedCount, 6);
	assert.deepEqual(indexNowBatches, [
		['https://sealos.cn/blog', 'https://sealos.cn/blog/p1'],
		['https://sealos.cn/blog/p2', 'https://sealos.cn/blog/p3'],
		['https://sealos.cn/blog/p4', 'https://sealos.cn/blog/p5'],
	]);

	assert.equal(report.bingWebmaster.status, 'ok');
	assert.equal(report.bingWebmaster.submittedCount, 5);
	assert.deepEqual(bingBatches, [
		['https://sealos.cn/blog/p1', 'https://sealos.cn/blog/p2'],
		['https://sealos.cn/blog/p3', 'https://sealos.cn/blog/p4'],
		['https://sealos.cn/blog/p5'],
	]);

	assert.equal(report.baidu.status, 'ok');
	assert.equal(report.baidu.submittedCount, 5);
	assert.deepEqual(baiduBatches, [
		['https://sealos.cn/blog/p1', 'https://sealos.cn/blog/p2'],
		['https://sealos.cn/blog/p3', 'https://sealos.cn/blog/p4'],
		['https://sealos.cn/blog/p5'],
	]);
});

test('notifySearchEnginesOnBlogPublish logs skipped unconfigured channels, isolates single-channel failures, redacts secrets, and never throws', async () => {
	const warned: string[] = [];
	const origWarn = console.warn;
	console.warn = (...args: unknown[]) => {
		warned.push(args.map(String).join(' '));
	};
	try {
		const skipped = await notifySearchEnginesOnBlogPublish(['post-a'], {});
		assert.equal(skipped.indexNow.status, 'skipped');
		assert.equal(skipped.bingWebmaster.status, 'skipped');
		assert.equal(skipped.baidu.status, 'skipped');
		assert.ok(
			warned.some(
				(line) =>
					line.includes('skipped unconfigured channel(s)') &&
					line.includes('indexNow') &&
					line.includes('bingWebmaster') &&
					line.includes('baidu'),
			),
			'unconfigured channels must emit a warning log so skips are observable in production',
		);

		warned.length = 0;
		const reservedSkipped = await notifySearchEnginesOnBlogPublish(
			['post-a'],
			{ INDEXNOW_KEY: 'api-key123' },
			async () => {
				throw new Error('fetch must not be called for reserved IndexNow keys');
			},
		);
		assert.equal(reservedSkipped.indexNow.status, 'skipped');
		assert.equal(reservedSkipped.indexNow.reason, 'missing_or_invalid_indexnow_key');

		warned.length = 0;
		const partialFailure = await notifySearchEnginesOnBlogPublish(
			['post-a'],
			{
				INDEXNOW_KEY: 'dummy-indexnow-key-9999',
				BING_WEBMASTER_API_KEY: 'bing-secret-key-4411',
				BAIDU_PUSH_TOKEN: 'dummy-baidu-secret-9999',
			},
			async (input) => {
				const url = String(input);
				if (url.includes('indexnow')) {
					return new Response('rate limited for dummy-indexnow-key-9999', { status: 429 });
				}
				if (url.includes('bing.com/webmaster')) {
					throw new Error(
						'fetch failed: https://ssl.bing.com/webmaster/api.svc/json/SubmitUrlbatch?apikey=bing-secret-key-4411',
					);
				}
				return new Response(JSON.stringify({ success: 1 }), { status: 200 });
			},
		);
		assert.equal(partialFailure.indexNow.status, 'failed');
		assert.equal(partialFailure.bingWebmaster.status, 'failed');
		assert.equal(partialFailure.baidu.status, 'ok', 'other channels must still succeed when one channel fails');
		assert.equal(
			partialFailure.bingWebmaster.error?.includes('bing-secret-key-4411'),
			false,
			'returned Bing error must redact apikey',
		);
		assert.ok(partialFailure.bingWebmaster.error?.includes('[REDACTED]'));
		for (const line of warned) {
			assert.equal(line.includes('dummy-indexnow-key-9999'), false, 'warning log must redact IndexNow key');
			assert.equal(
				line.includes('bing-secret-key-4411'),
				false,
				'warning log must redact Bing Webmaster API key',
			);
			assert.equal(line.includes('dummy-baidu-secret-9999'), false, 'warning log must redact Baidu token');
		}

		warned.length = 0;
		const baiduFailed = await notifySearchEnginesOnBlogPublish(
			['post-a'],
			{
				INDEXNOW_KEY: 'dummy-indexnow-key-9999',
				BING_WEBMASTER_API_KEY: 'bing-secret-key-4411',
				BAIDU_PUSH_TOKEN: 'dummy-baidu-secret-9999',
			},
			async (input) => {
				if (String(input).includes('baidu.com')) {
					throw new Error(
						'fetch failed: http://data.zz.baidu.com/urls?site=sealos.cn&token=dummy-baidu-secret-9999',
					);
				}
				return new Response(JSON.stringify({ d: null }), { status: 200 });
			},
		);
		assert.equal(baiduFailed.indexNow.status, 'ok');
		assert.equal(baiduFailed.bingWebmaster.status, 'ok');
		assert.equal(baiduFailed.baidu.status, 'failed');
		assert.equal(
			baiduFailed.baidu.error?.includes('dummy-baidu-secret-9999'),
			false,
			'returned Baidu error must redact token',
		);
		assert.ok(baiduFailed.baidu.error?.includes('[REDACTED]'));
		for (const line of warned) {
			assert.equal(line.includes('dummy-baidu-secret-9999'), false, 'warning log must redact Baidu token');
		}
	} finally {
		console.warn = origWarn;
	}
});

test('normalizeSearchPushUrls and extractSitemapLocUrls keep only canonical site HTTPS URLs and reject sitemapindex XML', () => {
	assert.deepEqual(
		normalizeSearchPushUrls([
			'https://sealos.cn/',
			'https://sealos.cn/downloads',
			'https://sealos.cn/downloads',
			'http://sealos.cn/insecure',
			'https://sealos.io/foreign',
			'not-a-url',
			'',
		]),
		['https://sealos.cn/', 'https://sealos.cn/downloads'],
	);

	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://sealos.cn/</loc></url>
  <url><loc><![CDATA[https://sealos.cn/compare/zeabur]]></loc></url>
  <url><loc>https://sealos.cn/products/app-store/dify?a=1&amp;b=2&#38;c=3&#x26;d=4</loc></url>
  <url><loc>https://evil.example/ignored</loc></url>
</urlset>`;
	assert.deepEqual(extractSitemapLocUrls(xml), [
		'https://sealos.cn/',
		'https://sealos.cn/compare/zeabur',
		'https://sealos.cn/products/app-store/dify?a=1&b=2&c=3&d=4',
	]);

	assert.throws(
		() =>
			extractSitemapLocUrls(
				'<sitemapindex><sitemap><loc>https://sealos.cn/sitemap-pages.xml</loc></sitemap></sitemapindex>',
			),
		/Expected a leaf <urlset> sitemap XML/u,
	);
});

test('notifySearchEnginesForUrls submits static URLs across all 3 engines with optional per-channel caps', async () => {
	const indexNowUrls: string[] = [];
	const bingUrls: string[] = [];
	const baiduUrls: string[] = [];

	const report = await notifySearchEnginesForUrls(
		[
			'https://sealos.cn/',
			'https://sealos.cn/downloads',
			'https://sealos.cn/compare/zeabur',
			'https://sealos.cn/products/app-store/dify',
		],
		{
			INDEXNOW_KEY: 'test-key-static-1234',
			BING_WEBMASTER_API_KEY: 'test-bing-static-key',
			BAIDU_PUSH_TOKEN: 'test-baidu-static-tok',
		},
		async (input, init) => {
			const url = String(input);
			const body = typeof init?.body === 'string' ? init.body : '';
			if (url.includes('indexnow')) {
				const parsed = JSON.parse(body) as { urlList: string[] };
				indexNowUrls.push(...parsed.urlList);
				return new Response('', { status: 200 });
			}
			if (url.includes('bing.com/webmaster')) {
				const parsed = JSON.parse(body) as { urlList: string[] };
				bingUrls.push(...parsed.urlList);
				return new Response(JSON.stringify({ d: null }), { status: 200 });
			}
			baiduUrls.push(...body.split('\n'));
			return new Response(JSON.stringify({ success: body.split('\n').length }), { status: 200 });
		},
		{ bingWebmasterMaxUrls: 2, baiduMaxUrls: 3 },
	);

	assert.equal(report.urls.length, 4);
	assert.equal(report.indexNow.status, 'ok');
	assert.equal(report.indexNow.submittedCount, 4);
	assert.equal(report.bingWebmaster.status, 'ok');
	assert.equal(report.bingWebmaster.submittedCount, 2);
	assert.equal(report.baidu.status, 'ok');
	assert.equal(report.baidu.submittedCount, 3);
	assert.equal(indexNowUrls.length, 4);
	assert.equal(bingUrls.length, 2);
	assert.equal(baiduUrls.length, 3);
});

test('submitStaticSitemapPages supports dry-run, 3-engine push from sitemap-pages.xml, arg parsing, and fails loud when sitemap file is missing', async () => {
	const parsedArgs = parseStaticPagesPushArgs(['--dry-run', '--limit', '10', '--baidu-limit', '5'], {
		BING_SUBMIT_LIMIT: '8',
	});
	assert.equal(parsedArgs.dryRun, true);
	assert.equal(parsedArgs.limit, 10);
	assert.equal(parsedArgs.baiduLimit, 5);
	assert.equal(parsedArgs.bingLimit, 8);
	assert.throws(() => parseStaticPagesPushArgs(['--limit', '0']), /positive integer/u);
	assert.throws(() => parseStaticPagesPushArgs(['--unknown']), /Unknown argument/u);

	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-static-push-'));
	try {
		const missingPath = path.join(tmpDir, 'missing.xml');
		await assert.rejects(() => submitStaticSitemapPages({ sitemapPath: missingPath }), /generate:sitemap-pages/u);

		const sitemapPath = path.join(tmpDir, 'sitemap-pages.xml');
		await fs.writeFile(
			sitemapPath,
			`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://sealos.cn/</loc></url>
  <url><loc>https://sealos.cn/downloads</loc></url>
  <url><loc>https://sealos.cn/compare/zeabur</loc></url>
</urlset>`,
			'utf8',
		);

		const drySummary = await submitStaticSitemapPages({
			sitemapPath,
			dryRun: true,
			limit: 2,
			env: { INDEXNOW_KEY: 'valid-indexnow-key-1234', BAIDU_PUSH_TOKEN: 'secret-token-value' },
			fetchImpl: async () => {
				throw new Error('dry-run must never issue network calls');
			},
		});
		assert.equal(drySummary.totalSitemapUrls, 3);
		assert.equal(drySummary.selectedUrls, 2);
		assert.deepEqual(drySummary.configuredChannels, {
			indexNow: true,
			bingWebmaster: false,
			baidu: true,
		});
		assert.equal(JSON.stringify(drySummary).includes('secret-token-value'), false);

		const pushCalls: string[] = [];
		const liveSummary = await submitStaticSitemapPages({
			sitemapPath,
			dryRun: false,
			baiduLimit: 2,
			env: {
				INDEXNOW_KEY: 'valid-indexnow-key-1234',
				BING_WEBMASTER_API_KEY: 'bing-key-test',
				BAIDU_PUSH_TOKEN: 'baidu-token-test',
			},
			fetchImpl: async (input) => {
				pushCalls.push(String(input));
				return new Response(JSON.stringify({ d: null, success: 2 }), { status: 200 });
			},
		});
		assert.equal(pushCalls.length, 3);
		assert.ok(
			pushCalls.some((url) => url.startsWith('http://data.zz.baidu.com/urls?')),
			'static push must submit Baidu URLs over HTTP',
		);
		assert.equal(liveSummary.report?.indexNow.submittedCount, 3);
		assert.equal(liveSummary.report?.bingWebmaster.submittedCount, 3);
		assert.equal(liveSummary.report?.baidu.submittedCount, 2);
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});
