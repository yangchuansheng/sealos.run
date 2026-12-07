import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBlogPublishUrls, notifySearchEnginesOnBlogPublish } from './search-push.ts';

test('buildBlogPublishUrls builds deduplicated canonical article URLs without duplicating /blog', () => {
	assert.deepEqual(buildBlogPublishUrls(['post-a', ' post-b ', 'post-a', '/blog/post-c/', '']), [
		'https://sealos.cn/blog/post-a',
		'https://sealos.cn/blog/post-b',
		'https://sealos.cn/blog/post-c',
	]);
	assert.deepEqual(buildBlogPublishUrls([]), []);
});

test('notifySearchEnginesOnBlogPublish submits /blog+articles to IndexNow and article-only URLs to Baidu when configured', async () => {
	const requests: Array<{ url: string; method?: string; body?: string; contentType?: string | null }> = [];
	const report = await notifySearchEnginesOnBlogPublish(
		['deploy-n8n', 'deploy-dify'],
		{
			INDEXNOW_KEY: 'test-indexnow-key-1234',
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
			return new Response(JSON.stringify({ success: 2 }), { status: 200 });
		},
	);

	assert.equal(report.indexNow.status, 'ok');
	assert.equal(report.indexNow.submittedCount, 3);
	assert.equal(report.baidu.status, 'ok');
	assert.equal(report.baidu.submittedCount, 2);
	assert.equal(requests.length, 2);

	const indexNowReq = requests[0];
	assert.equal(indexNowReq?.url, 'https://api.indexnow.org/indexnow');
	assert.equal(indexNowReq?.method, 'POST');
	assert.deepEqual(JSON.parse(indexNowReq?.body ?? '{}'), {
		host: 'sealos.cn',
		key: 'test-indexnow-key-1234',
		keyLocation: 'https://sealos.cn/test-indexnow-key-1234.txt',
		urlList: ['https://sealos.cn/blog', 'https://sealos.cn/blog/deploy-n8n', 'https://sealos.cn/blog/deploy-dify'],
	});

	const baiduReq = requests[1];
	assert.equal(baiduReq?.url, 'https://data.zz.baidu.com/urls?site=sealos.cn&token=test-baidu-token-1234');
	assert.equal(baiduReq?.method, 'POST');
	assert.equal(baiduReq?.body, 'https://sealos.cn/blog/deploy-n8n\nhttps://sealos.cn/blog/deploy-dify');
});

test('notifySearchEnginesOnBlogPublish chunks oversized URL lists per provider batch limit', async () => {
	const indexNowBatches: string[][] = [];
	const baiduBatches: string[][] = [];

	const report = await notifySearchEnginesOnBlogPublish(
		['p1', 'p2', 'p3', 'p4', 'p5'],
		{
			INDEXNOW_KEY: 'test-batch-key-1234',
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
			baiduBatches.push(body.split('\n'));
			return new Response(JSON.stringify({ success: body.split('\n').length }), { status: 200 });
		},
		{ indexNowBatchSize: 2, baiduBatchSize: 2 },
	);

	assert.equal(report.indexNow.status, 'ok');
	assert.equal(report.indexNow.submittedCount, 6);
	assert.deepEqual(indexNowBatches, [
		['https://sealos.cn/blog', 'https://sealos.cn/blog/p1'],
		['https://sealos.cn/blog/p2', 'https://sealos.cn/blog/p3'],
		['https://sealos.cn/blog/p4', 'https://sealos.cn/blog/p5'],
	]);

	assert.equal(report.baidu.status, 'ok');
	assert.equal(report.baidu.submittedCount, 5);
	assert.deepEqual(baiduBatches, [
		['https://sealos.cn/blog/p1', 'https://sealos.cn/blog/p2'],
		['https://sealos.cn/blog/p3', 'https://sealos.cn/blog/p4'],
		['https://sealos.cn/blog/p5'],
	]);
});

test('notifySearchEnginesOnBlogPublish skips unconfigured channels, redacts secrets in logs/errors, and never throws', async () => {
	const skipped = await notifySearchEnginesOnBlogPublish(['post-a'], {});
	assert.equal(skipped.indexNow.status, 'skipped');
	assert.equal(skipped.baidu.status, 'skipped');

	const reservedSkipped = await notifySearchEnginesOnBlogPublish(
		['post-a'],
		{ INDEXNOW_KEY: 'api-key123' },
		async () => {
			throw new Error('fetch must not be called for reserved IndexNow keys');
		},
	);
	assert.equal(reservedSkipped.indexNow.status, 'skipped');
	assert.equal(reservedSkipped.indexNow.reason, 'missing_or_invalid_indexnow_key');

	const warned: string[] = [];
	const origWarn = console.warn;
	console.warn = (...args: unknown[]) => {
		warned.push(args.map(String).join(' '));
	};
	try {
		const failed = await notifySearchEnginesOnBlogPublish(
			['post-a'],
			{ INDEXNOW_KEY: 'dummy-indexnow-key-9999', BAIDU_PUSH_TOKEN: 'dummy-baidu-secret-9999' },
			async (input) => {
				if (String(input).includes('indexnow')) {
					return new Response('rate limited for dummy-indexnow-key-9999', { status: 429 });
				}
				throw new Error(
					'fetch failed: https://data.zz.baidu.com/urls?site=sealos.cn&token=dummy-baidu-secret-9999',
				);
			},
		);
		assert.equal(failed.indexNow.status, 'failed');
		assert.equal(failed.baidu.status, 'failed');
		assert.equal(
			failed.baidu.error?.includes('dummy-baidu-secret-9999'),
			false,
			'returned error must redact token',
		);
		assert.ok(failed.baidu.error?.includes('[REDACTED]'));
		for (const line of warned) {
			assert.equal(line.includes('dummy-indexnow-key-9999'), false, 'warning log must redact IndexNow key');
			assert.equal(line.includes('dummy-baidu-secret-9999'), false, 'warning log must redact Baidu token');
		}
	} finally {
		console.warn = origWarn;
	}
});
