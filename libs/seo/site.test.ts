import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { registerTsxTestHooks } from '../../scripts/register-tsx-hooks.ts';
import { createIndexNowResponse } from './indexnow.ts';
import { createGoneLegacyBlogResponse } from './legacy-blog-gone.ts';
import {
	buildLocaleExpandedRedirects,
	buildLocalePrefixedOnlyRedirects,
	CASE_SENSITIVE_CANONICAL_REDIRECTS,
	LEGACY_EXACT_REDIRECTS,
	resolveCaseSensitiveCanonicalRedirect,
} from './legacy-redirects.ts';
import {
	buildCanonicalUrl,
	DEFAULT_OG_IMAGE,
	DEFAULT_OG_IMAGE_PATH,
	DEFAULT_OG_IMAGE_URL,
	SITE_DOMAIN,
	SITE_NAME,
	SITE_URL,
	serializeJsonLd,
} from './site.ts';
import { buildSitemapEntries } from './sitemap.ts';
import { createSitemapProxyResponse } from './sitemap-proxy.ts';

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
		'libs/seo/static-sitemap-builder.ts',
		'libs/seo/sitemap-proxy.ts',
		'app/showcase/sitemap.xml/route.ts',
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
		'libs/seo/migrate-from-zeabur.ts',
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
	assert.ok(baiduScript.includes("const SITE_URL = 'https://sealos.cn';"));
	assert.ok(baiduScript.includes("const BAIDU_PUSH_SITE = 'sealos.cn';"));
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

test('proxy checks IndexNow and sitemap handlers before next-intl routing', async () => {
	const proxySource = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	const proxyBodyStart = proxySource.indexOf('export default async function proxy');
	assert.notEqual(proxyBodyStart, -1, 'proxy.ts must export default async function proxy');
	const proxyBody = proxySource.slice(proxyBodyStart);
	const indexNowCall = proxyBody.indexOf('createIndexNowResponse(');
	const sitemapCall = proxyBody.indexOf('createSitemapProxyResponse(');
	const intlCall = proxyBody.indexOf('handleI18nRouting(');
	assert.ok(indexNowCall !== -1, 'proxy() must call createIndexNowResponse(');
	assert.ok(sitemapCall !== -1, 'proxy() must call createSitemapProxyResponse(');
	assert.ok(intlCall !== -1, 'proxy() must delegate to handleI18nRouting(');
	assert.ok(
		indexNowCall < sitemapCall && sitemapCall < intlCall,
		'IndexNow and sitemap checks must run before handleI18nRouting',
	);

	const transpiled = ts.transpileModule(proxySource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
	}).outputText;
	const intlCalls: string[] = [];
	const makeRequest = (rawPath: string) => {
		const absoluteUrl = new URL(rawPath, 'https://sealos.cn');
		const makeNextUrl = (url: URL) => ({
			get pathname() {
				return url.pathname;
			},
			set pathname(value: string) {
				url.pathname = value;
			},
			get search() {
				return url.search;
			},
			clone: () => makeNextUrl(new URL(url.toString())),
			toString: () => url.toString(),
		});
		return {
			url: absoluteUrl.toString(),
			method: 'GET',
			headers: new Headers(),
			nextUrl: makeNextUrl(absoluteUrl),
		};
	};
	const exportsObj: { default?: (req: ReturnType<typeof makeRequest>) => Promise<Response> | Response } = {};
	const previousKey = process.env['INDEXNOW_KEY'];
	process.env['INDEXNOW_KEY'] = 'indexnowkey1234';
	try {
		vm.runInNewContext(transpiled, {
			exports: exportsObj,
			require: (name: string) => {
				if (name === 'next/server') {
					return {
						NextResponse: {
							next: () => new Response('next', { status: 200 }),
							redirect: (url: URL | { toString: () => string }, status = 307) => {
								const absolute = new URL(url.toString());
								return new Response(null, { status, headers: { location: absolute.toString() } });
							},
						},
					};
				}
				if (name === 'next-intl/middleware') {
					return () => (req: { nextUrl: { pathname: string } }) => {
						intlCalls.push(req.nextUrl.pathname);
						return new Response('intl-delegated', { status: 404 });
					};
				}
				if (name === '@/libs/i18n/routing') return { routing: { defaultLocale: 'zh', locales: ['zh'] } };
				if (name === '@/libs/seo/indexnow') return { createIndexNowResponse };
				if (name === '@/libs/seo/legacy-blog-gone') return { createGoneLegacyBlogResponse };
				if (name === '@/libs/seo/legacy-redirects') return { resolveCaseSensitiveCanonicalRedirect };
				if (name === '@/libs/seo/sitemap-proxy') return { createSitemapProxyResponse };
				if (name === '@/libs/vibegame/route-guard') return { createVibegameKillSwitchResponse: () => null };
				throw new Error(`Unexpected require: ${name}`);
			},
			process,
			Response,
			URL,
		});
		const matched = await exportsObj.default?.(makeRequest('/indexnowkey1234.txt'));
		assert.equal(matched?.status, 200);
		assert.equal(await matched?.text(), 'indexnowkey1234');
		assert.deepEqual(intlCalls, []);

		const sitemapIndex = await exportsObj.default?.(makeRequest('/sitemap.xml'));
		assert.equal(sitemapIndex?.status, 200);
		assert.equal(sitemapIndex?.headers.get('vary'), null);
		assert.ok((await sitemapIndex?.text())?.includes('<sitemapindex'));
		assert.deepEqual(intlCalls, []);

		const vibegameApi = await exportsObj.default?.(makeRequest('/api/vibegame/games'));
		assert.equal(vibegameApi?.status, 200);
		assert.equal(await vibegameApi?.text(), 'next');
		assert.deepEqual(intlCalls, []);

		for (const gonePath of [
			'/blog/mdx-components-test',
			'/zh/blog/mdx-components-test',
			'/blog/the-ultimate-guide-to-making-ai-games',
			'/blog/what-is-microvm',
		]) {
			const goneRes = await exportsObj.default?.(makeRequest(gonePath));
			assert.equal(goneRes?.status, 410, `${gonePath} must return 410 Gone`);
			assert.equal(goneRes?.headers.get('x-robots-tag'), 'noindex');
		}
		const goneHead = createGoneLegacyBlogResponse('/blog/what-is-microvm', 'HEAD');
		assert.equal(goneHead?.status, 410);
		assert.equal(await goneHead?.text(), '');
		assert.deepEqual(intlCalls, []);

		const zhRoot = await exportsObj.default?.(makeRequest('/zh'));
		assert.equal(zhRoot?.status, 301);
		assert.equal(zhRoot?.headers.get('location'), 'https://sealos.cn/');

		const zhTrailing = await exportsObj.default?.(makeRequest('/zh/?a=1'));
		assert.equal(zhTrailing?.status, 301);
		assert.equal(zhTrailing?.headers.get('location'), 'https://sealos.cn/?a=1');

		const zhSub = await exportsObj.default?.(makeRequest('/zh/docs?q=devbox'));
		assert.equal(zhSub?.status, 301);
		assert.equal(zhSub?.headers.get('location'), 'https://sealos.cn/docs?q=devbox');

		const zhDownloads = await exportsObj.default?.(makeRequest('/zh/downloads?from=/blog/what-is-sealos'));
		assert.equal(zhDownloads?.status, 301);
		assert.equal(zhDownloads?.headers.get('location'), 'https://sealos.cn/downloads?from=/blog/what-is-sealos');

		const zhOpenRedirect = await exportsObj.default?.(makeRequest('/zh//evil.com'));
		assert.equal(zhOpenRedirect?.status, 301);
		assert.equal(zhOpenRedirect?.headers.get('location'), 'https://sealos.cn/evil.com');

		const qaLower = await exportsObj.default?.(makeRequest('/docs/advanced/k8s/qa?utm_source=test'));
		assert.equal(qaLower?.status, 301);
		assert.equal(qaLower?.headers.get('location'), 'https://sealos.cn/docs/advanced/k8s/QA?utm_source=test');

		const installFailedLower = await exportsObj.default?.(
			makeRequest('/docs/private-cloud/operations/installation-failed'),
		);
		assert.equal(installFailedLower?.status, 301);
		assert.equal(
			installFailedLower?.headers.get('location'),
			'https://sealos.cn/docs/private-cloud/operations/Installation-failed',
		);

		const forgetPasswordLower = await exportsObj.default?.(
			makeRequest('/docs/private-cloud/operations/forget-password'),
		);
		assert.equal(forgetPasswordLower?.status, 301);
		assert.equal(
			forgetPasswordLower?.headers.get('location'),
			'https://sealos.cn/docs/private-cloud/operations/Forget-password',
		);
		assert.deepEqual(intlCalls, []);

		const qaCanonical = await exportsObj.default?.(makeRequest('/docs/advanced/k8s/QA'));
		assert.equal(qaCanonical?.status, 404);
		assert.deepEqual(intlCalls, ['/docs/advanced/k8s/QA']);

		const unmatched = await exportsObj.default?.(makeRequest('/docs'));
		assert.equal(unmatched?.status, 404);
		assert.deepEqual(intlCalls, ['/docs/advanced/k8s/QA', '/docs']);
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
		'app/[locale]/(landing)/products/app-store/sections/RequestSection.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, piiFile), 'utf8');
		assert.ok(content.includes("data-clarity-mask='true'"), `${piiFile} missing data-clarity-mask='true'`);
	}
});

test('default OG image asset exists as 1200x630 PNG and is bypassed by proxy.ts', async () => {
	assert.equal(DEFAULT_OG_IMAGE_PATH, '/images/og-default.png');
	assert.equal(DEFAULT_OG_IMAGE_URL, 'https://sealos.cn/images/og-default.png');
	assert.equal(DEFAULT_OG_IMAGE.url, DEFAULT_OG_IMAGE_URL);
	assert.equal(DEFAULT_OG_IMAGE.width, 1200);
	assert.equal(DEFAULT_OG_IMAGE.height, 630);

	const png = await fs.readFile(path.join(repoRoot, 'public', DEFAULT_OG_IMAGE_PATH));
	assert.deepEqual(Array.from(png.subarray(0, 8)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	assert.equal(png.readUInt32BE(16), 1200);
	assert.equal(png.readUInt32BE(20), 630);

	const proxySource = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	assert.ok(proxySource.includes('images/'), 'proxy.ts matcher must bypass public/images/');
});

test('Baidu and Shenma site verification files bypass i18n routing', async () => {
	const verificationFile = await fs.readFile(
		path.join(repoRoot, 'public', 'baidu_verify_codeva-VhjEqATFCt.html'),
		'utf8',
	);
	assert.equal(verificationFile, 'b412aad005bba486788e75ebdf799e50');

	const proxySource = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	assert.ok(
		proxySource.includes('baidu_verify_codeva-VhjEqATFCt[.]html'),
		'proxy.ts matcher must bypass /baidu_verify_codeva-VhjEqATFCt.html so next-intl does not rewrite it to 404',
	);

	const matcherBlock = proxySource.match(/matcher:\s*\[([\s\S]*?)\n\s*\],/u)?.[1] ?? '';
	const matchers = [...matcherBlock.matchAll(/'([^']+)'/gu)].map((match) => match[1] ?? '').filter(Boolean);
	assert.ok(matchers.includes('/api/vibegame/:path*'), 'proxy.ts must match Vibegame API routes');
	const matcherRegexes = matchers.map((matcher) => new RegExp(`^${matcher}$`, 'u'));
	assert.equal(
		matcherRegexes.some((matcher) => matcher.test('/baidu_verify_codeva-VhjEqATFCt.html')),
		false,
	);
	assert.equal(
		matcherRegexes.some((matcher) => matcher.test('/shenma-site-verification.txt')),
		false,
		'Shenma verification must bypass i18n routing',
	);
	assert.equal(
		matcherRegexes.some((matcher) => matcher.test('/shenma-site-verification.txt-extra')),
		true,
		'Only the verification file itself should bypass i18n routing',
	);
	const shenmaVerification = await fs.readFile(path.join(repoRoot, 'public', 'shenma-site-verification.txt'), 'utf8');
	assert.match(shenmaVerification, /^shenma-site-verification:[^\s]+\s*$/u);
	assert.equal(
		matcherRegexes.some((matcher) => matcher.test('/blog/what-is-sealos')),
		true,
	);
});

test('Deploy on Sealos SVG bypasses i18n routing', async () => {
	const svg = await fs.readFile(path.join(repoRoot, 'public', 'Deploy-on-Sealos.svg'), 'utf8');
	assert.match(svg, /^<svg\b/u);

	const proxySource = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	const matcherBlock = proxySource.match(/matcher:\s*\[([\s\S]*?)\n\s*\],/u)?.[1] ?? '';
	const matchers = [...matcherBlock.matchAll(/'([^']+)'/gu)].map((match) => match[1] ?? '').filter(Boolean);
	const matcherRegexes = matchers.map((matcher) => new RegExp(`^${matcher}$`, 'u'));
	assert.equal(
		matcherRegexes.some((matcher) => matcher.test('/Deploy-on-Sealos.svg')),
		false,
		'Deploy on Sealos SVG must bypass i18n routing',
	);
	assert.equal(
		matcherRegexes.some((matcher) => matcher.test('/Deploy-on-Sealos.svg-extra')),
		true,
		'Only the SVG asset itself should bypass i18n routing',
	);
});

test('layout, landing, blog, and showcase metadata declare openGraph images and showcase detail emits JSON-LD', async () => {
	const metadataFiles = [
		'app/[locale]/layout.tsx',
		'app/[locale]/(landing)/(home)/page.tsx',
		'app/[locale]/(landing)/about-us/page.tsx',
		'app/[locale]/(landing)/blog/page.tsx',
		'app/[locale]/(landing)/blog/[slug]/page.tsx',
		'app/[locale]/(landing)/legal/cookie-policy/page.tsx',
		'app/[locale]/(landing)/legal/privacy-policy/page.tsx',
		'app/[locale]/(landing)/legal/terms-of-service/page.tsx',
		'app/[locale]/(landing)/pricing/payg/page.tsx',
		'app/[locale]/(landing)/private-cloud/page.tsx',
		'app/[locale]/(landing)/products/page.tsx',
		'app/[locale]/(landing)/products/aiproxy/page.tsx',
		'app/[locale]/(landing)/products/app-store/page.tsx',
		'app/[locale]/(landing)/products/database/page.tsx',
		'app/[locale]/(landing)/products/devbox/page.tsx',
		'app/[locale]/(landing)/products/launchpad/page.tsx',
		'app/[locale]/(landing)/products/oss/page.tsx',
		'app/[locale]/(landing)/showcase/page.tsx',
		'app/[locale]/(landing)/showcase/[id]/page.tsx',
		'app/[locale]/(landing)/solutions/page.tsx',
		'app/[locale]/(landing)/use-cases/page.tsx',
		'app/[locale]/(landing)/use-cases/deepseek-harness/page.tsx',
		'app/[locale]/(landing)/use-cases/migrate-from-zeabur/page.tsx',
	];

	const findObjectProp = (source: ts.SourceFile, propName: string): ts.ObjectLiteralExpression | undefined => {
		let found: ts.ObjectLiteralExpression | undefined;
		const visit = (node: ts.Node) => {
			if (found) return;
			if (
				ts.isPropertyAssignment(node) &&
				ts.isIdentifier(node.name) &&
				node.name.text === propName &&
				ts.isObjectLiteralExpression(node.initializer)
			) {
				found = node.initializer;
				return;
			}
			ts.forEachChild(node, visit);
		};
		visit(source);
		return found;
	};
	const getNonEmptyImagesProp = (obj: ts.ObjectLiteralExpression) => {
		const prop = obj.properties.find(
			(p): p is ts.PropertyAssignment =>
				ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === 'images',
		);
		if (!prop) return false;
		if (ts.isArrayLiteralExpression(prop.initializer)) {
			return prop.initializer.elements.length > 0;
		}
		return ts.isIdentifier(prop.initializer);
	};

	for (const rel of metadataFiles) {
		const content = await fs.readFile(path.join(repoRoot, rel), 'utf8');
		assert.ok(content.includes('DEFAULT_OG_IMAGE'), `${rel} should reference DEFAULT_OG_IMAGE`);
		const sf = ts.createSourceFile(rel, content, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
		const ogObj = findObjectProp(sf, 'openGraph');
		assert.ok(ogObj && getNonEmptyImagesProp(ogObj), `${rel} openGraph must declare non-empty images`);
		const twitterObj = findObjectProp(sf, 'twitter');
		if (twitterObj) {
			assert.ok(getNonEmptyImagesProp(twitterObj), `${rel} twitter must declare non-empty images`);
		}
	}

	const showcaseDetail = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/showcase/[id]/page.tsx'),
		'utf8',
	);
	assert.ok(showcaseDetail.includes("'@type': 'CreativeWork'"));
	assert.ok(showcaseDetail.includes("'@type': 'BreadcrumbList'"));
	assert.ok(showcaseDetail.includes("type='application/ld+json'"));
	assert.ok(showcaseDetail.includes('dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}'));

	const blogDetail = await fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8');
	assert.ok(blogDetail.includes("type='application/ld+json'"));
	assert.ok(
		blogDetail.includes('dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}'),
		'blog detail JSON-LD must use serializeJsonLd(jsonLd) to prevent </script> breakout XSS',
	);
});

test('blog MDX files contain no duplicate top-level H1 outside fenced code blocks and no mdx-components-test fixture', async () => {
	const blogDir = path.join(repoRoot, 'content/blog');
	const files = (await fs.readdir(blogDir)).filter((name) => name.endsWith('.mdx') || name.endsWith('.md'));
	assert.equal(files.includes('mdx-components-test.mdx'), false, 'test blog fixture must not ship in content/blog');

	for (const file of files) {
		const raw = await fs.readFile(path.join(blogDir, file), 'utf8');
		const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
		let inFence = false;
		for (const [index, line] of body.split(/\r?\n/).entries()) {
			if (/^\s*(?:```|~~~)/.test(line)) {
				inFence = !inFence;
				continue;
			}
			if (!inFence && /^#\s+\S/.test(line)) {
				assert.fail(`content/blog/${file} has duplicate H1 on body line ${index + 1}: ${line}`);
			}
		}
	}
});

test('Icon defaults alt to empty string and aria-hidden to true for decorative icons while preserving explicit alt', async () => {
	const iconSource = await fs.readFile(path.join(repoRoot, 'libs/components/ui/icon.tsx'), 'utf8');
	const transpiled = ts.transpileModule(iconSource, {
		compilerOptions: {
			module: ts.ModuleKind.CommonJS,
			target: ts.ScriptTarget.ES2022,
			jsx: ts.JsxEmit.ReactJSX,
			esModuleInterop: true,
		},
	}).outputText;

	const exportsObj: {
		Icon?: (props: Record<string, unknown>) => { type: string; props: Record<string, unknown> };
	} = {};
	vm.runInNewContext(transpiled, {
		exports: exportsObj,
		require: (name: string) => {
			if (name === 'react/jsx-runtime') {
				return {
					jsx: (type: string, props: Record<string, unknown>) => ({ type, props }),
					jsxs: (type: string, props: Record<string, unknown>) => ({ type, props }),
				};
			}
			throw new Error(`Unexpected require: ${name}`);
		},
		process,
	});

	assert.ok(exportsObj.Icon, 'Icon component should be exported');
	const monoSrc = { src: 'data:image/svg+xml,mono', width: 16, height: 16, flags: { colorful: false } };
	const colorfulSrc = { src: 'data:image/svg+xml,color', width: 24, height: 24, flags: { colorful: true } };

	const decorativeMono = exportsObj.Icon({ src: monoSrc });
	assert.equal(decorativeMono.type, 'img');
	assert.equal(decorativeMono.props['alt'], '');
	assert.equal(decorativeMono.props['aria-hidden'], true);

	const decorativeColorful = exportsObj.Icon({ src: colorfulSrc });
	assert.equal(decorativeColorful.type, 'img');
	assert.equal(decorativeColorful.props['alt'], '');
	assert.equal(decorativeColorful.props['aria-hidden'], true);

	const semanticMono = exportsObj.Icon({ src: monoSrc, alt: 'Sealos' });
	assert.equal(semanticMono.props['alt'], 'Sealos');
	assert.equal(semanticMono.props['aria-hidden'], undefined);

	const explicitAriaFalse = exportsObj.Icon({ src: colorfulSrc, 'aria-hidden': false });
	assert.equal(explicitAriaFalse.props['alt'], '');
	assert.equal(explicitAriaFalse.props['aria-hidden'], false);
});

test('full-site ISR, 301 redirects, fail-closed RSS & dynamic llms.txt, and blog publish push contracts', async () => {
	const rootLayout = await fs.readFile(path.join(repoRoot, 'app/[locale]/layout.tsx'), 'utf8');
	assert.equal(rootLayout.includes("dynamic = 'force-dynamic'"), false, 'root layout must not force-dynamic');
	assert.equal(rootLayout.includes('connection()'), false, 'root layout must not call connection()');
	assert.ok(rootLayout.includes('export const revalidate ='), 'root layout must configure ISR revalidate');
	assert.ok(
		rootLayout.includes('generateStaticParams()'),
		'root layout must export empty generateStaticParams for on-demand ISR',
	);
	assert.ok(rootLayout.includes('setRequestLocale('), 'root layout must call setRequestLocale for ISR');
	assert.ok(rootLayout.includes('/blog/rss.xml'), 'root layout head should advertise /blog/rss.xml');

	const routingSource = await fs.readFile(path.join(repoRoot, 'libs/i18n/routing.ts'), 'utf8');
	assert.ok(
		routingSource.includes('localeCookie: false'),
		'routing must disable Set-Cookie so CDN can cache ISR pages',
	);

	const footer = await fs.readFile(path.join(repoRoot, 'libs/components/Footer.tsx'), 'utf8');
	assert.equal(footer.includes("from 'next/headers'"), false, 'Footer must not read request headers()');
	assert.ok(footer.includes('粤ICP备2023048773号'), 'Footer must render ICP filing statically');

	for (const rel of [
		'app/[locale]/docs/[[...slug]]/page.tsx',
		'app/[locale]/(landing)/products/app-store/[slug]/page.tsx',
		'app/[locale]/(landing)/blog/page.tsx',
		'app/[locale]/(landing)/blog/[slug]/page.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, rel), 'utf8');
		assert.equal(content.includes("dynamic = 'force-dynamic'"), false, `${rel} must not force-dynamic`);
		assert.ok(content.includes('export const revalidate ='), `${rel} must configure ISR revalidate`);
	}

	for (const rel of [
		'app/[locale]/docs/[[...slug]]/page.tsx',
		'app/[locale]/(landing)/products/app-store/[slug]/page.tsx',
		'app/[locale]/(landing)/blog/[slug]/page.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, rel), 'utf8');
		assert.ok(
			content.includes('export function generateStaticParams() {\n\treturn [];\n}'),
			`${rel} must export empty generateStaticParams for runtime on-demand ISR without build-time prerender`,
		);
		assert.equal(
			content.includes('generateParams('),
			false,
			`${rel} must not enumerate static params at build time`,
		);
	}

	const appStorePage = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/page.tsx'),
		'utf8',
	);
	assert.equal(appStorePage.includes('searchParams'), false, 'app-store page must not await searchParams on server');
	assert.ok(appStorePage.includes('export const revalidate ='), 'app-store page must configure ISR revalidate');

	for (const dynamicRel of [
		'app/[locale]/(landing)/showcase/page.tsx',
		'app/[locale]/(landing)/showcase/[id]/page.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, dynamicRel), 'utf8');
		assert.ok(
			content.includes("export const dynamic = 'force-dynamic';"),
			`${dynamicRel} reads cookies and must opt into force-dynamic under [locale] ISR layout`,
		);
	}

	for (const useCaseIsrRel of [
		'app/[locale]/(landing)/use-cases/deepseek-harness/page.tsx',
		'app/[locale]/(landing)/use-cases/migrate-from-zeabur/page.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, useCaseIsrRel), 'utf8');
		assert.equal(
			content.includes("dynamic = 'force-dynamic'"),
			false,
			`${useCaseIsrRel} must stay ISR-cacheable (handle ?invite= in client island)`,
		);
		assert.equal(content.includes('searchParams'), false, `${useCaseIsrRel} must not await searchParams on server`);
	}

	const blogCatalog = await fs.readFile(path.join(repoRoot, 'libs/blog/catalog.ts'), 'utf8');
	assert.equal(
		blogCatalog.includes("cache: 'no-store'"),
		false,
		'libs/blog/catalog.ts must not pass cache: no-store (breaks ISR blog routes)',
	);

	const proxySource = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	assert.ok(proxySource.includes('blog/rss[.]xml'), 'proxy.ts must exclude /blog/rss.xml from i18n routing');

	const nextConfig = await fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8');
	assert.equal(
		nextConfig.includes("source: '/downloads'"),
		false,
		'next.config.ts must not redirect bare /downloads now that standalone /downloads page is live',
	);
	assert.equal(
		nextConfig.includes("source: '/zh/downloads'"),
		false,
		'next.config.ts must not redirect /zh/downloads because next-intl rewrites /downloads to /zh/downloads internally (proxy.ts handles /zh/downloads -> /downloads)',
	);
	for (const expectedRedirect of [
		"source: '/en/downloads'",
		"source: '/download'",
		"source: '/zh/download'",
		"source: '/en/download'",
		"source: '/desktop'",
		"source: '/zh/desktop'",
		"source: '/en/desktop'",
		"source: '/rss.xml'",
		"destination: '/blog/rss.xml'",
		"source: '/pricing'",
		"destination: '/pricing/payg'",
		"source: '/templates'",
		"source: '/app-store'",
		"source: '/aiproxy'",
		"source: '/devbox'",
		"source: '/database'",
		"source: '/oss'",
		"source: '/launchpad'",
		"source: '/docs/Intro'",
		"source: '/en/:path*'",
	]) {
		assert.ok(nextConfig.includes(expectedRedirect), `next.config.ts missing redirect rule ${expectedRedirect}`);
	}
	assert.ok(
		nextConfig.indexOf("source: '/en/downloads'") < nextConfig.indexOf("source: '/en/:path*'") &&
			nextConfig.indexOf("source: '/en/download'") < nextConfig.indexOf("source: '/en/:path*'") &&
			nextConfig.indexOf("source: '/en/desktop'") < nextConfig.indexOf("source: '/en/:path*'"),
		'/en/downloads, /en/download, and /en/desktop must precede /en/:path* to avoid 2-hop redirect chains',
	);

	const rssRoute = await fs.readFile(path.join(repoRoot, 'app/blog/rss.xml/route.ts'), 'utf8');
	assert.ok(rssRoute.includes('buildBlogRssXml'));
	assert.ok(rssRoute.includes('getAllPosts'));
	assert.ok(rssRoute.includes('application/rss+xml'));
	assert.ok(rssRoute.includes('status: 503'));
	assert.ok(rssRoute.includes('no-store'));

	const llmsRoute = await fs.readFile(path.join(repoRoot, 'app/llms.txt/route.ts'), 'utf8');
	assert.ok(llmsRoute.includes("export const dynamic = 'force-dynamic'"));
	assert.ok(llmsRoute.includes('getAllPosts'));
	assert.ok(llmsRoute.includes('getAppStoreTemplates'));
	assert.ok(llmsRoute.includes('status: 503'));
	assert.ok(llmsRoute.includes('no-store'));

	const blogSync = await fs.readFile(path.join(repoRoot, 'libs/blog/sync.ts'), 'utf8');
	assert.ok(blogSync.includes('revalidatePath'));
	assert.ok(
		blogSync.includes('await notifySearchEnginesOnBlogPublish('),
		'libs/blog/sync.ts must await notifySearchEnginesOnBlogPublish so after() tracks completion',
	);
	assert.equal(
		blogSync.includes('void notifySearchEnginesOnBlogPublish('),
		false,
		'libs/blog/sync.ts must not detach notifySearchEnginesOnBlogPublish with void',
	);
	assert.ok(
		blogSync.indexOf('db?.release(destroy)') < blogSync.indexOf('await notifySearchEnginesOnBlogPublish('),
		'libs/blog/sync.ts should release the PG connection before awaiting outbound search-engine pushes',
	);
});

test('IA blog navigation, zero sealos.io reverse leaks, conversion CTAs, pricing ¥10 unification, and dead subscribe removal', async () => {
	const configSource = await fs.readFile(path.join(repoRoot, 'libs/config.tsx'), 'utf8');
	assert.equal(configSource.includes("href: '/blog'"), false, 'Navbar must not link to /blog');
	assert.ok(configSource.includes("url: '/blog'"), 'Footer must link to /blog');
	assert.ok(configSource.includes("url: '/blog/rss.xml'"), 'Footer RSS must link to /blog/rss.xml');
	assert.equal(configSource.includes('sealos.io'), false, 'libs/config.tsx must not leak to sealos.io');

	const zhMessages = JSON.parse(await fs.readFile(path.join(repoRoot, 'libs/i18n/messages/zh.json'), 'utf8')) as {
		components: { navbar: { links: Record<string, string> } };
	};
	const enMessages = JSON.parse(await fs.readFile(path.join(repoRoot, 'libs/i18n/messages/en.json'), 'utf8')) as {
		components: { navbar: { links: Record<string, string> } };
	};
	assert.equal(zhMessages.components.navbar.links['blog'], '博客', 'zh.json must define navbar blog label');
	for (const key of Object.keys(zhMessages.components.navbar.links)) {
		assert.ok(
			typeof enMessages.components.navbar.links[key] === 'string' &&
				enMessages.components.navbar.links[key].length > 0,
			`en.json missing components.navbar.links.${key}`,
		);
	}

	const blogSidebar = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/BlogSidebar.tsx'),
		'utf8',
	);
	assert.equal(blogSidebar.includes('sealos.io'), false, 'BlogSidebar must not link to sealos.io');
	assert.ok(blogSidebar.includes('/docs/guides/'), 'BlogSidebar must link to internal sealos.cn docs');

	const aiproxyFaq = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/sections/FAQSection.tsx'),
		'utf8',
	);
	assert.ok(aiproxyFaq.includes('nofollow'), 'AIProxy overseas sealos.io note must include nofollow');

	const homePage = await fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/page.tsx'), 'utf8');
	assert.equal(
		homePage.includes('云操作系统'),
		false,
		'Homepage title/metadata must not use outdated 云操作系统 wording',
	);
	assert.equal(
		homePage.includes('alternates:'),
		false,
		'Homepage must hoist root canonical/hreflang links directly so Next.js does not strip trailing /',
	);
	assert.ok(homePage.includes('const HOME_CANONICAL_URL = `${SITE_URL}/`;'));
	assert.ok(homePage.includes('const GLOBAL_HOME_URL = `${SEALOS_GLOBAL_URL}/`;'));
	assert.ok(homePage.includes("rel='canonical'") && homePage.includes('href={HOME_CANONICAL_URL}'));
	assert.ok(homePage.includes("hrefLang='zh-CN'") && homePage.includes("hrefLang='zh'"));
	assert.ok(
		homePage.includes("hrefLang='en'") &&
			homePage.includes("hrefLang='x-default'") &&
			homePage.includes('href={GLOBAL_HOME_URL}'),
		'Homepage must declare bidirectional en and x-default hreflang pointing to https://sealos.io/',
	);

	// All indexable routes that declare alternates must emit zh-CN hreflang (#96)
	for (const rel of [
		'app/[locale]/(landing)/products/page.tsx',
		'app/[locale]/(landing)/products/database/page.tsx',
		'app/[locale]/(landing)/products/launchpad/page.tsx',
		'app/[locale]/(landing)/products/oss/page.tsx',
		'app/[locale]/(landing)/about-us/page.tsx',
		'app/[locale]/(landing)/solutions/page.tsx',
		'app/[locale]/(landing)/use-cases/page.tsx',
		'app/[locale]/(landing)/use-cases/zeabur-alternative/utils/config.ts',
		'app/[locale]/(landing)/use-cases/uu-remote-alternative/utils/config.ts',
		'app/[locale]/(landing)/use-cases/remote-self-hosted/utils/config.ts',
		'app/[locale]/(landing)/legal/cookie-policy/page.tsx',
		'app/[locale]/(landing)/legal/privacy-policy/page.tsx',
		'app/[locale]/(landing)/legal/terms-of-service/page.tsx',
	]) {
		const routeSource = await fs.readFile(path.join(repoRoot, rel), 'utf8');
		assert.ok(routeSource.includes("'zh-CN'"), `${rel} must declare zh-CN hreflang`);
	}

	// All confirmed legacy blog 301 redirects (#94) must appear before /en/:path* catch-all
	const nextConfig = await fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8');
	const enCatchAllIdx = nextConfig.indexOf("source: '/en/:path*'");
	assert.ok(enCatchAllIdx > 0);
	for (const legacyPath of [
		'/blog/how-to-deploy-and-configure-meilisearch-using-docker',
		'/blog/how-to-set-up-affine',
		'/blog/how-to-deploy-affine-open-source-notion-alternative',
		'/blog/how-to-deploy-your-own-mcp-server',
		'/blog/kubernetes-vs-docker',
		'/blog/what-is-kubernetes',
		'/blog/what-is-rustfs',
		'/blog/kubernetes%20with%20sealos',
		'/blog/using%20sh%20quick%20build%20a%20k8s%20cluster',
		'/blog/atom.xml',
		'/blog/what-is-vibe-coding',
	]) {
		const idx = nextConfig.indexOf(`source: '${legacyPath}'`);
		assert.ok(idx > 0 && idx < enCatchAllIdx, `next.config.ts must redirect ${legacyPath} before /en/:path*`);
	}

	const downloadButtons = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadButtons.tsx'),
		'utf8',
	);
	assert.equal(
		downloadButtons.includes('https://cloud.sealos.run/'),
		false,
		'DownloadButtons must not render the Web Console link',
	);
	assert.equal(
		downloadButtons.includes('无需安装客户端？直接进入网页端控制台'),
		false,
		'DownloadButtons must not render the Web Console prompt copy',
	);

	const downloadContent = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'),
		'utf8',
	);
	assert.ok(
		downloadContent.includes("href='/blog'") || downloadContent.includes('href="/blog"'),
		'Homepage must link to /blog',
	);
	assert.equal(
		downloadContent.includes("href: '/blog/"),
		false,
		'Homepage cards must not hardcode dynamic Feishu-CMS /blog/<slug> paths that can 404 when taken offline',
	);
	assert.ok(
		downloadContent.includes("href: '/use-cases/deepseek-harness'") &&
			downloadContent.includes("href: '/pricing/payg'"),
		'Homepage guide cards should link to permanent landing routes',
	);
	assert.equal(
		downloadContent.includes("src={asset(item.image)}\n\t\t\t\t\t\t\t\talt=''"),
		false,
		'desktopBenefits images must have descriptive alt text',
	);

	const paygPage = await fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/pricing/payg/page.tsx'), 'utf8');
	assert.equal(paygPage.includes('¥100'), false, 'pricing/payg metadata must not claim stale ¥100 credit');
	assert.ok(
		paygPage.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'pricing/payg metadata must use the exact reward copy',
	);
	assert.equal(
		paygPage.includes('getDesktopDownloads'),
		false,
		'pricing/payg page must not resolve desktop installer downloads',
	);
	assert.ok(paygPage.includes('export const revalidate = 300;'), 'pricing/payg page must declare ISR revalidation');

	const paygConfig = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/pricing/payg/utils/payg.config.ts'),
		'utf8',
	);
	assert.equal(paygConfig.includes('creditCny: 100'), false, 'payg.config.ts must not hardcode creditCny: 100');
	assert.ok(paygConfig.includes('creditCny: 10'), 'payg.config.ts must set creditCny: 10');

	for (const paygSection of [
		'app/[locale]/(landing)/pricing/payg/sections/HeroSection.tsx',
		'app/[locale]/(landing)/pricing/payg/sections/CalculatorSection.tsx',
		'app/[locale]/(landing)/pricing/payg/sections/CTASection.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, paygSection), 'utf8');
		assert.ok(
			content.includes("href='/downloads?from=/pricing/payg'") &&
				content.includes('首次下载登录并完成实名，赠 ¥10 余额'),
			`${paygSection} must route the primary CTA to /downloads?from=/pricing/payg with unified reward copy`,
		);
		assert.ok(content.includes('/products/app-store'), `${paygSection} must keep an app-store secondary CTA`);
		assert.equal(content.includes('<DownloadButtons'), false, `${paygSection} must not inline DownloadButtons`);
		assert.equal(
			content.includes('https://cloud.sealos.run/'),
			false,
			`${paygSection} must not render a competing console CTA`,
		);
		assert.equal(content.includes('openapp='), false, `${paygSection} must not render console deeplinks`);
	}

	for (const aiproxySection of [
		'app/[locale]/(landing)/products/aiproxy/sections/HeroSection.tsx',
		'app/[locale]/(landing)/products/aiproxy/sections/CTASection.tsx',
	]) {
		const content = await fs.readFile(path.join(repoRoot, aiproxySection), 'utf8');
		assert.ok(
			content.includes('/downloads?from=/products/aiproxy') &&
				content.includes('首次下载登录并完成实名，赠 ¥10 余额'),
			`${aiproxySection} must route primary CTA to /downloads?from=/products/aiproxy with unified ¥10 reward copy`,
		);
		assert.equal(
			content.includes('https://cloud.sealos.run/?openapp=system-aiproxy'),
			false,
			`${aiproxySection} must not render competing console CTA alongside download-first flow`,
		);
	}

	const hotSection = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/blog/sections/HotAndSubscribeSection.tsx'),
		'utf8',
	);
	assert.equal(hotSection.includes("type='email'"), false, 'Dead newsletter email input must be removed');
	assert.equal(hotSection.includes('subscribeButtonText'), false, 'Dead newsletter subscribe button must be removed');
});

test('HTML weight compression contracts on /products/aiproxy and /products/app-store', async () => {
	const aiproxyPage = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/page.tsx'),
		'utf8',
	);
	assert.ok(aiproxyPage.includes('packAiproxyModels'), 'aiproxy page must pack models as compact tuples');
	assert.ok(aiproxyPage.includes("'zh-CN'"), 'aiproxy page must declare zh-CN hreflang');

	const modelsSection = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/sections/ModelsSection.tsx'),
		'utf8',
	);
	assert.ok(
		modelsSection.includes('AIPROXY_INITIAL_VISIBLE_ROWS') &&
			modelsSection.includes('sliceVisibleModels') &&
			modelsSection.includes('unpackAiproxyModels'),
		'ModelsSection must unpack compact tuples and paginate initial SSR rows while keeping full client filtering',
	);

	const appStorePage = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/page.tsx'),
		'utf8',
	);
	assert.ok(appStorePage.includes('packAppStoreTemplates'), 'app-store page must pack templates as compact tuples');
	assert.ok(
		appStorePage.includes('packAppStoreDirectory') && appStorePage.includes('APPSTORE_PAGE_SIZE'),
		'app-store page must limit initial SSR payload to first page + compact directory entries',
	);
	assert.ok(appStorePage.includes('buildAppStoreItemListJsonLd'), 'app-store page must cap JSON-LD ItemList');
	assert.ok(
		appStorePage.includes("'zh-CN'") && appStorePage.includes("'x-default'"),
		'app-store page must declare bidirectional zh-CN/en/x-default hreflang',
	);
	assert.equal(appStorePage.includes('1000+'), false, 'app-store page must not hardcode unverified 1000+');
	assert.equal(
		appStorePage.includes("from '@/libs/i18n/navigation'"),
		false,
		'app-store page must not import client Link for directory links',
	);

	const appStoreSearch = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/AppStoreSearchExperience.tsx'),
		'utf8',
	);
	assert.ok(
		appStoreSearch.includes('unpackAppStoreTemplates'),
		'AppStoreSearchExperience must unpack compact template tuples',
	);
	assert.ok(
		appStoreSearch.includes("{ name: 'originalTitle'"),
		'AppStoreSearchExperience must keep English titles searchable after localization',
	);
	assert.ok(
		appStoreSearch.includes('/api/appstore/templates'),
		'AppStoreSearchExperience must hydrate full catalog on demand from /api/appstore/templates',
	);
	assert.ok(
		appStoreSearch.includes('全部应用目录'),
		'AppStoreSearchExperience must render the SSR crawlable <details> directory from directoryEntries without duplicating full template payloads',
	);
	assert.equal(
		appStoreSearch.includes('1000+'),
		false,
		'AppStoreSearchExperience must not hardcode unverified 1000+',
	);
});

test('100x multi-engine SEO P0 upgrades and code review fixes', async () => {
	const layout = await fs.readFile(path.join(repoRoot, 'app/[locale]/layout.tsx'), 'utf8');
	assert.ok(
		layout.includes("name='applicable-device'") && layout.includes("content='pc,mobile'"),
		'root layout must declare applicable-device=pc,mobile for Baidu mobile adaptation',
	);

	const nextConfig = await fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8');
	for (const legacySource of [
		"source: '/zh/docs/Intro'",
		"source: '/en/docs/Intro'",
		"source: '/docs/quick-start'",
		"source: '/en/docs/quick-start'",
		"source: '/zh/docs/quick-start'",
	]) {
		assert.ok(nextConfig.includes(legacySource), `next.config.ts missing 1-hop redirect ${legacySource}`);
	}

	const appDetailHero = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailHero.tsx'),
		'utf8',
	);
	assert.ok(appDetailHero.includes('一键云端部署'), 'App Store detail H1 must include 一键云端部署');

	const downloadContent = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'),
		'utf8',
	);
	assert.ok(downloadContent.includes('Sealos 智能云平台'), 'Homepage H1 must reflect Sealos 智能云平台');
	assert.equal(
		downloadContent.includes('云操作系统'),
		false,
		'Homepage H1/subtitle must not use outdated 云操作系统 wording',
	);
	assert.equal(
		downloadContent.includes('src={valueBadge}'),
		false,
		'DownloadContent should render CSS hex dots instead of repeating 22 valueBadge SVG data URIs',
	);
	assert.equal(
		downloadContent.includes('src={card.image}'),
		false,
		'DownloadContent ctaRows should use plain <img> to keep homepage HTML under Baidu 256KB limit',
	);

	const marketplaceShowcase = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/MarketplaceShowcase.tsx'),
		'utf8',
	);
	assert.equal(
		marketplaceShowcase.includes("from 'next/image'"),
		false,
		'MarketplaceShowcase should use plain <img> instead of 45 Next <Image> srcSets',
	);

	const blogListPage = await fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/page.tsx'), 'utf8');
	const blogPostPage = await fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8');
	assert.ok(blogListPage.includes('export const revalidate = 30;'), 'blog list revalidate should be 30s');
	assert.ok(blogPostPage.includes('export const revalidate = 30;'), 'blog post revalidate should be 30s');
	assert.ok(blogListPage.includes("'zh-CN'"), 'blog list should declare zh-CN hreflang');
	assert.ok(blogPostPage.includes("'zh-CN'"), 'blog post should declare zh-CN hreflang');

	const blogSync = await fs.readFile(path.join(repoRoot, 'libs/blog/sync.ts'), 'utf8');
	assert.ok(
		blogSync.includes('revalidate?: boolean'),
		'drainBlogSync must take explicit opt-in revalidate flag so background timers never call revalidatePath',
	);
	assert.ok(
		blogSync.includes('if (opts.revalidate)'),
		'libs/blog/sync.ts must gate revalidateBlogPaths behind explicit opts.revalidate',
	);
	assert.equal(
		blogSync.includes('revalidatePath skipped outside request context'),
		false,
		'libs/blog/sync.ts must not rely on try/catch fallback around revalidatePath',
	);
	assert.ok(
		blogSync.indexOf('db?.release(destroy)') < blogSync.lastIndexOf('revalidateBlogPaths('),
		'libs/blog/sync.ts should run revalidateBlogPaths after releasing the PG connection',
	);
	assert.ok(
		blogSync.includes("'publishedSlugs' in outcome"),
		'libs/blog/sync.ts must still invalidate/push slugs published in earlier passes even if a later pass fails',
	);

	const publishHookRoute = await fs.readFile(path.join(repoRoot, 'app/api/blog/publish-hook/route.ts'), 'utf8');
	const syncRoute = await fs.readFile(path.join(repoRoot, 'app/api/blog/sync/route.ts'), 'utf8');
	assert.ok(publishHookRoute.includes('revalidate: true'), 'publish-hook route must opt into revalidate: true');
	assert.ok(syncRoute.includes('revalidate: true'), 'sync route must opt into revalidate: true');

	const envExample = await fs.readFile(path.join(repoRoot, '.env.example'), 'utf8');
	assert.ok(envExample.includes('BAIDU_VERIFICATION='), '.env.example must document BAIDU_VERIFICATION');
	assert.ok(envExample.includes('BAIDU_PUSH_TOKEN='), '.env.example must document BAIDU_PUSH_TOKEN');
	assert.ok(envExample.includes('BING_WEBMASTER_API_KEY='), '.env.example must document BING_WEBMASTER_API_KEY');

	const pkgJson = await fs.readFile(path.join(repoRoot, 'package.json'), 'utf8');
	assert.ok(pkgJson.includes('"indexnow:submit"'), 'package.json must declare indexnow:submit script');
});

test('Clarity 5-page dead-click and quick-back fixes', async () => {
	const paygCalculator = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/pricing/payg/sections/CalculatorSection.tsx'),
		'utf8',
	);
	assert.equal(
		paygCalculator.includes('labels.map((n) => (\n\t\t\t\t\t\t<span key={n}>{n}</span>'),
		false,
		'PAYG SliderWithLabels ticks must be clickable buttons instead of inert spans',
	);
	assert.ok(
		paygCalculator.includes('onClick={() => onChange('),
		'PAYG SliderWithLabels ticks must call onChange on click',
	);
	assert.equal(
		paygCalculator.includes('Math.max(1, Math.floor(newUserCredit.creditCny / costs.perDay))'),
		false,
		'PAYG calculator must not floor credit coverage at 1 day for configs exceeding ¥10/day',
	);
	assert.ok(
		paygCalculator.includes('formatCreditCoverage('),
		'PAYG calculator should format credit coverage accurately via formatCreditCoverage',
	);

	const harnessHttpTest = await fs.readFile(path.join(repoRoot, 'scripts/test-deepseek-harness-http.mjs'), 'utf8');
	assert.ok(
		/fetch\(`\$\{baseUrl\}\/robots\.txt`\)/.test(harnessHttpTest),
		'HTTP harness waitForServer must probe /robots.txt instead of /llms.txt (which returns 503 without blog S3)',
	);

	const appStoreSearch = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/AppStoreSearchExperience.tsx'),
		'utf8',
	);
	assert.ok(
		appStoreSearch.includes('buildAppStoreSearchUrl(') && appStoreSearch.includes('window.history.replaceState('),
		'AppStoreSearchExperience must sync edited/cleared ?q= back to the URL via replaceState',
	);

	const privateCloudPage = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/private-cloud/page.tsx'),
		'utf8',
	);
	assert.ok(
		privateCloudPage.includes('<CTASection contactFormConfig={contactFormConfig} />'),
		'private-cloud page must pass contactFormConfig to CTASection',
	);
	assert.ok(privateCloudPage.includes("'zh-CN'"), 'private-cloud page must declare zh-CN hreflang');

	const privateCloudHero = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/private-cloud/sections/HeroSection.tsx'),
		'utf8',
	);
	assert.ok(
		privateCloudHero.includes('获取场景解决方案') &&
			privateCloudHero.includes("href='/docs/private-cloud'") &&
			privateCloudHero.includes('onClick={() => setOpen(true)}') &&
			privateCloudHero.includes('<SolutionsLeadDialog'),
		'private-cloud HeroSection must keep consultation primary, open the lead dialog, and link directly to private cloud docs',
	);
	assert.equal(
		privateCloudHero.includes("href='/downloads?from=/private-cloud'"),
		false,
		'private-cloud HeroSection must not render the removed secondary download CTA',
	);
	assert.equal(
		privateCloudHero.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		false,
		'private-cloud HeroSection must not retain the removed download reward paragraph',
	);

	const privateCloudCta = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/private-cloud/sections/CTASection.tsx'),
		'utf8',
	);
	assert.ok(
		privateCloudCta.includes('SolutionsLeadDialog'),
		'private-cloud CTASection must open SolutionsLeadDialog',
	);
	assert.ok(
		privateCloudCta.includes("href='/docs/private-cloud/operations'"),
		'private-cloud CTASection must link to private-cloud operations docs',
	);
	assert.ok(
		privateCloudCta.includes("href='/downloads?from=/private-cloud'") &&
			privateCloudCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'private-cloud CTASection must add a prominent download CTA with unified reward copy',
	);
	assert.equal(
		privateCloudCta.includes('https://cloud.sealos.run/'),
		false,
		'private-cloud CTASection must not render a competing public-cloud console CTA',
	);

	const docsIndex = await fs.readFile(path.join(repoRoot, 'content/docs/index.zh.mdx'), 'utf8');
	assert.equal(
		docsIndex.includes('[参考资料](/docs/guides)'),
		false,
		'/docs index must not contain duplicate /docs/guides link',
	);
	assert.equal(
		docsIndex.includes('## 文档范围'),
		false,
		'/docs index must remove unlinked dead-end 文档范围 bullet section',
	);
	for (const requiredLink of [
		'/docs/getting-started/deploy-docker-image',
		'/docs/getting-started/deploy-github-repo',
		'/docs/getting-started/create-database',
		'/docs/getting-started/create-object-storage',
		'/products/app-store',
		'/downloads?from=/docs',
	]) {
		assert.ok(docsIndex.includes(requiredLink), `/docs index missing actionable entry ${requiredLink}`);
	}
	assert.equal(
		docsIndex.includes('https://cloud.sealos.run/'),
		false,
		'/docs index must not link directly to cloud console',
	);

	const appStoreTrends = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/TrendsSection.tsx'),
		'utf8',
	);
	assert.equal(
		appStoreTrends.includes('LandingOutlineButton'),
		false,
		'TrendRow must make the entire row one <Link> without nested anchor buttons',
	);
	assert.ok(
		appStoreTrends.includes('<Link\n\t\t\thref={detailHref}'),
		'TrendRow root element must be a <Link> so clicking anywhere on the row navigates',
	);

	const appStoreHero = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/HeroSection.tsx'),
		'utf8',
	);
	assert.ok(appStoreHero.includes("aria-label='清空搜索'"), 'App Store search bar must include clear button');

	const appStoreTemplates = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/TemplatesSectionClient.tsx'),
		'utf8',
	);
	assert.ok(
		appStoreTemplates.includes('onClearSearch') && appStoreTemplates.includes("href='#request'"),
		'App Store empty search state must offer clear-search action and #request link',
	);

	const appStoreCta = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/CTASection.tsx'),
		'utf8',
	);
	assert.ok(
		appStoreCta.includes("href='/downloads?from=/products/app-store'") &&
			appStoreCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'App Store CTASection must route primary CTA to /downloads?from=/products/app-store',
	);
	assert.equal(
		appStoreCta.includes('https://cloud.sealos.run/?openapp=system-template'),
		false,
		'App Store CTASection must not expose competing console CTA',
	);
	assert.ok(
		appStoreCta.includes("href='/docs/guides/appstore'"),
		'App Store CTASection must link to App Store guide docs',
	);

	const deepseekHeroAction = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/deepseek-harness/components/HeroActionClient.tsx'),
		'utf8',
	);
	assert.ok(
		deepseekHeroAction.includes('DEEPSEEK_HARNESS_DOWNLOADS_HREF'),
		'DeepSeek Harness HeroActionClient must route primary CTA to /downloads',
	);
	assert.equal(
		deepseekHeroAction.includes('cloud.sealos.run'),
		false,
		'DeepSeek Harness HeroActionClient must not expose competing Web Console CTA',
	);

	const deepseekFaqCta = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/deepseek-harness/sections/FaqAndCtaSection.tsx'),
		'utf8',
	);
	assert.ok(
		deepseekFaqCta.includes('DEEPSEEK_HARNESS_DOWNLOADS_HREF'),
		'DeepSeek Harness bottom CTA must route primary CTA to /downloads',
	);
	assert.equal(
		deepseekFaqCta.includes('cloud.sealos.run'),
		false,
		'DeepSeek Harness bottom CTA must not expose competing Web Console CTA',
	);

	const deepseekPainPoints = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/deepseek-harness/sections/PainPointsSection.tsx'),
		'utf8',
	);
	assert.equal(
		deepseekPainPoints.includes('group-hover:-translate-y-1'),
		false,
		'Static PainPoints cards must not lift on hover like clickable cards',
	);
});

test('P1 blog, product, solutions, about-us, and use-cases CRO & mobile layout contracts', async () => {
	const [
		blogPage,
		blogPostPage,
		sharedConversionCta,
		consoleLinks,
		blogBanner,
		productsPage,
		productsHero,
		productsCta,
		solutionsPage,
		solutionsCta,
		aboutCta,
		devboxPage,
		devboxHero,
		databasePage,
		useCasesPage,
		...productPages
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/DesktopConversionCta.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/utils/console-links.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/sections/CTABannerSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/sections/CTASection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/solutions/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/solutions/sections/CTASection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/about-us/sections/CTASection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/devbox/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/devbox/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/database/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/oss/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/launchpad/page.tsx'), 'utf8'),
	]);

	assert.equal(blogPage.includes('<main'), false, '/blog page must not nest <main> inside LandingLayout');

	assert.equal(blogPostPage.includes('<main'), false, '/blog/[slug] page must not nest <main> inside LandingLayout');
	assert.ok(blogPostPage.includes('px-4'), '/blog/[slug] must include mobile horizontal padding');
	assert.ok(
		blogPostPage.includes('<DesktopConversionCta'),
		'/blog/[slug] must render shared DesktopConversionCta for non-Dafeiyu posts',
	);
	assert.equal(
		sharedConversionCta.includes('<DownloadButtons'),
		false,
		'DesktopConversionCta must route primary CTA to /downloads without inline DownloadButtons',
	);
	assert.ok(
		sharedConversionCta.includes("downloadsHref = '/downloads'") &&
			sharedConversionCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'DesktopConversionCta must render /downloads primary CTA and unified ¥10 reward copy',
	);
	assert.ok(
		consoleLinks.includes('https://cloud.sealos.run/?openapp=system-template'),
		'shared console-links must define template deploy CTA URL',
	);

	assert.equal(
		blogBanner.includes('<DownloadButtons'),
		false,
		'/blog CTABannerSection must not inline DownloadButtons',
	);
	assert.ok(
		blogBanner.includes("href='/downloads?from=/blog'") &&
			blogBanner.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/blog CTABannerSection must link to /downloads?from=/blog with exact ¥10 balance copy',
	);
	assert.ok(blogBanner.includes('renderRich('), '/blog CTABannerSection must render rich <brand> tag');
	assert.ok(blogBanner.includes('px-6 lg:px-20'), '/blog CTABannerSection must use responsive mobile padding');

	assert.ok(
		productsHero.includes('<DownloadButtons') &&
			productsHero.includes('showReward') &&
			productsHero.includes("trackLabelPrefix='products_hero'") &&
			productsHero.includes('免费体验控制台'),
		'/products HeroSection must restore the shared dual download buttons, placement-specific analytics, and console action',
	);
	assert.equal(
		productsHero.includes('PRODUCT_MATRIX'),
		false,
		'/products HeroSection must not retain the product-matrix redesign',
	);
	assert.equal(
		productsCta.includes('<DownloadButtons'),
		false,
		'/products CTASection must not inline DownloadButtons',
	);
	assert.ok(
		productsCta.includes("href='/downloads?from=/products'") &&
			productsCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/products CTASection must render /downloads primary CTA and ¥10 reward',
	);
	assert.ok(
		productsPage.includes('export default async function ProductsPage') &&
			productsPage.includes('getDesktopDownloads()') &&
			productsPage.includes('downloads={downloads}') &&
			productsPage.includes('Config.components.navbar.webConsoleLink') &&
			productsPage.includes("consoleTrackLabel='products_hero_console'"),
		'/products page must fetch downloads, pass them to the restored hero, and wire the console action',
	);

	assert.ok(
		solutionsPage.includes('contactFormConfig={contactFormConfig}'),
		'/solutions page must pass contactFormConfig to conversion sections',
	);
	assert.equal(
		solutionsPage.includes('webConsoleHref=') || solutionsPage.includes('githubHref='),
		false,
		'/solutions page must not pass competing console or GitHub CTAs into sections',
	);
	assert.ok(
		solutionsCta.includes('SolutionsLeadDialog') && solutionsCta.includes('trigger={'),
		'/solutions CTASection must wire SolutionsLeadDialog with DialogTrigger',
	);
	assert.equal(
		solutionsCta.includes('#solutions-lead-dialog'),
		false,
		'/solutions CTASection must not use a hash link for the dialog trigger',
	);
	assert.ok(
		solutionsCta.includes("href='/downloads?from=/solutions'") &&
			solutionsCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/solutions CTASection must keep consultation primary and add a download CTA with unified reward copy',
	);
	assert.equal(
		solutionsCta.includes('webConsoleHref'),
		false,
		'/solutions CTASection must not offer a competing console CTA',
	);

	assert.ok(
		aboutCta.includes("href='/downloads?from=/about-us'") &&
			aboutCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/about-us CTASection must render a download CTA with unified reward copy',
	);
	assert.equal(aboutCta.includes('<DownloadButtons'), false, '/about-us CTASection must not inline DownloadButtons');
	assert.equal(
		aboutCta.includes('Config.components.navbar.webConsoleLink'),
		false,
		'/about-us CTASection must not link to a competing cloud console',
	);

	assert.ok(
		consoleLinks.includes('https://cloud.sealos.run/?openapp=system-devbox') &&
			consoleLinks.includes('https://cloud.sealos.run/?openapp=system-dbprovider%3F%2Fdb%2Fedit%3F'),
		'libs/utils/console-links.ts must preserve frozen DEVBOX_CREATE_URL and DATABASE_CREATE_URL (%3F)',
	);
	assert.ok(
		devboxPage.includes("'/downloads?from=/products/devbox'") &&
			devboxHero.includes('href={downloadsHref}') &&
			devboxHero.includes('首次下载登录并完成实名，赠 ¥10 余额') &&
			devboxHero.includes('LandingOutlineButton'),
		'/products/devbox HeroSection must route primary CTA to /downloads?from=/products/devbox with doc outline button',
	);
	assert.equal(
		devboxPage.includes('DEVBOX_CREATE_URL') || databasePage.includes('DATABASE_CREATE_URL'),
		false,
		'/products/devbox and /products/database pages must not pass competing console CTAs into sections',
	);
	assert.equal(databasePage.includes('hzh.sealos.run'), false, '/products/database must not use hzh.sealos.run');

	for (const source of [devboxPage, databasePage, ...productPages]) {
		assert.equal(
			source.includes("className='container mx-auto px-20'"),
			false,
			'product pages must use responsive mobile padding instead of fixed px-20',
		);
	}

	assert.equal(useCasesPage.includes('<DownloadButtons'), false, '/use-cases must not inline DownloadButtons');
	assert.ok(
		useCasesPage.includes("'/downloads?from=/use-cases'") &&
			useCasesPage.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/use-cases must link to /downloads?from=/use-cases with exact ¥10 balance copy',
	);
});

test('PR-D download-first brand, invite, changelog, about-us, and legal contracts', async () => {
	const [
		showcaseConfig,
		showcasePage,
		showcaseHero,
		showcaseDetail,
		participationScenes,
		invitePage,
		inviteHero,
		zhMessages,
		enMessages,
		changelogView,
		aboutHero,
		legalPage,
		downloadContentCss,
		voteButtonCss,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/showcase/utils/showcase.config.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/showcase/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/showcase/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/showcase/[id]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/showcase/components/ParticipationScenes.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(invite)/invite/[code]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(invite)/invite/[code]/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/zh.json'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/en.json'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/changelog/components/ChangelogPageView.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/about-us/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/legal/components/LegalPage.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.module.css'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/showcase/components/VoteButton.module.css'), 'utf8'),
	]);

	assert.ok(showcaseConfig.includes("download: '/downloads?from=/showcase'"));
	assert.equal(showcasePage.includes('Sealos Desktop'), false);
	assert.equal(
		participationScenes.includes('#SealosDesktop') || participationScenes.includes('桌面'),
		false,
		'/showcase participation scenes must not render Desktop wording in visible sample content',
	);
	assert.ok(
		showcaseHero.includes('href={showcaseLinks.download}') &&
			showcaseHero.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/showcase hero must use the clean download route and unified reward copy',
	);
	assert.equal(showcaseDetail.includes('<DownloadButtons'), false);
	assert.equal(showcaseDetail.includes('getDesktopDownloads'), false);
	assert.ok(
		showcaseDetail.includes('href={`/downloads?from=/showcase/${id}`}') &&
			showcaseDetail.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/showcase detail must promote the clean download route over the external project link',
	);
	assert.ok(
		downloadContentCss.includes('background: #171717;') && !downloadContentCss.includes('background: #005bff;'),
		'/downloads primary controls must use black solid fills instead of brand blue',
	);
	assert.ok(
		downloadContentCss.includes('.page .downloadReward,') &&
			downloadContentCss.includes('.page .downloadRewardAmount,'),
		'/downloads reward styles must keep homepage specificity while also applying outside the homepage page wrapper',
	);
	assert.ok(
		voteButtonCss.includes('background: #171717;') &&
			!voteButtonCss.includes('background: #005bff;') &&
			!voteButtonCss.includes('rgba(0, 91, 255'),
		'/showcase vote button must keep black fills across hover, active, pressed, and busy states',
	);

	assert.ok(
		invitePage.includes("preview.status === 'valid' ? t('description') : t('descriptionInvalid')"),
		'/invite metadata must not promise the ¥5 referral reward for invalid or unavailable links',
	);
	assert.ok(
		invitePage.includes("preview.status === 'valid' && <RulesSection />"),
		'/invite must hide fixed ¥5 reward terms when the code is invalid or unavailable',
	);
	assert.ok(
		inviteHero.includes("preview.status === 'valid' && <GiftCard />") &&
			inviteHero.includes("t('journey.rewardInvalid')"),
		'/invite must not promise the ¥5 referral card or reward for invalid links',
	);
	assert.ok(
		zhMessages.includes('领取 ¥10 首登礼。邀请好友双方各得 ¥5 邀请奖励'),
		'/invite must state the ¥10 first-login gift and ¥5 referral reward in separate sentences',
	);
	assert.equal(zhMessages.includes('合计 ¥15'), false);
	assert.equal(enMessages.includes('¥15 in total'), false);
	assert.ok(zhMessages.includes('首次下载登录并完成实名，赠 ¥10 余额'));
	assert.ok(zhMessages.includes('"title": "首次登录礼"'));

	assert.ok(
		changelogView.includes('bg-[#171717]') &&
			changelogView.includes('hover:bg-black') &&
			changelogView.includes('active:bg-black'),
		'/changelog primary download buttons must use the black primary color system',
	);
	assert.equal(
		changelogView.includes('hover:bg-zinc-800'),
		false,
		'/changelog must not contain an invalid hover color class',
	);
	assert.ok(
		changelogView.includes("'/downloads?from=/changelog'") &&
			changelogView.includes('/downloads?from=/changelog/page/') &&
			changelogView.includes('href={downloadsHref}'),
		'/changelog download CTAs must preserve source attribution on both page one and paginated pages',
	);
	assert.equal(changelogView.includes("href='/downloads'"), false);

	assert.ok(
		aboutHero.includes("href='/downloads?from=/about-us'") &&
			aboutHero.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'/about-us hero must keep the download CTA above the fold',
	);
	assert.ok(
		aboutHero.includes('absolute inset-x-0') && !aboutHero.includes('pointer-events-none'),
		'/about-us hero decoration must stay behind content without disabling its product links',
	);

	assert.ok(legalPage.includes("aria-label='条款目录'"), '/legal pages must expose a clickable clause TOC');
	assert.ok(legalPage.includes('id={`section-${index + 1}`}'), '/legal sections must have matching anchor ids');
	assert.ok(legalPage.includes('tabIndex={-1}'), '/legal TOC targets must become keyboard focus landmarks');
	assert.equal(legalPage.includes('/downloads'), false, '/legal pages must not add conversion CTAs');
});

test('changelog JSON-LD offer keeps the exact first-login reward sentence', async () => {
	registerTsxTestHooks();
	const { buildChangelogJsonLd } = await import('./changelog.ts');
	const jsonLd = buildChangelogJsonLd();
	const software = jsonLd['@graph'].find((node) => node['@type'] === 'SoftwareApplication') as
		| { offers?: { description?: string } }
		| undefined;

	assert.equal(software?.offers?.description, '免费下载使用，云端资源按量计费，首次下载登录并完成实名，赠 ¥10 余额');
});

test('P0-1 blog crawlability and P0-2 (#86) database/aiproxy/payg/postgresql contracts', async () => {
	const [
		blogPage,
		blogPaginatedPage,
		blogListView,
		blogSync,
		databasesSection,
		aiproxyPage,
		aiproxyHero,
		paygPage,
		paygHero,
		paygRegionTable,
		nextConfig,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/page/[page]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/components/CategoriesAndListView.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/blog/sync.ts'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/products/database/sections/DatabasesSection.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/pricing/payg/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/pricing/payg/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/pricing/payg/sections/RegionPricingTableSection.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8'),
	]);

	assert.equal(blogPage.includes('searchParams'), false, '/blog must stay ISR without reading searchParams');
	assert.ok(blogPaginatedPage.includes('export const revalidate = 30;'), '/blog/page/[page] must configure ISR');
	assert.ok(
		blogPaginatedPage.includes('export function generateStaticParams() {\n\treturn [];\n}'),
		'/blog/page/[page] must export empty generateStaticParams for on-demand ISR',
	);
	assert.equal(blogListView.includes('posts.slice(0, 6)'), false, '/blog list must not truncate posts at 6');
	assert.ok(
		blogListView.includes('buildBlogPageHref('),
		'/blog list must render SSR crawlable pagination links via buildBlogPageHref',
	);
	assert.ok(
		blogSync.includes("revalidatePath('/[locale]/(landing)/blog/page/[page]', 'page')"),
		'blog sync must revalidate paginated blog routes on publish/offline',
	);

	assert.match(databasesSection, /name:\s*'PostgreSQL'[\s\S]*?version:\s*'v16\.1'/);
	assert.match(databasesSection, /name:\s*'MongoDB'[\s\S]*?version:\s*'v7\.0'/);
	assert.match(databasesSection, /name:\s*'MySQL'[\s\S]*?version:\s*'v8\.0\.31'/);

	assert.equal(
		aiproxyPage.includes('100+'),
		false,
		'/products/aiproxy page must not hardcode stale 100+ model count',
	);
	assert.equal(
		aiproxyHero.includes('100+'),
		false,
		'/products/aiproxy hero must not hardcode stale 100+ model count',
	);
	assert.ok(
		aiproxyPage.includes('getAiproxyModels().length') && aiproxyPage.includes('modelCount={modelCount}'),
		'/products/aiproxy must derive metadata, JSON-LD, and Hero model counts from getAiproxyModels()',
	);

	assert.equal(paygPage.includes('¥0.017/'), false, '/pricing/payg metadata must not hardcode stale ¥0.017');
	assert.equal(paygHero.includes('¥0.017/'), false, '/pricing/payg hero must not hardcode stale ¥0.017');
	assert.ok(
		paygPage.includes('getLowestCpuRegionMeta()') && paygHero.includes('getLowestCpuRegionMeta()'),
		'/pricing/payg metadata and Hero must derive lowest CPU price and region from SSOT',
	);
	assert.ok(
		paygPage.includes('<RegionPricingTableSection />'),
		'/pricing/payg must render SSR multi-region pricing table',
	);
	assert.equal(
		paygRegionTable.includes("'use client'"),
		false,
		'RegionPricingTableSection must stay a Server Component for SSR crawlability',
	);

	for (const expected of [
		"source: '/products/app-store/postgresql'",
		"source: '/zh/products/app-store/postgresql'",
		"source: '/en/products/app-store/postgresql'",
		"source: '/blog/page/1'",
		"source: '/zh/blog/page/1'",
		"source: '/en/blog/page/1'",
	]) {
		assert.ok(nextConfig.includes(expected), `next.config.ts missing 1-hop 301 redirect ${expected}`);
	}
});

test('P1 (#88) GSC triage fixes: 404 link redirects, unique docs frontmatter, hreflang, and robots contracts', async () => {
	const [
		nextConfig,
		installDoc,
		installV1Doc,
		devboxArchDoc,
		userSystemDoc,
		k8sQaDoc,
		selfHostingFaqDoc,
		docsSeo,
		showcasePage,
		blogPostPage,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/advanced/self-hosting/install.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/advanced/self-hosting/install-v1.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/advanced/system-design/devbox-architecture.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/advanced/system-design/user-system.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/advanced/k8s/QA.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/advanced/self-hosting/faq.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/docs/seo.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/showcase/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8'),
	]);

	const enWildcardIdx = nextConfig.indexOf("source: '/en/:path*'");
	assert.ok(enWildcardIdx > 0, 'next.config.ts must define /en/:path* catch-all redirect');
	for (const expected of [
		"source: '/self-hosting'",
		"source: '/zh/self-hosting'",
		"source: '/en/self-hosting'",
		"source: '/docs/database'",
		"source: '/zh/docs/database'",
		"source: '/en/docs/database'",
	]) {
		const idx = nextConfig.indexOf(expected);
		assert.ok(
			idx > 0 && idx < enWildcardIdx,
			`next.config.ts must declare 1-hop redirect ${expected} before /en/:path*`,
		);
	}

	assert.equal(installDoc.includes('(/self-hosting)'), false, 'install.zh.mdx must not link to 404 /self-hosting');
	assert.equal(
		installV1Doc.includes('(/self-hosting)'),
		false,
		'install-v1.zh.mdx must not link to 404 /self-hosting',
	);
	assert.ok(installDoc.includes('(/private-cloud)'), 'install.zh.mdx must link to /private-cloud');
	assert.ok(installV1Doc.includes('(/private-cloud)'), 'install-v1.zh.mdx must link to /private-cloud');
	assert.equal(
		installV1Doc.includes('了解如何使用 Sealos 一键部署 Kubernetes 集群，支持多种安装方式'),
		false,
		'install-v1.zh.mdx must not duplicate install.zh.mdx description',
	);

	assert.match(
		devboxArchDoc,
		/^description:\s*.+/m,
		'devbox-architecture.zh.mdx must define frontmatter description',
	);
	assert.equal(
		userSystemDoc.includes('深度解析 Sealos 云操作系统的分层架构设计与核心组件实现。'),
		false,
		'user-system.zh.mdx must not duplicate system-architecture.zh.mdx description',
	);
	assert.equal(k8sQaDoc.includes('title: "常见问题"'), false, 'k8s/QA.zh.mdx must have a distinct title');
	assert.equal(
		selfHostingFaqDoc.includes('title: "常见问题"'),
		false,
		'self-hosting/faq.zh.mdx must have a distinct title',
	);

	assert.ok(docsSeo.includes("'zh-CN': canonicalPath"), 'libs/docs/seo.ts must emit zh-CN hreflang');
	assert.ok(
		showcasePage.includes('export async function generateMetadata(') &&
			showcasePage.includes("'zh-CN': '/showcase'") &&
			showcasePage.includes('hasFilterOrPagination'),
		'showcase/page.tsx must set zh-CN hreflang and noindex paginated/search query variants',
	);
	assert.ok(
		blogPostPage.includes('getPrimaryLocale(locale)') && blogPostPage.includes('robots: {'),
		'blog/[slug]/page.tsx must emit explicit robots metadata gated by locale',
	);

	// Corpus-wide invariant: every docs MDX page has a non-empty unique title and description
	const docsRoot = path.join(repoRoot, 'content/docs');
	const docEntries = await fs.readdir(docsRoot, { recursive: true });
	const seenTitles = new Map<string, string>();
	const seenDescriptions = new Map<string, string>();
	for (const rel of docEntries) {
		if (!rel.endsWith('.mdx')) continue;
		const fullPath = path.join(docsRoot, rel);
		const raw = await fs.readFile(fullPath, 'utf8');
		const fmMatch = raw.match(/^---\n([\s\S]*?)\n---/);
		assert.ok(fmMatch?.[1], `content/docs/${rel} is missing YAML frontmatter`);
		const fm = fmMatch[1];
		const title = fm
			.match(/^title:\s*(.+)$/m)?.[1]
			?.trim()
			.replace(/^["']|["']$/g, '');
		const description = fm
			.match(/^description:\s*(.+)$/m)?.[1]
			?.trim()
			.replace(/^["']|["']$/g, '');
		assert.ok(title && title.length > 0, `content/docs/${rel} is missing frontmatter title`);
		assert.ok(description && description.length > 0, `content/docs/${rel} is missing frontmatter description`);
		assert.equal(
			seenTitles.has(title),
			false,
			`Duplicate docs title "${title}" in ${rel} and ${seenTitles.get(title)}`,
		);
		assert.equal(
			seenDescriptions.has(description),
			false,
			`Duplicate docs description in ${rel} and ${seenDescriptions.get(description)}`,
		);
		seenTitles.set(title, rel);
		seenDescriptions.set(description, rel);
	}
});

test('#93 & #98 positioning alignment removes deprecated 云操作系统 phrasing across site and templates', async () => {
	const [zhMessagesRaw, enMessagesRaw, siteSeo, productsPage, productsHero, aboutUsPage, llmsSource] =
		await Promise.all([
			fs.readFile(path.join(repoRoot, 'libs/i18n/messages/zh.json'), 'utf8'),
			fs.readFile(path.join(repoRoot, 'libs/i18n/messages/en.json'), 'utf8'),
			fs.readFile(path.join(repoRoot, 'libs/seo/site.ts'), 'utf8'),
			fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/page.tsx'), 'utf8'),
			fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/sections/HeroSection.tsx'), 'utf8'),
			fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/about-us/page.tsx'), 'utf8'),
			fs.readFile(path.join(repoRoot, 'libs/seo/llms.ts'), 'utf8'),
		]);

	const zhMessages = JSON.parse(zhMessagesRaw) as { components: { footer: { tagline: string } } };
	const enMessages = JSON.parse(enMessagesRaw) as { components: { footer: { tagline: string } } };

	assert.equal(zhMessages.components.footer.tagline, '帮你把产品上线，并陪它从 0 长到大');
	assert.equal(enMessages.components.footer.tagline, '帮你把产品上线，并陪它从 0 长到大');
	assert.equal(siteSeo.includes('云操作系统'), false, 'DEFAULT_OG_IMAGE.alt must not use 云操作系统');
	assert.equal(productsPage.includes('云操作系统'), false, '/products page metadata must not use 云操作系统');
	assert.equal(productsHero.includes('云操作系统'), false, '/products HeroSection must not use 云操作系统');
	assert.equal(productsHero.includes('Sealos AIOS'), false, '/products HeroSection must not use legacy Sealos AIOS');
	assert.equal(aboutUsPage.includes('云操作系统'), false, '/about-us metadata/JSON-LD must not use 云操作系统');
	assert.equal(llmsSource.includes('云操作系统'), false, 'llms.txt must not use 云操作系统');

	const rootsToScan = ['app', 'libs', 'content/appstore', 'content/docs', 'content/blog'];
	const offendingFiles: string[] = [];
	for (const relRoot of rootsToScan) {
		const absRoot = path.join(repoRoot, relRoot);
		const entries = await fs.readdir(absRoot, { recursive: true, withFileTypes: true });
		for (const entry of entries) {
			if (!entry.isFile()) continue;
			if (!/\.(ts|tsx|json|md|mdx)$/u.test(entry.name)) continue;
			if (entry.name.endsWith('.test.ts') || entry.name.endsWith('.test.tsx')) continue;
			const fullPath = path.join(entry.parentPath, entry.name);
			const content = await fs.readFile(fullPath, 'utf8');
			if (content.includes('云操作系统')) {
				offendingFiles.push(path.relative(repoRoot, fullPath));
			}
		}
	}

	assert.deepEqual(offendingFiles, [], `Deprecated 云操作系统 phrasing found in: ${offendingFiles.join(', ')}`);
});

test('#97 Wave 3 fixes SSR blog category hubs, docs/core metadata hygiene, and homepage image semantics', async () => {
	const [
		sourceConfig,
		docsPage,
		docsIndexMdx,
		zeaburConfig,
		zeaburHero,
		devboxPage,
		databasePage,
		blogHero,
		blogListView,
		blogPostPage,
		blogCategoryPage,
		blogCategoryPagedPage,
		blogSync,
		nextConfig,
		marketplaceShowcase,
		ctaBackdrop,
		mobilePuzzle,
		footer,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'source.config.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/docs/[[...slug]]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/index.zh.mdx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/utils/migration.config.ts'),
			'utf8',
		),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/HeroSection.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/devbox/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/database/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/components/CategoriesAndListView.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/category/[category]/page.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/category/[category]/page/[page]/page.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'libs/blog/sync.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/MarketplaceShowcase.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadCtaBackdrop.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/MobileScenarioPuzzle.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'libs/components/Footer.tsx'), 'utf8'),
	]);

	// Pillar 1: crawlable SSR blog category hub routes, real <Link> navigation, sync revalidation, and 1-hop /page/1 redirect
	assert.ok(
		blogHero.includes('buildBlogCategoryPageHref'),
		'blog HeroSection must render SSR category <Link> navigation',
	);
	assert.ok(
		blogListView.includes('buildBlogCategoryPageHref'),
		'CategoriesAndListView must link categories via <Link>',
	);
	assert.ok(blogPostPage.includes('buildBlogCategoryPageHref'), 'blog/[slug] must link back to its category hub');
	assert.ok(blogCategoryPage.includes('buildBlogCategoryMetadata'), 'category hub page must emit dedicated metadata');
	assert.ok(blogCategoryPagedPage.includes('permanentRedirect'), 'category paginated page must redirect page 1');
	assert.ok(
		blogSync.includes('/[locale]/(landing)/blog/category/[category]'),
		'blog sync must revalidate category hubs',
	);
	assert.ok(
		nextConfig.includes('/blog/category/:category/page/1'),
		'next.config.ts must 301 /blog/category/:category/page/1',
	);

	// Pillar 2: Fumadocs seoTitle/seoDescription wiring and core page title/H1 hygiene
	assert.ok(sourceConfig.includes('seoTitle: z.string().optional()'), 'docs schema must preserve seoTitle');
	assert.ok(
		sourceConfig.includes('seoDescription: z.string().optional()'),
		'docs schema must preserve seoDescription',
	);
	assert.ok(docsPage.includes('page.data.seoTitle ?? page.data.title'), 'docs metadata must use seoTitle');
	assert.ok(
		docsPage.includes('page.data.seoDescription ?? page.data.description'),
		'docs metadata must use seoDescription',
	);
	assert.ok(/^seoTitle:\s*.{20,}$/m.test(docsIndexMdx), '/docs index must define a substantive seoTitle');
	assert.ok(/^seoDescription:\s*.{70,}$/m.test(docsIndexMdx), '/docs index must define a substantive seoDescription');
	assert.ok(zeaburConfig.includes('从 Zeabur 迁移到 Sealos — 一句 Prompt 平滑迁入'));
	assert.ok(zeaburHero.includes("{' '}"), 'Zeabur migration H1 must include explicit space between block spans');
	assert.ok(devboxPage.includes('DevBox 云开发环境：VS Code / Cursor 远程直连与一键上线 - Sealos'));
	assert.ok(databasePage.includes('托管云数据库一键部署：MySQL、PostgreSQL、Redis 按量计费 - Sealos'));

	// Pillar 3: Homepage showcase/CTA/puzzle/footer image semantics (meaningful alt on primaries, aria-hidden on duplicates/decorations)
	assert.ok(marketplaceShowcase.includes("aria-hidden={app.isPrimary ? undefined : 'true'}"));
	assert.ok(marketplaceShowcase.includes("alt={app.isPrimary ? app.name : ''}"));
	assert.ok(ctaBackdrop.includes("alt: isN8n ? 'n8n' : isPrimaryNginx ? 'Nginx' : ''"));
	assert.ok(ctaBackdrop.includes("aria-hidden={card.decorative ? 'true' : undefined}"));
	assert.ok(mobilePuzzle.includes("alt={isPrimary ? 'Sealos' : ''}"));
	assert.ok(mobilePuzzle.includes("aria-hidden={isPrimary ? undefined : 'true'}"));
	assert.ok(footer.includes("aria-hidden='true'"));
});

test('#102 adds legacy docs/blog 301s, retires higress post with 410, unblocks /blog/what-is-sealos, and serves /sitemap-pages.xml without RSC Vary', async () => {
	const nextConfig = await fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8');

	assert.ok(nextConfig.includes("source: '/docs/guides/aiproxy'"));
	assert.ok(nextConfig.includes("destination: '/docs/guides/ai-proxy'"));
	assert.ok(nextConfig.includes("source: '/docs/guides/launchpad'"));
	assert.ok(nextConfig.includes("destination: '/docs/guides/app-management'"));
	assert.ok(nextConfig.includes("source: '/blog/k8s-multi-tenancy'"));
	assert.equal(
		nextConfig.includes("source: '/blog/what-is-sealos'"),
		false,
		'/blog/what-is-sealos redirect must stay removed so the live blog article route is not shadowed',
	);

	const goneRes = createGoneLegacyBlogResponse(
		'/blog/sealos-higress-ingress-performance-optimization-minute-to-second',
		'GET',
	);
	assert.ok(goneRes);
	assert.equal(goneRes.status, 410);
	assert.equal(goneRes.headers.get('x-robots-tag'), 'noindex');

	const goneHeadRes = createGoneLegacyBlogResponse(
		'/zh/blog/sealos-higress-ingress-performance-optimization-minute-to-second',
		'HEAD',
	);
	assert.ok(goneHeadRes);
	assert.equal(goneHeadRes.status, 410);
});

test('P0-1 blog CRO exposes above-the-fold, sticky sidebar, and dynamic dual-path CTAs across all posts without MaiBot', async () => {
	const [blogPostPage, dafeiyuBanner, blogSidebar, blogWidgets, desktopCta] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/DafeiyuClusterBanner.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/BlogSidebar.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/BlogConversionWidgets.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'libs/components/DesktopConversionCta.tsx'), 'utf8'),
	]);

	assert.equal(
		blogPostPage.includes('!isDafeiyuSpoke && appDownloadsEnabled'),
		false,
		'/blog/[slug] must fetch desktop downloads for Dafeiyu spoke articles as well',
	);
	assert.equal(
		blogPostPage.includes('blog-post-bottom-cta'),
		false,
		'/blog/[slug] must pass dynamic conversion slug instead of hardcoded blog-post-bottom-cta',
	);
	assert.ok(
		blogPostPage.includes('<BlogTopActionBar') &&
			blogPostPage.indexOf('<BlogTopActionBar') < blogPostPage.indexOf('<FeishuBlogRenderer'),
		'/blog/[slug] must render BlogTopActionBar above the article body',
	);
	assert.ok(
		blogPostPage.includes('resolveBlogConversionTarget('),
		'/blog/[slug] must resolve article-specific conversion target',
	);
	assert.ok(
		blogSidebar.includes('<BlogSidebarConversionCard'),
		'BlogSidebar must render sticky BlogSidebarConversionCard',
	);
	assert.ok(
		blogWidgets.includes("data-track='template_click'") &&
			blogWidgets.includes('buildDownloadsHrefForIntercept(') &&
			!blogWidgets.includes('data-desktop-download'),
		'BlogConversionWidgets must route primary CTA to /downloads and keep desktop-only tracked sealos:// deeplinks without inline installers',
	);
	assert.equal(
		blogWidgets.includes('<h2'),
		false,
		'BlogConversionWidgets must not use <h2> in conversion cards so article heading hierarchy stays clean',
	);
	assert.equal(
		/maibot/i.test(dafeiyuBanner),
		false,
		'DafeiyuClusterBanner must not recommend deprecated low-success MaiBot template',
	);
	assert.equal(
		/\butm(?:Source|Medium)\b|utm_(?:source|medium)=/i.test(dafeiyuBanner),
		false,
		'DafeiyuClusterBanner must not hardcode utm_source/utm_medium so AcquisitionObserver preserves first-touch channel',
	);
	assert.ok(
		dafeiyuBanner.includes("buildSealosTemplateDeeplink('astrbot')") &&
			dafeiyuBanner.includes("buildSealosTemplateDeeplink('deepseek-harness')") &&
			dafeiyuBanner.includes("data-track='template_click'") &&
			!dafeiyuBanner.includes('<DownloadButtons') &&
			!dafeiyuBanner.includes('data-desktop-download'),
		'DafeiyuClusterBanner must route to /downloads with desktop-only AstrBot/DeepSeek Harness sealos:// deep links and no inline installers',
	);
	assert.ok(
		desktopCta.includes("downloadsHref = '/downloads'") && desktopCta.includes('href={downloadsHref}'),
		'DesktopConversionCta must accept custom downloadsHref while defaulting to /downloads',
	);
});

test('P0-3 (#111) exposes SSR .dmg/.exe direct links sitewide and desktop CTAs on /products/app-store/[slug] & /use-cases/*', async (t) => {
	const sampleDownloads = {
		macArm64: 'https://download.sealos.run/releases/0.9.13/Sealos-Desktop-0.9.13-mac-arm64.dmg',
		macX64: 'https://download.sealos.run/releases/0.9.13/Sealos-Desktop-0.9.13-mac-x64.dmg',
		windows: 'https://download.sealos.run/releases/0.9.13/Sealos-Desktop-0.9.13-win-x64.exe',
	};

	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const { getDirectDesktopDownloadItems } = await import('../utils/desktop-downloads.ts');
	const directItems = getDirectDesktopDownloadItems(sampleDownloads, true);
	assert.deepEqual(
		directItems.map((item) => item.key),
		['macArm64', 'macX64', 'windows'],
	);
	assert.deepEqual(getDirectDesktopDownloadItems(sampleDownloads, false), []);
	assert.deepEqual(getDirectDesktopDownloadItems({}, true), []);

	const { DownloadButtons } = await import('../../app/[locale]/(landing)/downloads/components/DownloadButtons.tsx');
	const downloadButtonsHtml = renderToStaticMarkup(
		React.createElement(DownloadButtons, {
			downloads: sampleDownloads,
			enabled: true,
			showReward: true,
			trackLabelPrefix: 'download_btn',
		}),
	);
	for (const url of Object.values(sampleDownloads)) {
		assert.ok(
			downloadButtonsHtml.includes(`href="${url}"`),
			`DownloadButtons SSR HTML must render direct anchor for ${url}`,
		);
	}
	assert.ok(
		downloadButtonsHtml.includes('data-desktop-download=""') && downloadButtonsHtml.includes('download=""'),
		'DownloadButtons SSR anchors must declare download and data-desktop-download for AcquisitionObserver',
	);
	assert.ok(
		downloadButtonsHtml.includes('Mac 版下载') &&
			downloadButtonsHtml.includes('Windows 版下载') &&
			downloadButtonsHtml.includes('role="menu"') &&
			downloadButtonsHtml.includes('Apple 芯片') &&
			downloadButtonsHtml.includes('Intel 芯片'),
		'DownloadButtons must keep the 2-button Mac dropdown + Windows layout with inline SSR menu items',
	);

	const { AppDetailHero } = await import(
		'../../app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailHero.tsx'
	);
	const { AppDetailSidebar } = await import(
		'../../app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailSidebar.tsx'
	);
	const difyTemplate = {
		slug: 'dify',
		templateName: 'dify',
		title: 'Dify',
		description: '开源大模型应用开发平台',
		category: 'ai' as const,
		inputs: [],
	};
	const heroHtml = renderToStaticMarkup(
		React.createElement(AppDetailHero, {
			template: difyTemplate,
			isCircuitBroken: false,
		}),
	);
	const sidebarHtml = renderToStaticMarkup(
		React.createElement(AppDetailSidebar, {
			template: difyTemplate,
			isCircuitBroken: false,
		}),
	);
	for (const html of [heroHtml, sidebarHtml]) {
		assert.ok(html.includes('data-track="template_click"') && html.includes('data-template-slug="dify"'));
		assert.ok(
			html.includes('from=%2Fproducts%2Fapp-store%2Fdify') && html.includes('template=dify'),
			'app-store detail SSR must route primary CTA to /downloads?from=...&template=...',
		);
		assert.equal(
			html.includes('data-desktop-download=""'),
			false,
			'app-store detail SSR must not inline .dmg/.exe download links outside /downloads',
		);
	}

	const maibotTemplate = {
		...difyTemplate,
		slug: 'maibot',
		templateName: 'maibot',
		title: 'MaiBot',
		inputs: [
			{
				key: 'webui_password',
				label: 'WebUI 密码',
				description: 'WebUI 访问密码',
				type: 'string',
				required: true,
			},
		],
	};
	const maibotHeroHtml = renderToStaticMarkup(
		React.createElement(AppDetailHero, {
			template: maibotTemplate,
			isCircuitBroken: true,
		}),
	);
	const maibotSidebarHtml = renderToStaticMarkup(
		React.createElement(AppDetailSidebar, {
			template: maibotTemplate,
			isCircuitBroken: true,
		}),
	);
	const { DesktopConversionCta } = await import('../components/DesktopConversionCta.tsx');
	const maibotBottomHtml = renderToStaticMarkup(
		React.createElement(DesktopConversionCta, {
			ariaLabel: '使用 Sealos 部署 MaiBot',
			title: '下载 Sealos，浏览 346 款开源应用模板',
			description: '当前模板维护中',
			downloadsHref: '/downloads?from=%2Fproducts%2Fapp-store%2Fmaibot',
			appStoreTrackLabel: 'appstore_detail_bottom_browse',
			appStoreButtonText: '浏览全部应用商店模板',
		}),
	);
	for (const html of [maibotHeroHtml, maibotSidebarHtml, maibotBottomHtml]) {
		assert.equal(
			html.includes('data-track="template_click"'),
			false,
			'circuit-broken template page must not render hard-push template_click deploy CTA',
		);
		assert.equal(
			html.includes('template=maibot'),
			false,
			'circuit-broken template page must never pass template=maibot to /downloads',
		);
	}
	assert.ok(
		maibotHeroHtml.includes('维护中') &&
			maibotHeroHtml.includes('<output') &&
			maibotHeroHtml.includes('下载 Sealos') &&
			maibotHeroHtml.includes('/downloads?from=%2Fproducts%2Fapp-store%2Fmaibot'),
		'circuit-broken hero must show neutral maintenance banner and clickable /downloads CTA without template param',
	);
	assert.equal(
		maibotSidebarHtml.includes('下载 Sealos') ||
			maibotSidebarHtml.includes('部署配置参数') ||
			maibotSidebarHtml.includes('webui_password'),
		false,
		'circuit-broken sidebar must not duplicate 下载 Sealos button or expose deployment inputs',
	);
	assert.ok(
		maibotSidebarHtml.includes('应用信息') && maibotSidebarHtml.includes('维护中'),
		'circuit-broken sidebar must keep pure maintenance card and 应用信息 metadata',
	);
	assert.ok(
		maibotBottomHtml.includes('/downloads?from=%2Fproducts%2Fapp-store%2Fmaibot') &&
			maibotBottomHtml.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'circuit-broken bottom CTA must link to /downloads with unified ¥10 reward copy',
	);

	const { TopicHeroSection } = await import('../../app/[locale]/(landing)/use-cases/_shared/TopicHeroSection.tsx');
	const { TopicBottomCtaSection } = await import(
		'../../app/[locale]/(landing)/use-cases/_shared/TopicBottomCtaSection.tsx'
	);
	const { ZEABUR_ALTERNATIVE_PAGE_CONFIG } = await import(
		'../../app/[locale]/(landing)/use-cases/zeabur-alternative/utils/config.ts'
	);
	const { REMOTE_SELF_HOSTED_PAGE_CONFIG } = await import(
		'../../app/[locale]/(landing)/use-cases/remote-self-hosted/utils/config.ts'
	);
	const { UU_REMOTE_ALTERNATIVE_PAGE_CONFIG } = await import(
		'../../app/[locale]/(landing)/use-cases/uu-remote-alternative/utils/config.ts'
	);
	const topicHeroHtml = renderToStaticMarkup(
		React.createElement(TopicHeroSection, {
			config: ZEABUR_ALTERNATIVE_PAGE_CONFIG.hero,
			downloads: sampleDownloads,
		}),
	);
	const topicBottomHtml = renderToStaticMarkup(
		React.createElement(TopicBottomCtaSection, {
			config: ZEABUR_ALTERNATIVE_PAGE_CONFIG.bottomCta,
			downloads: sampleDownloads,
		}),
	);
	for (const [index, html] of [topicHeroHtml, topicBottomHtml].entries()) {
		assert.ok(
			html.includes('href="/downloads?from=/use-cases/zeabur-alternative"') && html.includes('下载 Sealos'),
			'shared use-cases section SSR must link cleanly to /downloads?from=/use-cases/zeabur-alternative',
		);
		assert.ok(
			html.includes('data-desktop-download=""'),
			'shared use-cases section must SSR-render direct installer links',
		);
		for (const url of Object.values(sampleDownloads)) {
			assert.ok(html.includes(`href="${url}"`), `shared use-cases section must SSR-render ${url}`);
		}
		const trackLabelPrefix = index === 0 ? 'topic_hero_download' : 'topic_bottom_download';
		for (const suffix of ['mac_arm64', 'mac_x64', 'windows']) {
			assert.ok(
				html.includes(`data-track-label="${trackLabelPrefix}_${suffix}"`),
				`shared use-cases section must label ${trackLabelPrefix}_${suffix} for download_click`,
			);
		}
	}

	const { FaqAndCtaSection: ZeaburFaqCta } = await import(
		'../../app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/FaqAndCtaSection.tsx'
	);
	const { FaqAndCtaSection: DshFaqCta } = await import(
		'../../app/[locale]/(landing)/use-cases/deepseek-harness/sections/FaqAndCtaSection.tsx'
	);

	const useCaseSsrOutputs = [
		...(
			[
				['/use-cases/zeabur-alternative', ZEABUR_ALTERNATIVE_PAGE_CONFIG],
				['/use-cases/remote-self-hosted', REMOTE_SELF_HOSTED_PAGE_CONFIG],
				['/use-cases/uu-remote-alternative', UU_REMOTE_ALTERNATIVE_PAGE_CONFIG],
			] as const
		).flatMap(([pathname, topicConfig]) => [
			{
				pathname,
				html: renderToStaticMarkup(
					React.createElement(TopicHeroSection, { config: topicConfig.hero, downloads: sampleDownloads }),
				),
			},
			{
				pathname,
				html: renderToStaticMarkup(
					React.createElement(TopicBottomCtaSection, {
						config: topicConfig.bottomCta,
						downloads: sampleDownloads,
					}),
				),
			},
		]),
		{
			pathname: '/use-cases/migrate-from-zeabur',
			html: renderToStaticMarkup(React.createElement(ZeaburFaqCta, { downloads: sampleDownloads })),
		},
		{
			pathname: '/use-cases/deepseek-harness',
			html: renderToStaticMarkup(React.createElement(DshFaqCta, { downloads: sampleDownloads })),
		},
	];
	for (const { pathname, html } of useCaseSsrOutputs) {
		assert.ok(
			html.includes(`from=${pathname}`) && html.includes('下载 Sealos'),
			`${pathname} SSR must expose clean /downloads?from=... primary CTA`,
		);
		assert.equal(
			(html.match(/data-desktop-download=""/g) ?? []).length,
			3,
			`${pathname} SSR must expose three direct installer links`,
		);
		for (const url of Object.values(sampleDownloads)) {
			assert.ok(html.includes(`href="${url}"`), `${pathname} SSR must expose ${url}`);
		}
		assert.ok(
			html.includes('hidden flex-wrap items-center gap-2 lg:flex'),
			`${pathname} installer links must be desktop-only`,
		);
		assert.equal(html.includes('cloud.sealos.run'), false, `${pathname} must not render competing console links`);
	}

	const customHeroSections: Array<[string, string, string]> = [
		[
			'/use-cases/migrate-from-zeabur',
			'app/[locale]/(landing)/use-cases/migrate-from-zeabur/sections/HeroSection.tsx',
			'zeabur_hero_download',
		],
		[
			'/use-cases/deepseek-harness',
			'app/[locale]/(landing)/use-cases/deepseek-harness/sections/HeroSection.tsx',
			'dafeiyu_hero_download',
		],
	];
	for (const [pathname, file, trackLabelPrefix] of customHeroSections) {
		const source = await fs.readFile(path.join(repoRoot, file), 'utf8');
		assert.ok(source.includes('<DesktopDownloadLinks'), `${pathname} hero must render shared installer links`);
		assert.ok(source.includes('downloads={downloads}'), `${pathname} hero must pass resolved downloads`);
		assert.ok(
			source.includes('downloadsEnabled={downloadsEnabled}'),
			`${pathname} hero must honor the feature flag`,
		);
		assert.ok(
			source.includes(`trackLabelPrefix='${trackLabelPrefix}'`),
			`${pathname} hero must label installer clicks`,
		);
	}

	const [
		appDetailPage,
		downloadButtonsSource,
		downloadContentSource,
		downloadPricingBlocksSource,
		dafeiyuSpotlightSource,
		dafeiyuCampaignSource,
		zeaburAltPage,
		remoteSelfHostedPage,
		uuRemoteAltPage,
		migrateZeaburPage,
		deepseekHarnessPage,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadButtons.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadPricingBlocks.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/sections/DafeiyuSpotlightSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/components/DafeiyuCampaignBanner.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/zeabur-alternative/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/remote-self-hosted/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/uu-remote-alternative/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/migrate-from-zeabur/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/use-cases/deepseek-harness/page.tsx'), 'utf8'),
	]);

	assert.equal(
		downloadButtonsSource.includes('DropdownMenu'),
		false,
		'DownloadButtons must not hide macOS .dmg links inside a closed DropdownMenu portal',
	);
	assert.ok(
		appDetailPage.includes('export const revalidate = 300;') &&
			appDetailPage.includes('isCircuitBrokenTemplateSlug(') &&
			appDetailPage.includes('buildDownloadsHrefForIntercept(') &&
			appDetailPage.includes('!isCircuitBroken && <RelatedAppsSection') &&
			appDetailPage.includes('<DesktopConversionCta'),
		'/products/app-store/[slug] must guard circuit-broken templates, hide RelatedAppsSection when broken, route downloads cleanly, and render DesktopConversionCta',
	);
	assert.equal(
		/\butm(?:Source|Medium)\b|utm_(?:source|medium)=/i.test(appDetailPage),
		false,
		'/products/app-store/[slug] must not hardcode utm_source/utm_medium',
	);

	const cleanedCopySources: Array<[string, string]> = [
		['DownloadContent.tsx', downloadContentSource],
		['DownloadPricingBlocks.tsx', downloadPricingBlocksSource],
		['DafeiyuSpotlightSection.tsx', dafeiyuSpotlightSource],
		['DafeiyuCampaignBanner.tsx', dafeiyuCampaignSource],
	];
	for (const [label, source] of cleanedCopySources) {
		assert.equal(/maibot/i.test(source), false, `${label} must not promote circuit-broken MaiBot template`);
	}

	const useCasePages: Array<[string, string]> = [
		['zeabur-alternative/page.tsx', zeaburAltPage],
		['remote-self-hosted/page.tsx', remoteSelfHostedPage],
		['uu-remote-alternative/page.tsx', uuRemoteAltPage],
		['migrate-from-zeabur/page.tsx', migrateZeaburPage],
		['deepseek-harness/page.tsx', deepseekHarnessPage],
	];
	for (const [label, source] of useCasePages) {
		assert.ok(source.includes('export const revalidate = 300;'), `${label} must declare 300s ISR revalidation`);
		assert.ok(source.includes('getDesktopDownloads()'), `${label} must resolve current desktop installer links`);
		assert.ok(
			source.includes('downloadsEnabled={appDownloadsEnabled}'),
			`${label} must honor downloads feature flag`,
		);
	}
});

test('Vibe Game routes stay wired while its navbar entry is hidden and Skills precedes Products', async () => {
	const configSource = await fs.readFile(path.join(repoRoot, 'libs/config.tsx'), 'utf8');
	assert.equal(configSource.includes("textI18nKey: t('components.navbar.links.vibegame')"), false);
	assert.equal(configSource.includes("href: '/vibegame'"), false);
	const skillsIndex = configSource.indexOf("textI18nKey: t('components.navbar.links.skills')");
	const productsIndex = configSource.indexOf("textI18nKey: t('components.navbar.links.products')");
	assert.ok(skillsIndex >= 0 && productsIndex > skillsIndex, 'Skills must precede Products in the navbar');

	const zhMessages = JSON.parse(await fs.readFile(path.join(repoRoot, 'libs/i18n/messages/zh.json'), 'utf8')) as {
		components: { navbar: { links: Record<string, string> } };
	};
	const enMessages = JSON.parse(await fs.readFile(path.join(repoRoot, 'libs/i18n/messages/en.json'), 'utf8')) as {
		components: { navbar: { links: Record<string, string> } };
	};
	assert.equal(zhMessages.components.navbar.links['vibegame'], '游戏大赛');
	assert.equal(enMessages.components.navbar.links['vibegame'], 'Vibe Game Contest');

	const sitemap = buildSitemapEntries({
		siteUrl: SITE_URL,
		docsPages: [],
		blogPosts: [],
		appStoreTemplates: [],
	});
	assert.equal(
		sitemap.some((entry) => entry.url === `${SITE_URL}/vibegame`),
		true,
	);

	const proxySource = await fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8');
	assert.equal(proxySource.includes('vibegame-mock/'), false);
	assert.ok(proxySource.includes('createVibegameKillSwitchResponse(request.nextUrl.pathname)'));
	assert.ok(proxySource.includes("'/api/vibegame/:path*'"));
});

async function collectDocRoutesCaseSensitive(dir: string, prefix = ''): Promise<Set<string>> {
	const routes = new Set<string>();
	const entries = await fs.readdir(dir, { withFileTypes: true });
	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			const nested = await collectDocRoutesCaseSensitive(fullPath, `${prefix}/${entry.name}`);
			for (const route of nested) {
				routes.add(route);
			}
			continue;
		}
		if (!entry.name.endsWith('.zh.mdx')) continue;
		const base = entry.name.slice(0, -'.zh.mdx'.length);
		if (base === 'index') {
			routes.add(prefix === '' ? '/docs' : `/docs${prefix}`);
		} else {
			routes.add(`/docs${prefix}/${base}`);
		}
	}
	return routes;
}

test('exact legacy 301 allowlist maps every target to real docs/templates with zero wildcards, loops, or chains', async () => {
	const [docRoutes, appTemplateEntries, nextConfigSource, proxySource] = await Promise.all([
		collectDocRoutesCaseSensitive(path.join(repoRoot, 'content/docs')),
		fs.readdir(path.join(repoRoot, 'content/appstore/templates')),
		fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'proxy.ts'), 'utf8'),
	]);
	const appTemplateSlugs = new Set(
		appTemplateEntries.filter((name) => name.endsWith('.md')).map((name) => name.slice(0, -'.md'.length)),
	);

	const allAllowlistRules = [...LEGACY_EXACT_REDIRECTS, ...CASE_SENSITIVE_CANONICAL_REDIRECTS];
	assert.ok(allAllowlistRules.length > 50, 'Expected exact legacy redirect allowlist to cover moved docs and routes');

	for (const { source, destination } of allAllowlistRules) {
		assert.equal(
			source.includes('*') || source.includes(':') || destination.includes('*') || destination.includes(':'),
			false,
			`Allowlist rule must be exact without wildcards: ${source} -> ${destination}`,
		);
		assert.notEqual(source, '/blog/what-is-sealos', 'Must not shadow live /blog/what-is-sealos article');
		assert.notEqual(source, '/downloads', 'Must not shadow live standalone /downloads page');
		if (destination === '/docs' || destination.startsWith('/docs/')) {
			assert.ok(
				docRoutes.has(destination),
				`Docs redirect target must match an existing .zh.mdx route with exact casing: ${source} -> ${destination}`,
			);
		}
		if (destination.startsWith('/products/app-store/')) {
			const slug = destination.slice('/products/app-store/'.length);
			assert.ok(
				appTemplateSlugs.has(slug),
				`App-store redirect target must match an existing template slug: ${source} -> ${destination}`,
			);
		}
	}

	const nextConfigExpanded = [
		...buildLocaleExpandedRedirects(LEGACY_EXACT_REDIRECTS),
		...buildLocalePrefixedOnlyRedirects(CASE_SENSITIVE_CANONICAL_REDIRECTS),
	];
	const seenLowerSources = new Set<string>();
	for (const { source, destination, statusCode } of nextConfigExpanded) {
		assert.equal(statusCode, 301);
		assert.notEqual(
			source.toLowerCase(),
			destination.toLowerCase(),
			`next.config.ts redirect must not case-insensitively self-loop: ${source} -> ${destination}`,
		);
		const lowerSource = source.toLowerCase();
		assert.equal(
			seenLowerSources.has(lowerSource),
			false,
			`Duplicate redirect source (case-insensitive): ${source}`,
		);
		seenLowerSources.add(lowerSource);
	}

	// Zero multi-hop chains within the allowlist
	const exactSourceSet = new Set(allAllowlistRules.map((rule) => rule.source));
	for (const { source, destination } of allAllowlistRules) {
		assert.equal(
			exactSourceSet.has(destination),
			false,
			`Redirect destination must not chain into another redirect source: ${source} -> ${destination}`,
		);
	}

	// Spot-check priority P0 & high-traffic single-hop mappings across bare, /zh, /en
	const expandedBySource = new Map(nextConfigExpanded.map((r) => [r.source, r.destination]));
	const expectedMappings: Array<[string, string]> = [
		['/docs/overview/about-sealos', '/docs'],
		['/zh/docs/overview/about-sealos', '/docs'],
		['/en/docs/overview/about-sealos', '/docs'],
		['/docs/5.0.0', '/docs'],
		['/docs/5.0.0/Intro', '/docs'],
		['/zh/docs/5.0.0/Intro', '/docs'],
		['/docs/quick-start/use-database', '/docs/guides/databases'],
		['/en/docs/quick-start/use-database', '/docs/guides/databases'],
		['/docs/overview/what-is-sealos', '/blog/what-is-sealos'],
		['/docs/k8s/quick-start/deploy-kubernetes', '/docs/advanced/k8s/getting-started/deploy-kubernetes'],
		['/docs/k8s/reference/sealos/commands/add', '/docs/advanced/k8s/command-reference/sealos-cli/commands/add'],
		[
			'/docs/k8s/advanced-guide/image-build-standardized',
			'/docs/advanced/k8s/cluster-image/image-build-standardized',
		],
		['/docs/self-hosting/install', '/docs/advanced/self-hosting/install'],
		['/docs/self-hosting/faq', '/docs/advanced/self-hosting/faq'],
		['/docs/system-design/billing-system', '/docs/advanced/system-design/billing-system'],
		['/blog/how-to-deploy-and-configure-flarum-using-docker', '/products/app-store/flarum'],
		['/docker', '/docs/getting-started/deploy-docker-image'],
		['/price', '/pricing/payg'],
		['/case', '/showcase'],
		['/docs/guides/fundamentals/create-a-project', '/docs/guides/devbox'],
		['/docs/guides/fundamentals/release', '/docs/guides/devbox'],
		['/docs/guides/app-launchpad/add-a-domain', '/docs/guides/app-management'],
		['/docs/guides/applaunchpad/add-domain', '/docs/guides/app-management'],
		['/docs/5.0.0/user-guide/app-launchpad/add-domain', '/docs/guides/app-management'],
		[
			'/docs/self-hosting/lifecycle-management/quick-start/deploy-kubernetes-cluster',
			'/docs/advanced/k8s/getting-started/deploy-kubernetes',
		],
		[
			'/docs/advanced/self-hosting/lifecycle-management/advanced-guide/image-build-standardized',
			'/docs/advanced/k8s/cluster-image/image-build-standardized',
		],
		[
			'/en/docs/5.0.0/developer-guide/lifecycle-management/reference/sealos/commands/exec',
			'/docs/advanced/k8s/command-reference/sealos-cli/commands/exec',
		],
		['/en/docs/5.0.0/user-guide/ai-proxy', '/docs/guides/ai-proxy'],
		['/en/docs/advanced/k8s/qa', '/docs/advanced/k8s/QA'],
		['/zh/docs/private-cloud/operations/installation-failed', '/docs/private-cloud/operations/Installation-failed'],
	];
	for (const [source, destination] of expectedMappings) {
		assert.equal(expandedBySource.get(source), destination, `Expected single-hop 301 ${source} -> ${destination}`);
	}
	assert.equal(expandedBySource.has('/release'), false, 'Root /release must not be hijacked by fundamentals docs');
	assert.equal(
		expandedBySource.has('/create-a-project'),
		false,
		'Root /create-a-project must not be hijacked by fundamentals docs',
	);

	// Bare case-only doc routes must stay out of next.config.ts and resolve case-sensitively in proxy.ts
	for (const { source, destination } of CASE_SENSITIVE_CANONICAL_REDIRECTS) {
		assert.equal(
			expandedBySource.has(source),
			false,
			`Case-only bare path ${source} must not be placed in case-insensitive next.config.ts redirects`,
		);
		assert.equal(resolveCaseSensitiveCanonicalRedirect(source), destination);
		assert.equal(resolveCaseSensitiveCanonicalRedirect(destination), null);
	}

	const expandedCallIdx = nextConfigSource.indexOf('buildLocaleExpandedRedirects(LEGACY_EXACT_REDIRECTS)');
	const prefixedCallIdx = nextConfigSource.indexOf(
		'buildLocalePrefixedOnlyRedirects(CASE_SENSITIVE_CANONICAL_REDIRECTS)',
	);
	const enCatchAllIdx = nextConfigSource.indexOf("source: '/en/:path*'");
	assert.ok(
		expandedCallIdx !== -1 &&
			prefixedCallIdx !== -1 &&
			expandedCallIdx < enCatchAllIdx &&
			prefixedCallIdx < enCatchAllIdx,
		'Exact legacy redirects must be registered before /en/:path* in next.config.ts',
	);

	const canonicalCheckIdx = proxySource.indexOf('resolveCaseSensitiveCanonicalRedirect(');
	const zhStripIdx = proxySource.indexOf("pathname.startsWith('/zh/')");
	assert.ok(
		canonicalCheckIdx !== -1 && canonicalCheckIdx < zhStripIdx,
		'proxy.ts must apply case-sensitive canonical doc redirects before /zh/ stripping',
	);
});

test('desktop release manifest parser extracts version, releaseDate, size, and SHA-512 without fabricating missing fields', async () => {
	registerTsxTestHooks();
	const { parseManifestReleaseInfo, parseReleaseNotesMarkdown, formatInstallerFileSize, formatReleaseDateZh } =
		await import('../utils/desktop-downloads.ts');

	const macManifest = [
		'version: 0.10.12',
		'files:',
		'  - url: releases/0.10.12/Sealos-0.10.12-mac-arm64.zip',
		'    sha512: kE4tvW3eTkN7Q5OkF/c2TXR1AoIta3Uyfgvh0ObcFNlSxnYVbK/bCjttlv2Amjw7YLnxKCvvs9X+0lFRJxg9yQ==',
		'    size: 185184517',
		'  - url: releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
		'    sha512: 2T6DkLeXntU+ULSJaxzLPkezmT0GEa9eqN4rpKBxrX0IluRz8RAe4KHsXqiOSVFv60fIvjEMgQ/XWCfwUgb7hw==',
		'    size: 186207869',
		'  - url: releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
		'    sha512: +OEen8X7wTf7ZXc7IN/TNU7dnJ4RCLYMM+wBW+17KYArzStMWHEEEfY45cNzzCly6h/RoKS48F0BYJJuMva62A==',
		'    size: 196966994',
		'releaseDate: 2026-12-10T00:15:07+08:00',
		'releaseNotes: >-',
		'  - url: releases/9.9.9/fake-in-notes.dmg',
	].join('\n');

	const parsed = parseManifestReleaseInfo(macManifest);
	assert.equal(parsed.version, '0.10.12');
	assert.equal(parsed.releaseDate, '2026-12-10T00:15:07+08:00');
	assert.equal(
		parsed.downloads.macArm64,
		'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
	);
	assert.equal(
		parsed.downloads.macX64,
		'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
	);
	assert.equal(
		parsed.assets.macArm64?.sha512,
		'2T6DkLeXntU+ULSJaxzLPkezmT0GEa9eqN4rpKBxrX0IluRz8RAe4KHsXqiOSVFv60fIvjEMgQ/XWCfwUgb7hw==',
	);
	assert.equal(parsed.assets.macArm64?.size, 186207869);
	assert.equal(formatInstallerFileSize(parsed.assets.macArm64?.size), '177.6 MB');
	assert.equal(formatReleaseDateZh(parsed.releaseDate), '2026-12-10');

	const emptyParsed = parseManifestReleaseInfo('');
	assert.deepEqual(emptyParsed.downloads, {});
	assert.deepEqual(emptyParsed.assets, {});
	assert.equal(emptyParsed.version, undefined);
	assert.equal(emptyParsed.releaseDate, undefined);
	assert.equal(formatInstallerFileSize(undefined), undefined);
	assert.equal(formatReleaseDateZh('not-a-date'), undefined);

	const notes = parseReleaseNotesMarkdown(
		[
			'# Sealos 0.10.12',
			'',
			'### 账号与集群凭据',
			'- 适配 1 小时短效会话 kubeconfig：自动静默续期。',
			'  切换 Workspace 时优先采用最新凭据。',
			'',
			'### 修复',
			'- 补齐 `api.<可用区域名>:443` 外部网关归一化。',
		].join('\n'),
	);
	assert.deepEqual(notes, {
		title: 'Sealos 0.10.12',
		sections: [
			{
				heading: '账号与集群凭据',
				items: ['适配 1 小时短效会话 kubeconfig：自动静默续期。切换 Workspace 时优先采用最新凭据。'],
			},
			{
				heading: '修复',
				items: ['补齐 `api.<可用区域名>:443` 外部网关归一化。'],
			},
		],
	});
	assert.equal(parseReleaseNotesMarkdown('   '), undefined);
});

test('standalone /downloads page satisfies SSR, canonical, hreflang, JSON-LD, sitemap, and copy gates', async () => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	try {
		const [
			{ buildDownloadsJsonLd, DOWNLOADS_CANONICAL_URL, DOWNLOADS_FAQS, DOWNLOADS_META },
			{ buildSitemapEntries, renderSitemapUrlsetXml },
			{ DownloadsPlatformCards },
		] = await Promise.all([
			import('./downloads.ts'),
			import('./sitemap.ts'),
			import('../../app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx'),
		]);

		const [pageSource, cardsSource, nextConfigSource] = await Promise.all([
			fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/page.tsx'), 'utf8'),
			fs.readFile(
				path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx'),
				'utf8',
			),
			fs.readFile(path.join(repoRoot, 'next.config.ts'), 'utf8'),
		]);

		assert.ok(pageSource.includes('export const revalidate = 300;'), '/downloads must stay ISR-cacheable');
		assert.equal(pageSource.includes('searchParams'), false, '/downloads must not await searchParams on server');
		assert.equal(
			pageSource.includes('云操作系统') ||
				cardsSource.includes('云操作系统') ||
				DOWNLOADS_META.description.includes('云操作系统'),
			false,
			'/downloads copy must not use forbidden term 云操作系统',
		);
		const downloadsCopyText = [
			DOWNLOADS_META.title,
			DOWNLOADS_META.description,
			DOWNLOADS_META.h1,
			DOWNLOADS_META.lead,
			...DOWNLOADS_FAQS.flatMap((faq) => [faq.question, faq.answer]),
		].join('\n');
		assert.equal(
			/Desktop|桌面端|桌面版/i.test(downloadsCopyText),
			false,
			'/downloads user-facing metadata and FAQ copy must not emphasize Desktop/桌面端',
		);
		assert.equal(DOWNLOADS_META.h1, '下载 Sealos', '/downloads H1 must simply say 下载 Sealos');
		const generatedSitemapXml = renderSitemapUrlsetXml(
			buildSitemapEntries({
				siteUrl: SITE_URL,
				docsPages: [],
				blogPosts: [],
				appStoreTemplates: [],
			}),
		);
		assert.ok(
			generatedSitemapXml.includes('<loc>https://sealos.cn/downloads</loc>'),
			'STATIC_SITEMAP_ROUTES must emit /downloads in sitemap XML',
		);

		// All 7 non-/zh/downloads redirect variants must point single-hop to /downloads in next.config.ts
		// (/zh/downloads -> /downloads is handled by proxy.ts so next-intl internal rewrite /downloads -> /zh/downloads never loops)
		assert.equal(
			nextConfigSource.includes("source: '/zh/downloads'"),
			false,
			'/zh/downloads must stay out of next.config.ts to avoid next-intl rewrite loop',
		);
		for (const source of [
			'/en/downloads',
			'/download',
			'/zh/download',
			'/en/download',
			'/desktop',
			'/zh/desktop',
			'/en/desktop',
		]) {
			const pattern = new RegExp(
				`source:\\s*'${source.replace('/', '\\/')}'\\s*,\\s*destination:\\s*'\\/downloads'\\s*,\\s*statusCode:\\s*301`,
			);
			assert.ok(
				pattern.test(nextConfigSource),
				`Expected single-hop 301 ${source} -> /downloads in next.config.ts`,
			);
		}

		const jsonLdWithRelease = buildDownloadsJsonLd({ version: '0.10.12', releaseDate: '2026-12-10' });
		const softwareNode = jsonLdWithRelease['@graph'].find(
			(item) => (item as { '@type'?: string })['@type'] === 'SoftwareApplication',
		) as Record<string, unknown> | undefined;
		const faqNode = jsonLdWithRelease['@graph'].find(
			(item) => (item as { '@type'?: string })['@type'] === 'FAQPage',
		) as { mainEntity?: unknown[] } | undefined;
		assert.equal(softwareNode?.['url'], DOWNLOADS_CANONICAL_URL);
		assert.equal(softwareNode?.['name'], 'Sealos');
		assert.equal(softwareNode?.['softwareVersion'], '0.10.12');
		assert.equal(softwareNode?.['datePublished'], '2026-12-10');
		assert.equal(faqNode?.mainEntity?.length, DOWNLOADS_FAQS.length);

		const jsonLdWithoutRelease = buildDownloadsJsonLd({});
		const bareSoftwareNode = jsonLdWithoutRelease['@graph'].find(
			(item) => (item as { '@type'?: string })['@type'] === 'SoftwareApplication',
		) as Record<string, unknown> | undefined;
		assert.equal(
			'softwareVersion' in (bareSoftwareNode ?? {}),
			false,
			'Must not fabricate softwareVersion when absent',
		);

		assert.equal(DOWNLOADS_FAQS.length, 4, '/downloads must keep the 4 streamlined FAQs');
		assert.equal(
			DOWNLOADS_FAQS.some((faq) => /无法验证|安全提醒/.test(faq.question)),
			false,
			'Removed security-warning FAQ must stay deleted',
		);
		assert.equal(
			DOWNLOADS_FAQS.find((faq) => faq.question.includes('Linux'))?.answer,
			'暂不支持，目前仅提供 macOS（Apple 芯片 / Intel）与 Windows（64 位）版本。',
			'Linux FAQ answer must directly state not supported yet without extra tangents',
		);
		assert.ok(pageSource.includes('<HeroDemo />'), '/downloads must reuse homepage HeroDemo interactive animation');

		const html = renderToStaticMarkup(
			React.createElement(DownloadsPlatformCards, {
				enabled: true,
				h1: DOWNLOADS_META.h1,
				lead: DOWNLOADS_META.lead,
				preview: React.createElement('div', { 'data-testid': 'hero-demo-slot' }),
				releaseInfo: {
					version: '0.10.12',
					releaseDate: '2026-12-10T00:15:07+08:00',
					downloads: {
						macArm64:
							'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
						macX64: 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
						windows:
							'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-win-x64.exe',
					},
					assets: {
						macArm64: {
							key: 'macArm64',
							url: 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
							fileName: 'Sealos-0.10.12-mac-arm64.dmg',
							sha512: '2T6DkLeXntU+ULSJaxzLPkezmT0GEa9eqN4rpKBxrX0IluRz8RAe4KHsXqiOSVFv60fIvjEMgQ/XWCfwUgb7hw==',
							size: 186207869,
						},
						macX64: {
							key: 'macX64',
							url: 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
							fileName: 'Sealos-0.10.12-mac-x64.dmg',
						},
						windows: {
							key: 'windows',
							url: 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-win-x64.exe',
							fileName: 'Sealos-0.10.12-win-x64.exe',
						},
					},
				},
			}),
		);
		assert.ok(html.includes('Sealos-0.10.12-mac-arm64.dmg'), 'SSR must include macOS Apple Silicon .dmg link');
		assert.ok(html.includes('Sealos-0.10.12-mac-x64.dmg'), 'SSR must include macOS Intel .dmg link');
		assert.ok(html.includes('Sealos-0.10.12-win-x64.exe'), 'SSR must include Windows .exe link');
		assert.ok(html.includes('data-desktop-download=""'), 'SSR links must carry data-desktop-download for handoff');
		assert.ok(html.includes('data-track-label="downloads_card_mac_arm64"'), 'SSR links must carry track labels');
		assert.ok(
			html.includes('data-track-label="downloads_card_mac_x64"'),
			'SSR secondary links must include Intel Mac',
		);
		assert.ok(
			html.includes('data-track-label="downloads_card_windows"'),
			'SSR secondary links must include Windows',
		);
		assert.ok(
			html.includes('aria-controls="downloads-version-matrix"') && html.includes('全部安装包'),
			'Sealos-native /downloads must include collapsible unified release matrix',
		);
		assert.ok(
			html.includes('首次下载登录并完成实名，赠') && html.includes('¥10') && html.includes('余额'),
			'Hero welcome credit line must clearly state download, login, real-name, and ¥10 balance',
		);
		assert.equal(
			/Sealos Desktop|桌面端|桌面版/i.test(html),
			false,
			'Rendered downloads component must not mention Sealos Desktop/桌面端',
		);
		assert.equal(
			/cloud\.sealos\.run|Start in web|网页端|网页版/i.test(`${html}\n${pageSource}\n${cardsSource}`),
			false,
			'/downloads page must not expose any web console entry',
		);
		assert.equal(html.includes('177.6 MB'), false, '/downloads must not render installer file sizes');
		assert.ok(pageSource.includes("id='changelog'"), '/downloads must include official changelog section');
		assert.ok(pageSource.includes("href='/changelog'"), '/downloads changelog must link internally to /changelog');
		assert.equal(
			pageSource.includes('github.com/sealox/sealox-releases'),
			false,
			'/downloads must not redirect release notes out to GitHub',
		);
		assert.ok(
			html.includes('2T6DkLeXntU+ULSJaxzLPkezmT0GEa9eqN4rpKBxrX0IluRz8RAe4KHsXqiOSVFv60fIvjEMgQ/XWCfwUgb7hw=='),
		);
	} finally {
		tsxHooks.deregister();
	}
});

test('DownloadContent and Dafeiyu spoke navigation cards contain zero NapCat deployment endorsements, MaiBot promos, or Sealos Desktop wording', async (t) => {
	const tsxHooks = registerTsxTestHooks();
	t.after(() => tsxHooks.deregister());

	const [
		{ GEO_DEFINITION_BLOCK, SPOKE_ARTICLES },
		downloadContentSource,
		consoleLinksSource,
		llmsSource,
		changelogViewSource,
	] = await Promise.all([
		import('./deepseek-harness.ts'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/utils/console-links.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/seo/llms.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/changelog/components/ChangelogPageView.tsx'), 'utf8'),
	]);

	assert.equal(/napcat/i.test(downloadContentSource), false, 'DownloadContent.tsx must not endorse defunct NapCat');
	assert.equal(
		/Sealos Desktop|桌面端|桌面版/i.test(downloadContentSource),
		false,
		'DownloadContent.tsx visible copy must not emphasize Sealos Desktop/桌面端',
	);
	assert.equal(
		/Sealos Desktop|桌面端|桌面版|MaiBot/i.test(llmsSource),
		false,
		'llms.ts must not emphasize Sealos Desktop/桌面端 or promote circuit-broken MaiBot',
	);
	assert.equal(
		/<main\b/i.test(changelogViewSource),
		false,
		'ChangelogPageView must not nest a duplicate <main> inside (landing)/layout.tsx',
	);

	const spoke2 = SPOKE_ARTICLES.find((item) => item.slug === 'deploy-deepseek-qq-bot-astrbot-napcat');
	assert.ok(spoke2, 'Spoke 2 must keep its canonical slug/URL to avoid broken links');
	assert.equal(spoke2.url, '/blog/deploy-deepseek-qq-bot-astrbot-napcat');

	const visibleSpokeText = [
		GEO_DEFINITION_BLOCK,
		...SPOKE_ARTICLES.flatMap((article) => [
			article.stage,
			article.shortLabel,
			article.title,
			article.seoTitle,
			article.summary,
			...article.keywords,
		]),
	].join('\n');

	assert.equal(/Sealos Desktop/i.test(visibleSpokeText), false, 'Dafeiyu cards must not say Sealos Desktop');
	assert.equal(/MaiBot/i.test(visibleSpokeText), false, 'Dafeiyu cards must not promote circuit-broken MaiBot');
	assert.equal(
		/部署\s*AstrBot\s*\+\s*NapCat|追加\s*NapCat|NapCat\s*接\s*QQ|NapCat\s*联通/i.test(visibleSpokeText),
		false,
		'Dafeiyu cards must not promote deploying defunct NapCat',
	);
	assert.equal(
		/Sealos Desktop|桌面端|桌面版|桌面客户端|体验金/i.test(consoleLinksSource),
		false,
		'console-links.ts visible summaries must not emphasize Sealos Desktop/桌面端 or 体验金',
	);

	const [
		dafeiyuBannerSource,
		blogWidgetsSource,
		blogPostPageSource,
		blogIndexBannerSource,
		zhMessagesSource,
		enMessagesSource,
	] = await Promise.all([
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/DafeiyuClusterBanner.tsx'),
			'utf8',
		),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/BlogConversionWidgets.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/sections/CTABannerSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/zh.json'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/en.json'), 'utf8'),
	]);

	for (const [label, source] of [
		['DafeiyuClusterBanner.tsx', dafeiyuBannerSource],
		['BlogConversionWidgets.tsx', blogWidgetsSource],
		['blog/[slug]/page.tsx', blogPostPageSource],
		['blog/sections/CTABannerSection.tsx', blogIndexBannerSource],
		['libs/i18n/messages/zh.json', zhMessagesSource],
		['libs/i18n/messages/en.json', enMessagesSource],
	] as const) {
		assert.equal(
			/Sealos Desktop|桌面端|桌面版|桌面客户端|体验金/i.test(source),
			false,
			`${label} (#122) must not render legacy Sealos Desktop/桌面端 or 体验金 wording`,
		);
	}
});

test('Fast Pack 1A (#109/#111/#120) enforces homepage hero dual download buttons, app-store dual-path sealos://, and blog lg+ sidebar + mobile sticky bar', async (t) => {
	const sampleDownloads = {
		macArm64: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
		macX64: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
		windows: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-win-x64.exe',
	};

	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const legacyCopyPattern = /Sealos Desktop|Desktop Agent|桌面端|桌面版|桌面客户端|体验金/i;

	// 1. Homepage Hero keeps the original Mac/Windows dual buttons and no Web Console CTA.
	const { DownloadButtons } = await import('../../app/[locale]/(landing)/downloads/components/DownloadButtons.tsx');
	const heroCtaHtml = renderToStaticMarkup(
		React.createElement(DownloadButtons, {
			downloads: sampleDownloads,
			enabled: true,
			showReward: true,
			trackLabelPrefix: 'download_btn',
		}),
	);
	const heroCtaPlainText = heroCtaHtml.replace(/<[^>]+>/g, '');
	assert.ok(
		heroCtaHtml.includes('Mac 版下载') && heroCtaHtml.includes('Windows 版下载'),
		'Homepage Hero must render the original Mac and Windows download buttons',
	);
	assert.ok(
		heroCtaPlainText.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'Homepage Hero must display unified ¥10 balance reward copy',
	);
	assert.equal(heroCtaHtml.includes('网页登录'), false, 'Homepage Hero must not render a Web Console CTA');
	assert.equal(
		heroCtaHtml.includes('data-web-intercept="bypass"'),
		false,
		'Homepage Hero must not bypass the Web Console intercept',
	);
	for (const url of Object.values(sampleDownloads)) {
		assert.ok(heroCtaHtml.includes(`href="${url}"`), `Homepage Hero SSR must expose ${url}`);
	}
	assert.ok(heroCtaHtml.includes('data-desktop-download=""'), 'Homepage Hero must mark direct downloads');
	assert.equal(legacyCopyPattern.test(heroCtaHtml), false, 'Homepage Hero must contain zero legacy copy');
	assert.ok(
		heroCtaHtml.includes('在电脑上下载 Sealos') && heroCtaHtml.includes('href="/downloads?from=%2F"'),
		'Homepage Hero must render a mobile-only computer download guide with source attribution',
	);
	assert.ok(
		heroCtaHtml.includes('data-download-device="other"'),
		'Homepage Hero must expose the detected download device state for responsive control rendering',
	);
	const downloadContentCss = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.module.css'),
		'utf8',
	);
	assert.doesNotMatch(
		downloadContentCss,
		/\.page\s+a\s*\{[^}]*color:/u,
		'Homepage anchor reset must not override Tailwind text color utilities such as text-white',
	);
	assert.doesNotMatch(
		downloadContentCss,
		/\.downloadButtons\s*\{[^}]*display:/u,
		'Download button layout class must not override device-based hidden/flex display utilities',
	);
	const responsiveDownloadButtonsSource = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadButtons.tsx'),
		'utf8',
	);
	assert.ok(
		responsiveDownloadButtonsSource.includes("cn(styles['downloadButtons'], isMobile ? 'hidden' : 'flex')") &&
			responsiveDownloadButtonsSource.includes("cn(styles['downloadButtons'], 'flex')"),
		'Both download button branches must keep the capsule style class while controlling display separately',
	);
	assert.equal(
		responsiveDownloadButtonsSource.includes("cn(styles['downloadButtons'], 'hidden lg:flex')"),
		false,
		'Responsive desktop controls must not combine an unlayered display:flex class with hidden',
	);
	assert.ok(
		responsiveDownloadButtonsSource.includes('detectInterceptDeviceKind(') &&
			responsiveDownloadButtonsSource.includes('data-download-device={clientDevice}'),
		'Homepage download controls must switch by detected device instead of viewport width alone',
	);
	assert.equal(
		responsiveDownloadButtonsSource.includes('lg:hidden'),
		false,
		'Mobile download guide must not rely on viewport width alone',
	);

	const downloadsHeroCtaHtml = renderToStaticMarkup(
		React.createElement(DownloadButtons, {
			downloads: sampleDownloads,
			enabled: true,
			showReward: true,
			trackLabelPrefix: 'downloads_hero',
		}),
	);
	assert.ok(
		downloadsHeroCtaHtml.includes('data-track-label="downloads_hero_mac_arm64"') &&
			downloadsHeroCtaHtml.includes('data-track-label="downloads_hero_mac_x64"') &&
			downloadsHeroCtaHtml.includes('data-track-label="downloads_hero_windows"'),
		'DownloadButtons must preserve /downloads hero analytics labels through trackLabelPrefix',
	);

	const [
		homePageSource,
		homeBannerSource,
		downloadButtonsSource,
		downloadPricingSource,
		workflowDiagramSource,
		downloadConfigSource,
		appHeroSource,
		appSidebarSource,
		appPageSource,
		blogPageSource,
		blogWidgetsSource,
		dafeiyuBannerSource,
		zhMessagesRaw,
		enMessagesRaw,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/components/DafeiyuCampaignBanner.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadButtons.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadPricingBlocks.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/WorkflowDiagram.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/utils/download.config.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailHero.tsx'),
			'utf8',
		),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailSidebar.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/BlogConversionWidgets.tsx'),
			'utf8',
		),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/DafeiyuClusterBanner.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/zh.json'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/i18n/messages/en.json'), 'utf8'),
	]);
	assert.ok(
		downloadButtonsSource.includes("cn(styles['downloadButtons'], isMobile ? 'hidden' : 'flex')") &&
			downloadButtonsSource.includes("className={isMobile ? 'hidden' : 'block'}") &&
			downloadButtonsSource.includes('data-download-device={clientDevice}'),
		'Both enabled and unavailable direct-download branches must remain desktop-only while keeping SSR links',
	);

	for (const [label, source] of [
		['(home)/page.tsx', homePageSource],
		['DafeiyuCampaignBanner.tsx', homeBannerSource],
		['DownloadButtons.tsx', downloadButtonsSource],
		['DownloadPricingBlocks.tsx', downloadPricingSource],
		['WorkflowDiagram.tsx', workflowDiagramSource],
		['download.config.tsx', downloadConfigSource],
		['AppDetailHero.tsx', appHeroSource],
		['AppDetailSidebar.tsx', appSidebarSource],
		['app-store/[slug]/page.tsx', appPageSource],
	] as const) {
		assert.equal(legacyCopyPattern.test(source), false, `${label} must contain zero legacy Desktop/体验金 copy`);
	}

	assert.equal(JSON.parse(zhMessagesRaw).components.navbar.buttons.webConsole, '网页登录');
	assert.equal(JSON.parse(enMessagesRaw).components.navbar.buttons.webConsole, '网页登录');

	// 2. App Store 346 template pages explicit dual-path sealos:// + zero silent fallback
	for (const [label, source] of [
		['AppDetailHero.tsx', appHeroSource],
		['AppDetailSidebar.tsx', appSidebarSource],
		['BlogConversionWidgets.tsx', blogWidgetsSource],
		['DafeiyuClusterBanner.tsx', dafeiyuBannerSource],
	] as const) {
		assert.equal(
			/\bsetTimeout\b|window\.location/.test(source),
			false,
			`${label} must not implement silent timer/blur fallback redirects`,
		);
	}
	assert.equal(
		appHeroSource.includes("href='#guide'") ||
			appHeroSource.includes('template.github') ||
			appHeroSource.includes('template.website') ||
			appHeroSource.includes('template.youtube') ||
			appHeroSource.includes('不自动扣费'),
		false,
		'AppDetailHero must not duplicate sidebar app links or the no-auto-charge note',
	);

	const { AppDetailHero } = await import(
		'../../app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailHero.tsx'
	);
	const { AppDetailSidebar } = await import(
		'../../app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailSidebar.tsx'
	);
	const { DesktopConversionCta } = await import('../components/DesktopConversionCta.tsx');
	const { buildSealosTemplateDeeplink, buildDownloadsHrefForIntercept } = await import('../utils/sealos-deeplink.ts');

	const difyTemplate = {
		slug: 'dify',
		templateName: 'dify',
		title: 'Dify',
		description: '开源 LLM 应用开发平台',
		category: 'ai' as const,
		categories: ['ai' as const],
		thumbnail: '/images/appstore/default.svg',
		stars: 90000,
		starsText: '90k',
		forksText: '12k',
		licenseText: 'Apache-2.0',
		inputs: [],
		tags: ['AI'],
	};
	const difyDeeplink = buildSealosTemplateDeeplink('dify');
	const difyDownloadsHref = buildDownloadsHrefForIntercept('/products/app-store/dify', 'dify');
	assert.equal(difyDeeplink, 'sealos://template/deploy?name=dify');

	const difyHeroHtml = renderToStaticMarkup(
		React.createElement(AppDetailHero, {
			template: difyTemplate,
			isCircuitBroken: false,
		}),
	);
	const difySidebarHtml = renderToStaticMarkup(
		React.createElement(AppDetailSidebar, {
			template: difyTemplate,
			isCircuitBroken: false,
		}),
	);
	const difyBottomHtml = renderToStaticMarkup(
		React.createElement(DesktopConversionCta, {
			ariaLabel: '使用 Sealos 部署 Dify',
			title: '下载 Sealos 部署 Dify',
			description: '下载并登录 Sealos 后即可一键部署',
			templateSlug: 'dify',
			deeplinkHref: difyDeeplink,
			deeplinkButtonText: '已安装？直接打开 Dify 部署页',
			downloadsHref: difyDownloadsHref,
			appStoreTrackLabel: 'appstore_detail_bottom_browse',
			appStoreButtonText: '浏览全部应用商店模板',
		}),
	);
	for (const html of [difyHeroHtml, difySidebarHtml, difyBottomHtml]) {
		assert.ok(
			html.includes('href="sealos://template/deploy?name=dify"') && html.includes('lg:inline-flex'),
			'App store detail CTA must expose desktop-only sealos://template/deploy secondary deep link',
		);
		assert.ok(
			html.includes('下载 Sealos') &&
				html.includes('from=%2Fproducts%2Fapp-store%2Fdify') &&
				html.includes('template=dify'),
			'App store detail CTA must expose primary /downloads path with template context',
		);
		assert.equal(
			html.includes('data-web-intercept="bypass"'),
			false,
			'App store detail CTA must not expose outside-modal intercept bypass links',
		);
		assert.equal(legacyCopyPattern.test(html), false, 'App store detail SSR must contain zero legacy copy');
	}

	const maibotTemplate = {
		...difyTemplate,
		slug: 'maibot',
		templateName: 'maibot',
		title: 'MaiBot',
		inputs: [
			{
				key: 'webui_password',
				label: 'WebUI 密码',
				description: 'WebUI 访问密码',
				type: 'string',
				required: true,
			},
		],
	};
	const maibotHeroHtml = renderToStaticMarkup(
		React.createElement(AppDetailHero, {
			template: maibotTemplate,
			isCircuitBroken: true,
		}),
	);
	assert.equal(
		maibotHeroHtml.includes('sealos://template/deploy'),
		false,
		'Circuit-broken template must never render sealos://template/deploy',
	);

	// Additive regression pins (WP1): SSR direct-installer chips on app-store detail Hero + Sidebar.
	const difyHeroWithDownloadsHtml = renderToStaticMarkup(
		React.createElement(AppDetailHero, {
			template: difyTemplate,
			isCircuitBroken: false,
			downloads: sampleDownloads,
			downloadsEnabled: true,
		}),
	);
	assert.ok(
		difyHeroWithDownloadsHtml.includes('data-desktop-download=""'),
		'AppDetailHero with downloads must mark direct installer anchors with data-desktop-download',
	);
	assert.ok(
		difyHeroWithDownloadsHtml.includes('hidden flex-wrap items-center gap-2 lg:flex'),
		'AppDetailHero installer links must remain SSR-visible but hidden below the desktop breakpoint',
	);
	for (const url of Object.values(sampleDownloads)) {
		assert.ok(
			difyHeroWithDownloadsHtml.includes(`href="${url}"`),
			`AppDetailHero with downloads must SSR-render direct installer link ${url}`,
		);
	}
	for (const trackLabel of [
		'appstore_hero_installer_mac_arm64',
		'appstore_hero_installer_mac_x64',
		'appstore_hero_installer_windows',
	]) {
		assert.ok(
			difyHeroWithDownloadsHtml.includes(`data-track-label="${trackLabel}"`),
			`AppDetailHero installer chips must expose ${trackLabel}`,
		);
	}
	for (const trackLabel of [
		'appstore_hero_installer_mac_arm64',
		'appstore_hero_installer_mac_x64',
		'appstore_hero_installer_windows',
	]) {
		const chipAnchor = difyHeroWithDownloadsHtml.match(new RegExp(`<a[^>]*data-track-label="${trackLabel}"[^>]*>`));
		assert.ok(
			chipAnchor?.[0].includes('data-template-slug="dify"'),
			`AppDetailHero installer chip ${trackLabel} must attribute data-template-slug for acquisition attribution`,
		);
	}
	assert.ok(
		difyHeroWithDownloadsHtml.includes('href="sealos://template/deploy?name=dify"') &&
			difyHeroWithDownloadsHtml.includes('lg:inline-flex'),
		'AppDetailHero with downloads must keep the desktop-only sealos:// template deeplink',
	);
	assert.ok(
		difyHeroWithDownloadsHtml.includes('from=%2Fproducts%2Fapp-store%2Fdify') &&
			difyHeroWithDownloadsHtml.includes('template=dify'),
		'AppDetailHero with downloads must keep the primary /downloads CTA with template context',
	);
	assert.equal(
		legacyCopyPattern.test(difyHeroWithDownloadsHtml),
		false,
		'AppDetailHero installer chips must contain zero legacy Desktop/体验金 copy',
	);

	const difySidebarWithDownloadsHtml = renderToStaticMarkup(
		React.createElement(AppDetailSidebar, {
			template: difyTemplate,
			isCircuitBroken: false,
			downloads: sampleDownloads,
			downloadsEnabled: true,
		}),
	);
	assert.ok(
		difySidebarWithDownloadsHtml.includes('data-desktop-download=""'),
		'AppDetailSidebar with downloads must mark direct installer anchors with data-desktop-download',
	);
	assert.ok(
		difySidebarWithDownloadsHtml.includes('hidden flex-wrap items-center gap-1.5 lg:flex'),
		'AppDetailSidebar installer links must remain SSR-visible but hidden below the desktop breakpoint',
	);
	for (const url of Object.values(sampleDownloads)) {
		assert.ok(
			difySidebarWithDownloadsHtml.includes(`href="${url}"`),
			`AppDetailSidebar with downloads must SSR-render direct installer link ${url}`,
		);
	}
	for (const trackLabel of [
		'appstore_sidebar_installer_mac_arm64',
		'appstore_sidebar_installer_mac_x64',
		'appstore_sidebar_installer_windows',
	]) {
		assert.ok(
			difySidebarWithDownloadsHtml.includes(`data-track-label="${trackLabel}"`),
			`AppDetailSidebar installer chips must expose ${trackLabel}`,
		);
	}
	for (const trackLabel of [
		'appstore_sidebar_installer_mac_arm64',
		'appstore_sidebar_installer_mac_x64',
		'appstore_sidebar_installer_windows',
	]) {
		const chipAnchor = difySidebarWithDownloadsHtml.match(
			new RegExp(`<a[^>]*data-track-label="${trackLabel}"[^>]*>`),
		);
		assert.ok(
			chipAnchor?.[0].includes('data-template-slug="dify"'),
			`AppDetailSidebar installer chip ${trackLabel} must attribute data-template-slug for acquisition attribution`,
		);
	}
	assert.equal(
		legacyCopyPattern.test(difySidebarWithDownloadsHtml),
		false,
		'AppDetailSidebar installer chips must contain zero legacy Desktop/体验金 copy',
	);

	const maibotHeroWithDownloadsHtml = renderToStaticMarkup(
		React.createElement(AppDetailHero, {
			template: maibotTemplate,
			isCircuitBroken: true,
			downloads: sampleDownloads,
			downloadsEnabled: true,
		}),
	);
	const maibotSidebarWithDownloadsHtml = renderToStaticMarkup(
		React.createElement(AppDetailSidebar, {
			template: maibotTemplate,
			isCircuitBroken: true,
			downloads: sampleDownloads,
			downloadsEnabled: true,
		}),
	);
	for (const html of [maibotHeroWithDownloadsHtml, maibotSidebarWithDownloadsHtml]) {
		assert.equal(
			html.includes('data-desktop-download'),
			false,
			'Circuit-broken template must never render direct installer chips',
		);
		assert.equal(html.includes('sealos://'), false, 'Circuit-broken template must never render sealos:// links');
	}

	// 3. Blog detail sticky sidebar visibility (lg+), mobile sticky bar (zero dead sealos://), and verified template deeplinks
	assert.equal(
		blogPageSource.includes('hidden pr-4 2xl:block'),
		false,
		'/blog/[slug]/page.tsx must not hide BlogSidebar below 2xl (1536px)',
	);
	assert.ok(
		blogPageSource.includes("className='hidden lg:block'") && blogPageSource.includes('lg:grid-cols-'),
		'/blog/[slug]/page.tsx must render BlogSidebar starting at lg (1024px+)',
	);
	assert.ok(
		blogPageSource.includes('<BlogMobileStickyBar'),
		'/blog/[slug]/page.tsx must render BlogMobileStickyBar for viewports below lg',
	);

	const { resolveBlogConversionTarget } = await import('../utils/console-links.ts');
	const { BlogTopActionBar, BlogSidebarConversionCard, BlogMobileStickyBar } = await import(
		'../../app/[locale]/(landing)/blog/[slug]/components/BlogConversionWidgets.tsx'
	);
	const { DafeiyuClusterBanner } = await import(
		'../../app/[locale]/(landing)/blog/[slug]/components/DafeiyuClusterBanner.tsx'
	);

	const matchedTarget = resolveBlogConversionTarget({
		slug: 'deploy-astrbot-guide',
		title: 'AstrBot 24 小时云端部署教程',
	});
	const genericTarget = resolveBlogConversionTarget({
		slug: 'kubernetes-networking-basics',
		title: 'Kubernetes 网络模型解析',
	});

	const matchedTopHtml = renderToStaticMarkup(
		React.createElement(BlogTopActionBar, {
			target: matchedTarget,
			sourcePath: '/blog/deploy-astrbot-guide',
		}),
	);
	const matchedSidebarHtml = renderToStaticMarkup(
		React.createElement(BlogSidebarConversionCard, {
			target: matchedTarget,
			sourcePath: '/blog/deploy-astrbot-guide',
		}),
	);
	assert.ok(
		matchedTopHtml.includes('data-blog-top-cta=""') &&
			matchedTopHtml.includes('lg:hidden') &&
			matchedTopHtml.includes('下载 Sealos') &&
			matchedTopHtml.includes('from=%2Fblog%2Fdeploy-astrbot-guide') &&
			matchedTopHtml.includes('template=astrbot'),
		'BlogTopActionBar must render mobile-only /downloads CTA with data-blog-top-cta sentinel',
	);
	assert.equal(
		matchedTopHtml.includes('sealos://') || matchedTopHtml.includes('data-desktop-download'),
		false,
		'BlogTopActionBar (mobile-only) must not emit sealos:// or inline installer anchors',
	);
	assert.ok(
		matchedSidebarHtml.includes('href="sealos://template/deploy?name=astrbot"') &&
			matchedSidebarHtml.includes('lg:inline-flex'),
		'Matched BlogSidebarConversionCard must expose desktop-only verified template sealos:// deep link',
	);
	for (const html of [matchedTopHtml, matchedSidebarHtml]) {
		assert.ok(
			html.includes('下载 Sealos') &&
				html.includes('from=%2Fblog%2Fdeploy-astrbot-guide') &&
				html.includes('template=astrbot') &&
				html.includes('首次下载登录并完成实名，赠 ¥10 余额'),
			'Matched blog post CTA must expose primary /downloads path with template context and exact reward copy',
		);
		assert.equal(
			html.includes('data-web-intercept="bypass"') ||
				html.includes('data-desktop-download') ||
				html.includes('300+'),
			false,
			'Matched blog conversion widgets must not expose bypass links, inline installers, or 300+ copy',
		);
		assert.equal(html.includes('<h2'), false, 'Blog conversion widgets must never emit <h2>');
	}

	const genericTopHtml = renderToStaticMarkup(
		React.createElement(BlogTopActionBar, {
			target: genericTarget,
			sourcePath: '/blog/kubernetes-networking-basics',
		}),
	);
	const genericSidebarHtml = renderToStaticMarkup(
		React.createElement(BlogSidebarConversionCard, {
			target: genericTarget,
			sourcePath: '/blog/kubernetes-networking-basics',
		}),
	);
	for (const html of [genericTopHtml, genericSidebarHtml]) {
		assert.equal(
			html.includes('sealos://template/deploy'),
			false,
			'Unmatched generic blog post must never leak post slug into sealos://template/deploy',
		);
		assert.ok(
			html.includes('下载 Sealos') &&
				html.includes('from=%2Fblog%2Fkubernetes-networking-basics') &&
				html.includes('首次下载登录并完成实名，赠 ¥10 余额'),
			'Unmatched blog post must emphasize /downloads with exact reward copy',
		);
		assert.equal(
			html.includes('data-desktop-download') || html.includes('300+'),
			false,
			'Unmatched blog post must not render inline installers or 300+ copy',
		);
	}

	const mobileStickyMatchedHtml = renderToStaticMarkup(
		React.createElement(BlogMobileStickyBar, {
			target: matchedTarget,
			sourcePath: '/blog/deploy-astrbot-guide',
		}),
	);
	assert.ok(
		mobileStickyMatchedHtml.includes('lg:hidden') &&
			mobileStickyMatchedHtml.includes('data-visible="false"') &&
			mobileStickyMatchedHtml.includes('下载 Sealos') &&
			mobileStickyMatchedHtml.includes('首次下载登录并完成实名，赠 ¥10 余额') &&
			mobileStickyMatchedHtml.includes('from=%2Fblog%2Fdeploy-astrbot-guide'),
		'BlogMobileStickyBar must render below lg (initially hidden until top CTA scrolls past) with /downloads CTA and ¥10 balance copy',
	);
	assert.equal(
		mobileStickyMatchedHtml.includes('sealos://'),
		false,
		'BlogMobileStickyBar must never render dead sealos:// links on mobile',
	);
	assert.equal(mobileStickyMatchedHtml.includes('<h2'), false, 'BlogMobileStickyBar must never emit <h2>');

	const dafeiyuTopHtml = renderToStaticMarkup(
		React.createElement(DafeiyuClusterBanner, {
			variant: 'top',
			currentSlug: 'deploy-deepseek-qq-bot-astrbot-napcat',
		}),
	);
	const dafeiyuBottomHtml = renderToStaticMarkup(
		React.createElement(DafeiyuClusterBanner, {
			variant: 'bottom',
			currentSlug: 'deploy-deepseek-qq-bot-astrbot-napcat',
		}),
	);
	assert.ok(
		dafeiyuTopHtml.includes('data-blog-top-cta=""') &&
			dafeiyuTopHtml.includes('下载 Sealos') &&
			dafeiyuTopHtml.includes('template=astrbot') &&
			dafeiyuTopHtml.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'DafeiyuClusterBanner top must wire /downloads primary CTA with data-blog-top-cta sentinel and exact reward copy',
	);
	assert.ok(
		dafeiyuBottomHtml.includes('href="sealos://template/deploy?name=astrbot"') &&
			dafeiyuBottomHtml.includes('href="sealos://template/deploy?name=deepseek-harness"') &&
			dafeiyuBottomHtml.includes('下载 Sealos') &&
			dafeiyuBottomHtml.includes('首次下载登录并完成实名，赠 ¥10 余额') &&
			!dafeiyuBottomHtml.includes('data-web-intercept="bypass"') &&
			!dafeiyuBottomHtml.includes('data-desktop-download'),
		'DafeiyuClusterBanner bottom must wire /downloads primary CTA and desktop-only astrbot/deepseek-harness sealos:// deep links without bypass or inline installers',
	);

	// 4. Adversarial review regressions locked: static SSR /downloads + desktop-only sealos:// (Boundary 4), footer clearance, template_click cta_label
	assert.ok(
		mobileStickyMatchedHtml.includes('data-mobile-sticky-bar=""'),
		'BlogMobileStickyBar must emit data-mobile-sticky-bar marker for scoped mobile footer clearance',
	);
	const [globalCssSource, observerSource, desktopCtaSource, downloadContentSource] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/global.css'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/AcquisitionObserver.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/DesktopConversionCta.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'), 'utf8'),
	]);
	assert.ok(
		globalCssSource.includes('body:has([data-mobile-sticky-bar]) footer'),
		'global.css must add mobile footer padding when BlogMobileStickyBar is present',
	);
	await assert.rejects(
		() => fs.stat(path.join(repoRoot, 'libs/components/SealosTemplateDeeplinkAnchor.tsx')),
		'SealosTemplateDeeplinkAnchor.tsx must be deleted (Boundary 4: abolish mobileHref hydration rewrite)',
	);
	for (const [label, source] of [
		['AppDetailHero.tsx', appHeroSource],
		['AppDetailSidebar.tsx', appSidebarSource],
		['DesktopConversionCta.tsx', desktopCtaSource],
		['BlogConversionWidgets.tsx', blogWidgetsSource],
		['DafeiyuClusterBanner.tsx', dafeiyuBannerSource],
	] as const) {
		assert.equal(
			source.includes('SealosTemplateDeeplinkAnchor') || source.includes('mobileHref'),
			false,
			`${label} must not use SealosTemplateDeeplinkAnchor or mobileHref console fallback`,
		);
		assert.ok(
			source.includes('hidden') && source.includes('lg:inline-flex'),
			`${label} must restrict inline sealos:// deep link to desktop-only secondary control (hidden lg:inline-flex)`,
		);
	}
	assert.ok(
		observerSource.includes("emit('template_click'") &&
			observerSource
				.slice(observerSource.indexOf("emit('template_click'"), observerSource.indexOf("emit('console_click'"))
				.includes('cta_label: trackedLabel ?? anchorLabel'),
		'AcquisitionObserver must forward cta_label on template_click events',
	);
	assert.ok(
		downloadContentSource.includes('<DownloadButtons') && !downloadContentSource.includes('HomeHeroDownloadCta'),
		'Homepage Hero must use the original DownloadButtons component and no Web Console CTA component',
	);
});

test('PR-A shell unification: single bypass in WebConsoleInterceptModal, Navbar/Drawer/Footer/Dialog/404 contracts', async () => {
	const walkTsxFiles = async (dir: string): Promise<string[]> => {
		const entries = await fs.readdir(dir, { withFileTypes: true });
		const out: string[] = [];
		for (const entry of entries) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				out.push(...(await walkTsxFiles(full)));
			} else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
				out.push(full);
			}
		}
		return out;
	};

	const prodFiles = [
		...(await walkTsxFiles(path.join(repoRoot, 'app'))),
		...(await walkTsxFiles(path.join(repoRoot, 'libs'))),
	];
	const bypassFiles: string[] = [];
	for (const fullPath of prodFiles) {
		const content = await fs.readFile(fullPath, 'utf8');
		if (/data-web-intercept=['"]bypass['"]/.test(content)) {
			bypassFiles.push(path.relative(repoRoot, fullPath));
		}
	}
	assert.deepEqual(
		bypassFiles,
		['libs/components/WebConsoleInterceptModal.tsx'],
		'data-web-intercept="bypass" must exist ONLY inside WebConsoleInterceptModal.tsx',
	);

	const [
		navbarSource,
		navbarClientSource,
		navbarActionsSource,
		navbarMobileSource,
		navbarContainerSource,
		productsPanelDataSource,
		footerSource,
		configSource,
		inviteLayoutSource,
		leadDialogSource,
		modalSource,
		notFoundContentSource,
		globalNotFoundSource,
		localeNotFoundSource,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'libs/components/Navbar/index.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/Navbar/NavbarClient.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/Navbar/NavbarActions.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/Navbar/NavbarMobileNav.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/Navbar/NavbarContainer.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/Navbar/products-panel-data.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/Footer.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/config.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(invite)/layout.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/solutions/components/SolutionsLeadDialog.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/WebConsoleInterceptModal.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/NotFoundContent.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/global-not-found.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/not-found.tsx'), 'utf8'),
	]);

	// S1: Navbar & Mobile Drawer
	assert.equal(
		navbarSource.includes('getSealosStarsCount'),
		false,
		'Navbar must not fetch or render GitHub star badge',
	);
	assert.equal(navbarSource.includes('18373'), false, 'Navbar must not contain hardcoded fallback star count');
	assert.equal(navbarSource.includes("downloadHref = '/downloads'"), false, 'Navbar must not wire a download CTA');
	assert.equal(navbarSource.includes('downloadLabel'), false, 'Navbar must not define a download label');
	assert.ok(navbarClientSource.includes(', 300);'), 'NavbarClient hover close delay must be 300ms');
	assert.equal(
		navbarClientSource.includes('text-blue-600'),
		false,
		'NavbarClient must use text-brand instead of text-blue-600',
	);
	assert.equal(
		navbarClientSource.includes('Close products panel overlay'),
		false,
		'NavbarClient overlay aria-label must be localized Chinese',
	);
	assert.ok(
		navbarClientSource.includes('aria-controls={isOpen ? PRODUCTS_PANEL_ID : undefined}') &&
			navbarClientSource.includes("event.key === ' '") &&
			navbarClientSource.includes("event.key === 'Enter'") &&
			navbarClientSource.includes('suppressFocusOpenRef') &&
			navbarClientSource.includes('activeHref'),
		'NavbarClient products trigger must support keyboard focus/Enter/Space, suppress Escape reopen, and emit single aria-current',
	);
	assert.equal(
		navbarActionsSource.includes('navbar_download'),
		false,
		'NavbarActions must not render a download CTA',
	);
	assert.equal(navbarActionsSource.includes('downloadHref'), false, 'NavbarActions must not accept a download href');
	assert.equal(navbarActionsSource.includes('bg-brand'), false, 'NavbarActions must not use a blue primary fill');
	assert.equal(
		navbarActionsSource.includes('data-web-intercept'),
		false,
		'NavbarActions 网页登录 must remain intercepted (no bypass)',
	);
	assert.ok(
		navbarContainerSource.includes("document.body.style.overflow = 'hidden'") &&
			navbarContainerSource.includes("window.matchMedia('(min-width: 1024px)')"),
		'NavbarContainer must lock body scroll when mobile drawer is open and release on lg viewport crossover',
	);
	assert.ok(
		navbarMobileSource.includes("item.href === '/products/app-store'") &&
			navbarMobileSource.includes('visibleLinks.map(') &&
			navbarMobileSource.includes('关闭导航菜单') &&
			navbarMobileSource.includes('打开导航菜单'),
		'NavbarMobileNav must preserve configured link order, deduplicate app-store, and use Chinese aria-labels',
	);
	assert.equal(
		navbarMobileSource.includes("'/downloads'"),
		false,
		'NavbarMobileNav must not render any mobile download link',
	);
	assert.equal(
		navbarMobileSource.includes('navbar_mobile_header_download'),
		false,
		'NavbarMobileNav must not render a header download CTA',
	);
	assert.equal(
		navbarMobileSource.includes('navbar_mobile_drawer_download'),
		false,
		'NavbarMobileNav must not render a drawer download CTA',
	);
	assert.equal(
		navbarMobileSource.includes('首次下载登录并完成实名，赠'),
		false,
		'NavbarMobileNav must not retain the removed download reward card',
	);
	assert.equal(
		navbarMobileSource.includes('...(menuButtonRef.current ? [menuButtonRef.current] : [])'),
		false,
		'NavbarMobileNav focus trap must keep Tab focus inside the aria-modal drawer',
	);
	assert.equal(
		navbarMobileSource.includes("label: '云开发'") || navbarMobileSource.includes("label: '开源应用'"),
		false,
		'NavbarMobileNav must align with canonical 6-product names',
	);
	assert.ok(
		productsPanelDataSource.includes("label: '应用商店'"),
		'products-panel-data must name app-store 应用商店',
	);

	// S2: Footer unified in-site contact dialog + muted GitHub attribution
	assert.ok(footerSource.includes('FooterContactTrigger'), 'Footer must wire in-site contact dialog trigger');
	assert.ok(
		footerSource.includes('GitHub · labring/sealos'),
		'Footer must display muted GitHub open-source signature',
	);
	assert.equal(
		footerSource.includes("from 'next/headers'"),
		false,
		'Footer must stay RSC-clean without next/headers',
	);
	assert.equal(
		configSource.includes('feishu.cn/share/base/form') || configSource.includes('contactButtonLink'),
		false,
		'libs/config.tsx must not retain external Feishu contact form links or dead contactButtonLink',
	);
	assert.equal(
		inviteLayoutSource.includes('contactButtonLink'),
		false,
		'Invite footer must also use unified in-site contact dialog',
	);

	// S3: SolutionsLeadDialog hygiene
	assert.ok(
		leadDialogSource.includes('buildContactFormRequestBody(') &&
			leadDialogSource.includes('fetch(endpoint') &&
			leadDialogSource.includes('JSON.stringify(parsedRequest.data)'),
		'SolutionsLeadDialog must submit the tested contact-form payload to the configured endpoint',
	);
	assert.equal(
		/9年|5年|30W/.test(leadDialogSource),
		false,
		'SolutionsLeadDialog must remove unverified 9年/5年/30W stats',
	);
	assert.ok(
		leadDialogSource.includes('document.activeElement') && leadDialogSource.includes('.focus()'),
		'SolutionsLeadDialog must restore focus to the trigger after closing',
	);
	assert.ok(
		leadDialogSource.includes('bg-[#171717]') &&
			leadDialogSource.includes('hover:bg-black') &&
			leadDialogSource.includes('active:bg-black'),
		'SolutionsLeadDialog submit CTA must use the black primary color system',
	);
	assert.equal(
		leadDialogSource.includes('bg-brand h-10 w-24'),
		false,
		'SolutionsLeadDialog submit CTA must not use a blue primary fill',
	);
	assert.equal(
		leadDialogSource.includes('https://cloud.sealos.run'),
		false,
		'SolutionsLeadDialog must not expose bare cloud.sealos.run URL',
	);
	assert.equal(
		leadDialogSource.includes('site config') || leadDialogSource.includes('responseData'),
		false,
		'SolutionsLeadDialog must not leak internal site config or backend raw error messages',
	);
	assert.ok(
		leadDialogSource.includes("placeholder='例如：10'") &&
			leadDialogSource.includes("placeholder='请输入您的姓名'"),
		'SolutionsLeadDialog must use clear Chinese placeholders consistent with min=1',
	);
	assert.ok(
		leadDialogSource.includes("label='集群规模（机器数量）'") &&
			leadDialogSource.includes("label='场景描述（选填）'") &&
			leadDialogSource.includes("name='scenario'"),
		'SolutionsLeadDialog must render machine count and optional free-text scenario fields',
	);
	assert.ok(
		leadDialogSource.indexOf("htmlFor='solutions-scenario'") >
			leadDialogSource.indexOf("htmlFor='solutions-contact-tel'") &&
			leadDialogSource.includes('<textarea') &&
			leadDialogSource.includes('rows={4}') &&
			leadDialogSource.includes('border border-dashed'),
		'SolutionsLeadDialog must place the optional scenario textarea last, give it multiple rows, and use a dashed border',
	);
	assert.equal(
		leadDialogSource.includes('<Select') || leadDialogSource.includes('scenarioOptions'),
		false,
		'SolutionsLeadDialog must remove the application-scene select and enum options',
	);

	// S4: WebConsoleInterceptModal uses the canonical header Sealos asset
	assert.ok(
		modalSource.includes("from 'next/image'") && modalSource.includes("from '@/assets/sealos.svg'"),
		'WebConsoleInterceptModal must render the canonical Sealos asset with next/image',
	);
	assert.equal(
		modalSource.includes('SealosMiniMark'),
		false,
		'WebConsoleInterceptModal must not retain the duplicate SealosMiniMark',
	);
	assert.ok(
		modalSource.includes('bg-[#171717]') &&
			modalSource.includes('hover:bg-black') &&
			modalSource.includes('active:bg-black'),
		'WebConsoleInterceptModal primary CTAs must use the black primary color system',
	);
	assert.equal(modalSource.includes('bg-brand'), false, 'WebConsoleInterceptModal must not use blue primary fills');
	assert.equal(
		modalSource.includes("href='/changelog'"),
		false,
		'WebConsoleInterceptModal must remove changelog link',
	);
	assert.ok(
		modalSource.includes('new URL(target.downloadsHref, SITE_URL).toString()') &&
			modalSource.includes('select-all'),
		'WebConsoleInterceptModal copy-failure state must expose a selectable absolute downloads URL',
	);

	// S12: Unified 404 shells
	assert.ok(
		notFoundContentSource.includes("href='/downloads'") &&
			notFoundContentSource.includes('首次下载登录并完成实名，赠') &&
			notFoundContentSource.includes("href='/products/app-store'") &&
			notFoundContentSource.includes("href='/docs'") &&
			notFoundContentSource.includes('export function NotFoundShell'),
		'NotFoundContent must provide unified download CTA, reward copy, site links, and NotFoundShell',
	);
	assert.ok(
		notFoundContentSource.includes('bg-[#171717]') && notFoundContentSource.includes('hover:bg-black'),
		'NotFoundContent primary CTAs must use the black primary color system',
	);
	assert.equal(notFoundContentSource.includes('bg-brand'), false, 'NotFoundContent must not use blue primary fills');
	assert.ok(globalNotFoundSource.includes('<NotFoundShell />'), 'global-not-found must render NotFoundShell');
	assert.ok(localeNotFoundSource.includes('<NotFoundShell />'), '[locale]/not-found must render NotFoundShell');
});

test('PR-B downloads funnel, homepage hero, products, and app-store CRO & non-fallback contracts', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const sampleDownloads = {
		macArm64: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
		macX64: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
		windows: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-win-x64.exe',
	};
	const sampleReleaseInfo = {
		downloads: sampleDownloads,
		assets: {
			macArm64: {
				key: 'macArm64' as const,
				url: sampleDownloads.macArm64,
				fileName: 'Sealos-0.10.12-mac-arm64.dmg',
				version: '0.10.12',
				sha512: 'abc123arm64',
			},
			macX64: {
				key: 'macX64' as const,
				url: sampleDownloads.macX64,
				fileName: 'Sealos-0.10.12-mac-x64.dmg',
				version: '0.10.12',
				sha512: 'abc123x64',
			},
			windows: {
				key: 'windows' as const,
				url: sampleDownloads.windows,
				fileName: 'Sealos-0.10.12-win-x64.exe',
				version: '0.10.12',
				sha512: 'abc123win',
			},
		},
		version: '0.10.12',
	};

	const { DownloadsPlatformCards, resolveTemplateQueryState } = await import(
		'../../app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx'
	);
	const { DownloadButtons } = await import('../../app/[locale]/(landing)/downloads/components/DownloadButtons.tsx');

	// Behavioral tests for resolveTemplateQueryState (Boundary 3 + prototype-key safety)
	const knownTemplateTitles = { dify: 'Dify', astrbot: 'AstrBot' };
	assert.deepEqual(resolveTemplateQueryState(null, knownTemplateTitles), { status: 'none' });
	assert.deepEqual(resolveTemplateQueryState('   ', knownTemplateTitles), { status: 'none' });
	assert.deepEqual(resolveTemplateQueryState('dify', knownTemplateTitles), {
		status: 'valid',
		slug: 'dify',
		title: 'Dify',
	});
	assert.deepEqual(resolveTemplateQueryState('Dify', knownTemplateTitles), {
		status: 'valid',
		slug: 'Dify',
		title: 'Dify',
	});
	for (const badTemplate of [
		'does-not-exist',
		'maibot',
		'MaiBot',
		'constructor',
		'toString',
		'valueOf',
		'hasOwnProperty',
		'__proto__',
		'../etc/passwd',
	]) {
		assert.deepEqual(
			resolveTemplateQueryState(badTemplate, knownTemplateTitles),
			{ status: 'invalid' },
			`resolveTemplateQueryState must reject unknown/circuit-broken/prototype template: ${badTemplate}`,
		);
	}

	// Boundary 2: neutral 3-platform SSR selector on /downloads (never guesses Windows)
	const neutralDownloadsHtml = renderToStaticMarkup(
		React.createElement(DownloadsPlatformCards, {
			releaseInfo: sampleReleaseInfo,
			enabled: true,
			h1: '下载 Sealos',
			lead: '一句自然语言搞定应用开发、数据库、对象存储与生产上线。',
			templateTitles: { dify: 'Dify' },
		}),
	);
	const neutralDownloadsPlainText = neutralDownloadsHtml.replace(/<[^>]+>/g, '');
	assert.ok(
		neutralDownloadsHtml.includes('选择你的系统下载 Sealos') &&
			neutralDownloadsHtml.includes('macOS (Apple 芯片)') &&
			neutralDownloadsHtml.includes('macOS (Intel 芯片)') &&
			neutralDownloadsHtml.includes('Windows (64 位)') &&
			neutralDownloadsPlainText.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'DownloadsPlatformCards SSR must render neutral 3-platform selector and unified ¥10 reward copy',
	);
	assert.equal(
		neutralDownloadsHtml.includes('立即下载 Windows 版'),
		false,
		'DownloadsPlatformCards SSR must never default-guess Windows before client UA detection',
	);

	// Boundary 3: missing OSS manifest honest disabled state + exact message
	const emptyDownloadsHtml = renderToStaticMarkup(
		React.createElement(DownloadsPlatformCards, {
			releaseInfo: { downloads: {}, assets: {} },
			enabled: true,
			h1: '下载 Sealos',
			lead: '一句自然语言搞定应用开发、数据库、对象存储与生产上线。',
			templateTitles: { dify: 'Dify' },
		}),
	);
	assert.ok(
		emptyDownloadsHtml.includes('当前安装包信息更新中，请稍后手动刷新页面') &&
			emptyDownloadsHtml.includes('disabled=""'),
		'DownloadsPlatformCards must show honest disabled state with exact update notice when OSS manifest is unavailable',
	);
	const emptyButtonsHtml = renderToStaticMarkup(
		React.createElement(DownloadButtons, {
			downloads: {},
			enabled: true,
			trackLabelPrefix: 'download_btn',
		}),
	);
	assert.ok(
		emptyButtonsHtml.includes('当前安装包信息更新中，请稍后手动刷新页面') &&
			emptyButtonsHtml.includes('disabled=""'),
		'DownloadButtons must show honest disabled state with exact update notice when OSS manifest is unavailable',
	);

	const [
		desktopDownloadsSource,
		downloadsPageSource,
		downloadsPlatformCardsSource,
		downloadButtonsSource,
		downloadContentSource,
		homePageSource,
		heroBgSource,
		aiproxyFaqSource,
		aiproxyHeroSource,
		aiproxyCtaSource,
		appStoreHeroSource,
		appStoreRequestSource,
		databaseSectionSource,
		ossPageSource,
		ossHeroSource,
		ossCtaSource,
		consoleLinksSource,
	] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'libs/utils/desktop-downloads.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/page.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadButtons.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/sections/DownloadContent.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/(home)/components/HeroBg.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/sections/FAQSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/aiproxy/sections/CTASection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/sections/RequestSection.tsx'),
			'utf8',
		),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/products/database/sections/DatabasesSection.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/oss/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/oss/sections/HeroSection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/oss/sections/CTASection.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/utils/console-links.ts'), 'utf8'),
	]);

	// Boundary 3 monitoring alert & invalid ?template= neutral notice
	assert.ok(
		desktopDownloadsSource.includes("'[desktop-downloads] release manifest monitoring alert'") &&
			desktopDownloadsSource.includes('console.error('),
		'desktop-downloads.ts must emit structured backend monitoring alert when manifests fail',
	);
	assert.ok(
		downloadsPageSource.includes('getAppStoreTemplates(locale)') &&
			downloadsPageSource.includes('isCircuitBrokenTemplateSlug'),
		'/downloads/page.tsx must supply non-circuit-broken templateTitles map for human-readable template guidance',
	);
	assert.ok(
		downloadsPlatformCardsSource.includes('未找到对应模板，可下载 Sealos 后在应用商店搜索') &&
			downloadsPlatformCardsSource.includes('navigator.clipboard') &&
			!downloadsPlatformCardsSource.includes("execCommand('copy')"),
		'DownloadsPlatformCards must show exact invalid-template notice and follow Two-Stage Clipboard contract without execCommand',
	);
	assert.ok(
		downloadButtonsSource.includes('openedByHoverOnlyRef') &&
			downloadButtonsSource.includes("event.key === 'ArrowDown'") &&
			downloadButtonsSource.includes("event.key === 'Escape'"),
		'DownloadButtons must fix second-click close via openedByHoverOnlyRef and support full keyboard menu navigation',
	);
	assert.ok(
		downloadButtonsSource.includes('trackLabelPrefix: string;') &&
			!downloadButtonsSource.includes("trackLabelPrefix = 'download_btn'") &&
			downloadContentSource.includes("trackLabelPrefix='download_btn'"),
		'DownloadButtons must require an explicit analytics prefix and the homepage download section must preserve its existing label namespace',
	);
	assert.ok(
		downloadsPlatformCardsSource.includes('<DownloadButtons') &&
			downloadsPlatformCardsSource.includes("trackLabelPrefix='downloads_hero'") &&
			downloadsPlatformCardsSource.includes('!isMac && !isWindows'),
		'DownloadsPlatformCards desktop branches must reuse homepage DownloadButtons and suppress the duplicate reward pill',
	);
	assert.ok(
		downloadsPlatformCardsSource.includes(
			'hasAnyMissingPlatform && !isMobile && ((!isMac && !isWindows) || !enabled)',
		),
		'DownloadsPlatformCards must not repeat the shared DownloadButtons manifest notice on detected desktop platforms',
	);
	assert.equal(
		downloadsPlatformCardsSource.includes('MacChipMenu'),
		false,
		'DownloadsPlatformCards must remove the duplicate Mac chip menu after reusing DownloadButtons',
	);

	// Homepage & products cleanups: #132 keeps direct dual download buttons in DownloadContent.
	assert.equal(
		downloadContentSource.includes('300+') || homePageSource.includes('300+'),
		false,
		'Homepage must not hardcode a stale 300+ template count',
	);
	assert.equal(heroBgSource.includes("href='#'"), false, 'HeroBg must not contain dead href="#"');
	assert.ok(heroBgSource.includes('@media (hover: none)'), 'HeroBg must support touch devices without hover');

	// AIProxy verified domestic model catalog & no usw.sealos.io
	for (const [label, src] of [
		['aiproxy/FAQSection.tsx', aiproxyFaqSource],
		['aiproxy/HeroSection.tsx', aiproxyHeroSource],
		['aiproxy/CTASection.tsx', aiproxyCtaSource],
	] as const) {
		assert.equal(
			/claude-opus-4\.8|gpt-5\.5|usw\.sealos\.io/i.test(src),
			false,
			`${label} must not reference uncataloged Claude/GPT models or usw.sealos.io`,
		);
	}
	assert.ok(
		aiproxyFaqSource.includes('getAiproxyModels().length') && aiproxyFaqSource.includes('deepseek-v3.2'),
		'AIProxy FAQSection must read live catalog count and list verified catalog models',
	);

	// Database, OSS, App Store hub & RequestSection
	assert.equal(
		databaseSectionSource.includes('cloud.sealos.run'),
		false,
		'DatabasesSection must remove repeated competing console links',
	);
	assert.ok(
		ossPageSource.includes("'/downloads?from=/products/oss'") &&
			ossHeroSource.includes('href={downloadsHref}') &&
			ossCtaSource.includes('href={downloadsHref}'),
		'/products/oss must route primary CTAs to /downloads?from=/products/oss',
	);
	assert.ok(
		appStoreHeroSource.includes("href='/downloads?from=/products/app-store'") &&
			appStoreHeroSource.includes('{totalCount}'),
		'/products/app-store HeroSection must show dynamic template count and /downloads primary CTA',
	);
	assert.equal(
		appStoreRequestSource.includes('site config') ||
			appStoreRequestSource.includes('部署模版') ||
			appStoreRequestSource.includes('responseData?.error?.message'),
		false,
		'App Store RequestSection must not leak site config, raw backend error, or typo 部署模版',
	);
	assert.ok(appStoreRequestSource.includes('<form'), 'App Store RequestSection must keep the request form');
	assert.equal(
		appStoreRequestSource.includes('自动生成部署模板') || appStoreRequestSource.includes('24 小时内上线'),
		false,
		'App Store RequestSection must remove the automatic-template and 24-hour badges',
	);
	assert.equal(
		appStoreRequestSource.includes('FeaturePill'),
		false,
		'App Store RequestSection must remove the unused FeaturePill helper',
	);

	// Boundary 7: console-links.ts frozen invariants intact
	assert.ok(
		consoleLinksSource.includes('%3F') &&
			consoleLinksSource.includes('napcat') &&
			consoleLinksSource.includes('CIRCUIT_BROKEN_TEMPLATE_SLUGS'),
		'libs/utils/console-links.ts frozen %3F encoding, napcat inbound map, and CIRCUIT_BROKEN_TEMPLATE_SLUGS must remain intact',
	);
});

test('PR-B primary CTAs use black across downloads, homepage, and products', async () => {
	const files = [
		'app/[locale]/(landing)/(home)/sections/CTASection.tsx',
		'app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx',
		'app/[locale]/(landing)/products/aiproxy/sections/CTASection.tsx',
		'app/[locale]/(landing)/products/aiproxy/sections/HeroSection.tsx',
		'app/[locale]/(landing)/products/devbox/sections/CTASection.tsx',
		'app/[locale]/(landing)/products/devbox/sections/HeroSection.tsx',
		'app/[locale]/(landing)/products/launchpad/sections/CTASection.tsx',
		'app/[locale]/(landing)/products/launchpad/sections/HeroSection.tsx',
		'app/[locale]/(landing)/products/oss/sections/CTASection.tsx',
		'app/[locale]/(landing)/products/oss/sections/HeroSection.tsx',
		'app/[locale]/(landing)/products/database/sections/CTASection.tsx',
		'app/[locale]/(landing)/products/database/sections/HeroSection.tsx',
		'app/[locale]/(landing)/products/app-store/sections/CTASection.tsx',
		'app/[locale]/(landing)/products/app-store/sections/HeroSection.tsx',
		'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailHero.tsx',
		'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailSidebar.tsx',
	];
	const sources = await Promise.all(files.map((file) => fs.readFile(path.join(repoRoot, file), 'utf8')));

	for (const [index, source] of sources.entries()) {
		assert.ok(source.includes('bg-[#171717]'), `${files[index]} must use the black base color`);
		assert.equal(
			source.includes('bg-brand hover:bg-brand-hover'),
			false,
			`${files[index]} must not use the blue brand fill`,
		);
		assert.equal(
			source.includes('shadow-[0_2px_10px_-2px_rgba(0,91,255'),
			false,
			`${files[index]} must not use a blue glow shadow`,
		);
	}
});

test('PR-B shared app-store CTA renders a black primary download button', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const { DesktopConversionCta } = await import('../components/DesktopConversionCta.tsx');
	const html = renderToStaticMarkup(
		React.createElement(DesktopConversionCta, {
			ariaLabel: '部署测试应用',
			title: '下载 Sealos 部署测试应用',
			description: '下载并登录 Sealos 后即可部署。',
			downloadsHref: '/downloads?from=%2Fproducts%2Fapp-store%2Fdify',
			appStoreTrackLabel: 'appstore_detail_bottom_browse',
			appStoreButtonText: '浏览全部应用商店模板',
		}),
	);

	assert.ok(html.includes('bg-[#171717]'), 'Shared app-store CTA must render the black primary fill');
	assert.equal(
		html.includes('bg-brand hover:bg-brand-hover'),
		false,
		'Shared app-store CTA must not render a blue primary fill',
	);
});

test('PR-B custom-scheme CTAs are hidden on touch-only pointers', async () => {
	const [globalCss, appHero, appSidebar, desktopCta, blogWidgets, dafeiyuBanner] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/global.css'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailHero.tsx'),
			'utf8',
		),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/components/AppDetailSidebar.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'libs/components/DesktopConversionCta.tsx'), 'utf8'),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/BlogConversionWidgets.tsx'),
			'utf8',
		),
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/components/DafeiyuClusterBanner.tsx'),
			'utf8',
		),
	]);

	assert.ok(
		globalCss.includes('@media (hover: none), (pointer: coarse)') && globalCss.includes('.desktop-deeplink'),
		'Global CSS must hide desktop deep links for touch-only pointers',
	);
	for (const [label, source] of [
		['AppDetailHero.tsx', appHero],
		['AppDetailSidebar.tsx', appSidebar],
		['DesktopConversionCta.tsx', desktopCta],
		['BlogConversionWidgets.tsx', blogWidgets],
		['DafeiyuClusterBanner.tsx', dafeiyuBanner],
	] as const) {
		assert.ok(
			source.includes('desktop-deeplink'),
			`${label} must mark custom-scheme CTAs as desktop-only deeplinks`,
		);
	}
});

test('PR-B Mac menus restore focus and mobile copy failure avoids a manual URL fallback', async () => {
	const [downloadsCards, downloadButtons] = await Promise.all([
		fs.readFile(
			path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx'),
			'utf8',
		),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/downloads/components/DownloadButtons.tsx'), 'utf8'),
	]);
	const focusRestoringClickHandler =
		/onClick=\{\(\) => \{\s*openedByHoverOnlyRef\.current = false;\s*set(?:MacMenu)?Open\(false\);\s*triggerRef\.current\?\.focus\(\);\s*\}\}/;

	assert.match(
		downloadButtons,
		focusRestoringClickHandler,
		'Shared DownloadButtons menu selection must restore trigger focus',
	);
	assert.ok(
		downloadsCards.includes('<DownloadButtons'),
		'DownloadsPlatformCards must reuse the shared accessible Mac menu',
	);
	assert.equal(
		downloadsCards.includes('getShareableDownloadsUrl'),
		false,
		'Mobile copy must not build a hardcoded URL fallback',
	);
	assert.equal(
		downloadsCards.includes('请手动复制下方链接'),
		false,
		'Mobile copy failure must not expose a manual-copy fallback',
	);
	assert.ok(
		downloadsCards.includes('复制失败，请重试'),
		'Mobile copy failure must show a retry message without a fallback',
	);
});
