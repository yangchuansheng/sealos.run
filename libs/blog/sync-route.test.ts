import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import type { drainBlogSync } from './sync.ts';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
		if (specifier === 'next/cache') {
			return { url: 'data:text/javascript,export function revalidatePath() {}', shortCircuit: true };
		}
		if (specifier.startsWith('@/')) {
			return nextResolve(new URL(`../../${specifier.slice(2)}.ts`, import.meta.url).href, context);
		}
		if (specifier.startsWith('.') && !specifier.endsWith('.ts') && context.parentURL?.includes('/libs/blog/')) {
			return nextResolve(new URL(`${specifier}.ts`, context.parentURL).href, context);
		}
		return nextResolve(specifier, context);
	},
});
const { handleBlogSyncRequest } = await import('../../app/api/blog/sync/route.ts');

const secret = ['fixture', 'blog', 'sync', 'secret'].join('-');

function request(query = ''): Request {
	return new Request(`https://sealos.cn/api/blog/sync${query}`, {
		method: 'POST',
		headers: { authorization: `Bearer ${secret}` },
	});
}

test('blog sync route passes explicit refresh and force flags without bypassing authentication', async () => {
	const calls: Parameters<typeof drainBlogSync>[0][] = [];
	let invalidations = 0;
	const response = await handleBlogSyncRequest(request('?refresh=1&force=1'), {
		secret,
		drain: async (options) => {
			calls.push(options);
			return { status: 'ok', passes: 1, publishedSlugs: ['live-post'], failedCount: 0, offlineCount: 0 };
		},
		invalidate: () => {
			invalidations += 1;
		},
	});

	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		status: 'ok',
		passes: 1,
		publishedSlugs: ['live-post'],
		failedCount: 0,
		offlineCount: 0,
	});
	assert.equal(calls.length, 1);
	assert.equal(calls[0]?.scheduled, false);
	assert.equal(calls[0]?.refreshPublished, true);
	assert.equal(calls[0]?.force, true);
	assert.equal(calls[0]?.revalidate, true);
	calls[0]?.onPublished?.(['live-post']);
	assert.equal(invalidations, 1);
});

test('blog sync route defaults to normal reconciliation and authenticates before syncing', async () => {
	const calls: Parameters<typeof drainBlogSync>[0][] = [];
	const response = await handleBlogSyncRequest(request(), {
		secret,
		drain: async (options) => {
			calls.push(options);
			return { status: 'ok', passes: 1, publishedSlugs: [], failedCount: 0, offlineCount: 0 };
		},
	});
	assert.equal(response.status, 200);
	assert.equal(calls[0]?.refreshPublished, false);
	assert.equal(calls[0]?.force, false);

	const unauthorized = await handleBlogSyncRequest(
		new Request('https://sealos.cn/api/blog/sync?refresh=1', { method: 'POST' }),
		{
			secret,
			drain: async () => {
				throw new Error('unauthorized request must not sync');
			},
		},
	);
	assert.equal(unauthorized.status, 401);
	assert.deepEqual(await unauthorized.json(), { error: 'unauthorized' });
});
