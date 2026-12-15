import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
	GLOBAL_APP_STORE_ROUTE_SLUGS,
	GLOBAL_APP_STORE_TEMPLATE_SLUGS,
	getGlobalAppStoreUrl,
	getGlobalBlogUrl,
	getGlobalProductUrl,
} from './global-links.ts';

test('global App Store alternates only cover audited templates and verified Chinese routes', () => {
	assert.equal(GLOBAL_APP_STORE_TEMPLATE_SLUGS.size, 223);
	assert.equal(GLOBAL_APP_STORE_ROUTE_SLUGS.size, 4);
	assert.equal(GLOBAL_APP_STORE_TEMPLATE_SLUGS.size + GLOBAL_APP_STORE_ROUTE_SLUGS.size, 227);
	assert.equal(getGlobalAppStoreUrl('dify'), 'https://sealos.io/products/app-store/dify/');
	assert.equal(getGlobalAppStoreUrl('fastgpt-pro'), undefined);
	assert.equal(getGlobalAppStoreUrl('halo'), undefined);

	const templatesRoot = path.resolve(import.meta.dirname, '../../content/appstore/templates');
	for (const slug of GLOBAL_APP_STORE_TEMPLATE_SLUGS) {
		assert.equal(fs.existsSync(path.join(templatesRoot, `${slug}.md`)), true, slug);
	}
	for (const slug of GLOBAL_APP_STORE_ROUTE_SLUGS) {
		assert.equal(getGlobalAppStoreUrl(slug), `https://sealos.io/products/app-store/${slug}/`, slug);
		assert.equal(GLOBAL_APP_STORE_TEMPLATE_SLUGS.has(slug), false, slug);
	}
});

test('global blog and product alternates use only verified canonical counterparts', () => {
	assert.equal(getGlobalBlogUrl('what-is-sealos'), 'https://sealos.io/blog/what-is-sealos/');
	assert.equal(getGlobalBlogUrl('what-is-docker'), undefined);
	assert.equal(getGlobalProductUrl('/products/database'), 'https://sealos.io/products/databases/');
	assert.equal(getGlobalProductUrl('/products/aiproxy'), undefined);
});
