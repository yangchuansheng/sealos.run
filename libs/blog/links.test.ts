import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeFeishuLinkUrl, toFeishuExternalUrl, toSiteHref } from './links.ts';

test('round-trips internal relative links via https://sealos.cn and marks external links', () => {
	assert.equal(
		toFeishuExternalUrl('/use-cases/deepseek-harness#cost'),
		'https://sealos.cn/use-cases/deepseek-harness#cost',
	);
	assert.deepEqual(toSiteHref(encodeURIComponent('https://sealos.cn/use-cases/deepseek-harness#cost')), {
		href: '/use-cases/deepseek-harness#cost',
		external: false,
	});
	assert.deepEqual(toSiteHref(encodeURIComponent('https://sealos.cn')), {
		href: '/',
		external: false,
	});
	assert.deepEqual(toSiteHref(encodeURIComponent('https://docs.example.com/a?x=1')), {
		href: 'https://docs.example.com/a?x=1',
		external: true,
	});
	assert.deepEqual(toSiteHref('mailto:support@sealos.cn'), {
		href: 'mailto:support@sealos.cn',
		external: true,
	});
});

test('rejects disallowed protocols including encoded javascript:, protocol-relative //, and malformed percent-encoding', () => {
	assert.throws(() => decodeFeishuLinkUrl('%6a%61%76%61%73%63%72%69%70%74%3aalert(1)'), /协议|protocol/i);
	assert.throws(() => decodeFeishuLinkUrl('data:text/html,<script>'), /协议|protocol/i);
	assert.throws(() => decodeFeishuLinkUrl('https://sealos.cn/%ZZ'), /编码|URL/i);
	assert.throws(() => toFeishuExternalUrl('javascript:void(0)'), /协议|protocol/i);
	assert.throws(() => toFeishuExternalUrl('//evil.test/x'), /协议|URL/i);
});
