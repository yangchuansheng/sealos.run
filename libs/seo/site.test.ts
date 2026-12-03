import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { createIndexNowResponse } from './indexnow.ts';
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

test('Baidu Tongji and unused third-party head hints are removed while Baidu URL push script stays', async () => {
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'libs/components/BaiduAnalytics.tsx')));
	const layout = await fs.readFile(path.join(repoRoot, 'app/[locale]/layout.tsx'), 'utf8');
	for (const forbidden of [
		'BaiduAnalytics',
		'hm.baidu.com',
		'googletagmanager.com',
		'google-analytics.com',
		'analytics.sealos.in',
		'engage.sealos.in',
		'fonts.googleapis.com',
		'fonts.gstatic.com',
	]) {
		assert.equal(layout.includes(forbidden), false, `layout still references ${forbidden}`);
	}
	const rehearsal = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/HeroDemo/REHEARSAL.md'),
		'utf8',
	);
	assert.equal(rehearsal.includes('hm.baidu.com'), false);
});

test('proxy checks IndexNow verification before next-intl routing', async () => {
	const proxySource = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	const proxyBodyStart = proxySource.indexOf('export default function proxy');
	assert.notEqual(proxyBodyStart, -1, 'proxy.ts must export default function proxy');
	const proxyBody = proxySource.slice(proxyBodyStart);
	const indexNowCall = proxyBody.indexOf('createIndexNowResponse(');
	const intlCall = proxyBody.indexOf('handleI18nRouting(');
	assert.ok(indexNowCall !== -1, 'proxy() must call createIndexNowResponse(');
	assert.ok(intlCall !== -1, 'proxy() must delegate to handleI18nRouting(');
	assert.ok(indexNowCall < intlCall, 'IndexNow check must run before handleI18nRouting');

	const transpiled = ts.transpileModule(proxySource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
	}).outputText;
	const intlCalls: string[] = [];
	const exportsObj: { default?: (req: { nextUrl: { pathname: string } }) => Response } = {};
	const previousKey = process.env['INDEXNOW_KEY'];
	process.env['INDEXNOW_KEY'] = 'indexnowkey1234';
	try {
		vm.runInNewContext(transpiled, {
			exports: exportsObj,
			require: (name: string) => {
				if (name === 'next-intl/middleware') {
					return () => (req: { nextUrl: { pathname: string } }) => {
						intlCalls.push(req.nextUrl.pathname);
						return new Response('intl-delegated', { status: 404 });
					};
				}
				if (name === '@/libs/i18n/routing') return { routing: {} };
				if (name === '@/libs/seo/indexnow') return { createIndexNowResponse };
				throw new Error(`Unexpected require: ${name}`);
			},
			process,
		});
		const matched = exportsObj.default?.({ nextUrl: { pathname: '/indexnowkey1234.txt' } });
		assert.equal(matched?.status, 200);
		assert.equal(await matched?.text(), 'indexnowkey1234');
		assert.deepEqual(intlCalls, []);

		const unmatched = exportsObj.default?.({ nextUrl: { pathname: '/docs' } });
		assert.equal(unmatched?.status, 404);
		assert.deepEqual(intlCalls, ['/docs']);
	} finally {
		if (previousKey === undefined) delete process.env['INDEXNOW_KEY'];
		else process.env['INDEXNOW_KEY'] = previousKey;
	}
});

test('child routes do not override root verification metadata and PII surfaces have data-clarity-mask', async () => {
	async function collectFiles(dir: string): Promise<string[]> {
		const entries = await fs.readdir(dir, { withFileTypes: true });
		const results: string[] = [];
		for (const entry of entries) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				results.push(...(await collectFiles(full)));
			} else if (entry.name === 'page.tsx' || entry.name === 'layout.tsx') {
				results.push(full);
			}
		}
		return results;
	}

	const appFiles = await collectFiles(path.join(repoRoot, 'app'));
	const rootLayoutPath = path.join(repoRoot, 'app/[locale]/layout.tsx');
	for (const file of appFiles) {
		if (file === rootLayoutPath) continue;
		const content = await fs.readFile(file, 'utf8');
		assert.equal(
			/\bverification\s*:/.test(content),
			false,
			`${path.relative(repoRoot, file)} must not define verification key`,
		);
	}

	for (const piiFile of [
		'app/[locale]/(landing)/solutions/components/SolutionsLeadDialog.tsx',
		'app/[locale]/(landing)/showcase/components/ShowcaseLoginDialog.tsx',
		'app/[locale]/(landing)/showcase/[id]/components/ProjectVotePanel.tsx',
		'app/[locale]/(invite)/invite/[code]/sections/HeroSection.tsx',
		'app/[locale]/(landing)/blog/sections/HotAndSubscribeSection.tsx',
		'app/[locale]/(landing)/products/app-store/sections/RequestSection.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, piiFile), 'utf8');
		assert.ok(content.includes("data-clarity-mask='true'"), `${piiFile} missing data-clarity-mask='true'`);
	}
});
