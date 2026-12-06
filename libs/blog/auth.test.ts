import assert from 'node:assert/strict';
import test from 'node:test';
import {
	authenticateBearerSecret,
	authenticateDraftKey,
	isAllowedBlogOrigin,
	isAllowedWebhookIp,
	parseDraftKeys,
} from './auth.ts';

test('parseDraftKeys and authenticateDraftKey return 503 when unconfigured, 401 on mismatch, and owner on match', () => {
	assert.deepEqual(parseDraftKeys('alice:key_1, bob:key_2'), [
		{ owner: 'alice', token: 'key_1' },
		{ owner: 'bob', token: 'key_2' },
	]);
	assert.deepEqual(authenticateDraftKey('Bearer x', ''), { ok: false, status: 503 });
	assert.deepEqual(authenticateDraftKey('Bearer wrong', 'alice:key_a,bob:key_b'), { ok: false, status: 401 });
	assert.deepEqual(authenticateDraftKey('Bearer key_b', 'alice:key_a,bob:key_b'), { ok: true, owner: 'bob' });
});

test('authenticateBearerSecret, webhook IP allowlist, and origin check fail closed', () => {
	assert.deepEqual(authenticateBearerSecret('Bearer s', undefined), { ok: false, status: 503 });
	assert.deepEqual(authenticateBearerSecret('Bearer wrong', 's'), { ok: false, status: 401 });
	assert.deepEqual(authenticateBearerSecret('Bearer s', 's'), { ok: true });
	assert.equal(isAllowedWebhookIp('192.0.2.1', undefined), true);
	assert.equal(isAllowedWebhookIp('192.0.2.1', '198.51.100.2'), false);
	assert.equal(isAllowedWebhookIp(null, '198.51.100.2'), false);
	assert.equal(isAllowedWebhookIp('198.51.100.2', '203.0.113.5, 198.51.100.2'), true);
	assert.equal(isAllowedBlogOrigin('https://sealos.cn', null, 'https://sealos.cn,https://sealos.run'), true);
	assert.equal(isAllowedBlogOrigin('https://evil.test', null, 'https://sealos.cn'), false);
	assert.equal(isAllowedBlogOrigin(null, 'https://sealos.cn/blog/a', 'https://sealos.cn'), true);
	assert.equal(isAllowedBlogOrigin(null, 'https://evil.test/blog/a', 'https://sealos.cn'), false);
	assert.equal(isAllowedBlogOrigin('https://sealos.cn', null, ''), false);
});
