import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { buildCanonicalUrl, SITE_DOMAIN, SITE_NAME, SITE_URL, serializeJsonLd } from './site.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('site canonical constants point to https://sealos.cn', () => {
	assert.equal(SITE_URL, 'https://sealos.cn');
	assert.equal(SITE_DOMAIN, 'sealos.cn');
	assert.equal(SITE_NAME, 'Sealos');
	assert.equal(buildCanonicalUrl('/'), 'https://sealos.cn');
	assert.equal(buildCanonicalUrl('/products/app-store'), 'https://sealos.cn/products/app-store');
	assert.equal(buildCanonicalUrl('blog/test/'), 'https://sealos.cn/blog/test');
});

test('public SEO files do not hardcode https://sealos.run while preserving Baidu script and handoff contract', async () => {
	const seoFiles = [
		'app/robots.ts',
		'app/sitemap.ts',
		'app/showcase/sitemap.ts',
		'app/[locale]/(landing)/(home)/page.tsx',
		'app/[locale]/(landing)/about-us/page.tsx',
		'app/[locale]/(landing)/about-us/sections/ContactSection.tsx',
		'app/[locale]/(landing)/blog/page.tsx',
		'app/[locale]/(landing)/legal/cookie-policy/page.tsx',
		'app/[locale]/(landing)/legal/privacy-policy/page.tsx',
		'app/[locale]/(landing)/legal/terms-of-service/page.tsx',
		'app/[locale]/(landing)/legal/utils/legal-pages.ts',
		'app/[locale]/(landing)/pricing/payg/page.tsx',
		'app/[locale]/(landing)/private-cloud/page.tsx',
		'app/[locale]/(landing)/products/page.tsx',
		'app/[locale]/(landing)/products/aiproxy/page.tsx',
		'app/[locale]/(landing)/products/database/page.tsx',
		'app/[locale]/(landing)/products/devbox/page.tsx',
		'app/[locale]/(landing)/products/launchpad/page.tsx',
		'app/[locale]/(landing)/products/oss/page.tsx',
		'app/[locale]/(landing)/showcase/page.tsx',
		'app/[locale]/(landing)/showcase/[id]/page.tsx',
		'app/[locale]/(landing)/solutions/page.tsx',
		'libs/seo/deepseek-harness.ts',
		'libs/seo/llms.ts',
	];

	for (const rel of seoFiles) {
		const content = await fs.readFile(path.join(repoRoot, rel), 'utf8');
		assert.equal(content.includes('https://sealos.run'), false, `${rel} still contains https://sealos.run`);
	}

	const legalPages = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/legal/utils/legal-pages.ts'),
		'utf8',
	);
	assert.ok(legalPages.includes('主站域名 sealos.cn'));

	const baiduScript = await fs.readFile(path.join(repoRoot, 'scripts/submit-baidu-urls.mjs'), 'utf8');
	assert.ok(baiduScript.includes("const SITE_URL = 'https://sealos.run';"));
});

test('serializeJsonLd escapes < to prevent </script> breakout while preserving valid JSON', () => {
	const payload = {
		title: 'Evil</script><script>alert(1)</script>',
		description: 'a < b & c',
	};
	const serialized = serializeJsonLd(payload);
	assert.equal(serialized.includes('<'), false);
	assert.ok(serialized.includes('\\u003c/script>'));
	assert.deepEqual(JSON.parse(serialized), payload);
});
