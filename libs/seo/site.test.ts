import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { createIndexNowResponse } from './indexnow.ts';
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
