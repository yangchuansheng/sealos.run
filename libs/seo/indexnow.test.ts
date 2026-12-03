import assert from 'node:assert/strict';
import test from 'node:test';
import { createIndexNowResponse } from './indexnow.ts';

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
