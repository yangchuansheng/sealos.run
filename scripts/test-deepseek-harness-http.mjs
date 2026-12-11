import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function findStandaloneServer(rootDir) {
	const standaloneRoot = path.join(rootDir, '.next', 'standalone');
	if (!fs.existsSync(standaloneRoot)) {
		return null;
	}
	const directServer = path.join(standaloneRoot, 'server.js');
	if (fs.existsSync(directServer)) {
		return directServer;
	}
	const queue = [standaloneRoot];
	while (queue.length > 0) {
		const current = queue.shift();
		for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
			if (entry.name === 'node_modules' || entry.name === '.next') {
				continue;
			}
			const fullPath = path.join(current, entry.name);
			if (entry.isFile() && entry.name === 'server.js') {
				return fullPath;
			}
			if (entry.isDirectory()) {
				queue.push(fullPath);
			}
		}
	}
	return null;
}

const SPOKE_SLUGS = [
	'deepseek-harness-blue-whale-guide',
	'deploy-deepseek-qq-bot-astrbot-napcat',
	'deepseek-bot-memory-database-rate-limit',
	'deepseek-bot-hosting-cost-comparison',
	'deepseek-whale-persona-diary-template',
];

function getFreePort() {
	return new Promise((resolve, reject) => {
		const server = net.createServer();
		server.unref();
		server.on('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const address = server.address();
			if (!address || typeof address === 'string') {
				server.close();
				reject(new Error('failed to acquire ephemeral port'));
				return;
			}
			const { port } = address;
			server.close(() => resolve(port));
		});
	});
}

async function waitForServer(baseUrl, timeoutMs = 20000) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			const response = await fetch(`${baseUrl}/robots.txt`);
			if (response.status === 200) {
				return;
			}
		} catch {
			// Server still starting.
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	throw new Error(`server did not become ready at ${baseUrl} within ${timeoutMs}ms`);
}

function extractCanonical(html) {
	const match =
		html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i) ??
		html.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i);
	return match?.[1] ?? null;
}

function extractJsonLdScripts(html) {
	const matches = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
	return matches.map((match) => JSON.parse(match[1]));
}

function stripAnchorHrefs(html) {
	return html.replace(/href=["'][^"']*["']/gi, 'href=""');
}

function stripScripts(html) {
	return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

let serverProcess = null;
let baseUrl = process.env['TEST_BASE_URL'] ?? '';
let serverLogs = '';

before(async () => {
	if (baseUrl) {
		return;
	}
	const port = await getFreePort();
	baseUrl = `http://localhost:${port}`;
	const standaloneServer = findStandaloneServer(repoRoot);
	serverProcess = standaloneServer
		? spawn(process.execPath, [standaloneServer], {
				cwd: path.dirname(standaloneServer),
				env: { ...process.env, NODE_ENV: 'production', HOSTNAME: 'localhost', PORT: String(port) },
				stdio: ['ignore', 'pipe', 'pipe'],
			})
		: spawn('pnpm', ['exec', 'next', 'start', '-H', 'localhost', '-p', String(port)], {
				cwd: repoRoot,
				env: { ...process.env, NODE_ENV: 'production' },
				stdio: ['ignore', 'pipe', 'pipe'],
			});
	serverProcess.stdout?.on('data', (chunk) => {
		serverLogs += chunk.toString();
	});
	serverProcess.stderr?.on('data', (chunk) => {
		serverLogs += chunk.toString();
	});
	try {
		await waitForServer(baseUrl);
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : String(error)}\n${serverLogs}`);
	}
});

after(() => {
	if (serverProcess && !serverProcess.killed) {
		serverProcess.kill('SIGTERM');
	}
});

test('GET /use-cases returns HTTP 200 with 4 use-case cards, canonical, and CollectionPage JSON-LD', async () => {
	const response = await fetch(`${baseUrl}/use-cases`);
	assert.equal(response.status, 200);
	const html = await response.text();

	assert.match(html, /<title>Sealos 热门使用场景/);
	assert.match(html, /<h1[^>]*>/);
	assert.equal(extractCanonical(html), 'https://sealos.cn/use-cases');

	for (const href of [
		'/use-cases/deepseek-harness',
		'/products/app-store',
		'/use-cases/deepseek-harness#maibot',
		'/#download',
	]) {
		assert.ok(html.includes(href), `missing use-case card link ${href}`);
	}

	const jsonLdList = extractJsonLdScripts(html);
	assert.ok(jsonLdList.length >= 1, 'expected JSON-LD on /use-cases');
	const graph = jsonLdList[0]['@graph'];
	assert.deepEqual(
		graph.map((node) => node['@type']),
		['CollectionPage', 'BreadcrumbList'],
	);
	assert.equal(/Sealox/.test(html), false);
	assert.equal(/sealox/i.test(stripAnchorHrefs(html)), false);
});

test('GET /use-cases/deepseek-harness satisfies full Hub SEO, GEO, CTA, FAQ, and Schema contract', async () => {
	const response = await fetch(`${baseUrl}/use-cases/deepseek-harness`);
	assert.equal(response.status, 200);
	const html = await response.text();

	assert.match(html, /<title>DeepSeek 大肥鱼 &amp; DeepSeek Harness 云端部署指南/);
	assert.ok(html.includes('给你的大肥鱼一个'));
	assert.ok(html.includes('24 小时'));
	assert.ok(html.includes('在线的云端小窝'));
	assert.ok(html.includes('电脑关机也在线，重启不失忆'));
	assert.ok(html.includes('独立于 DeepSeek 官方'));
	assert.ok(html.includes('data-desktop-download'), 'missing data-desktop-download on installer links');
	assert.equal(extractCanonical(html), 'https://sealos.cn/use-cases/deepseek-harness');

	assert.match(html, /<table[\s\S]*Sealos[\s\S]*本地电脑[\s\S]*闲置手机[\s\S]*云服务器包月/);

	const jsonLdList = extractJsonLdScripts(html);
	assert.ok(jsonLdList.length >= 1, 'expected JSON-LD on Hub');
	const graph = jsonLdList[0]['@graph'];
	assert.deepEqual(
		graph.map((node) => node['@type']),
		['Organization', 'WebPage', 'BreadcrumbList', 'SoftwareApplication', 'HowTo', 'FAQPage'],
	);

	const faqNode = graph.find((node) => node['@type'] === 'FAQPage');
	assert.equal(faqNode.mainEntity.length, 8);
	for (const entry of faqNode.mainEntity) {
		assert.ok(html.includes(entry.name), `FAQ question from JSON-LD missing in visible HTML: ${entry.name}`);
		assert.ok(
			html.includes(entry.acceptedAnswer.text),
			`FAQ answer from JSON-LD missing in visible SSR HTML: ${entry.name}`,
		);
	}

	assert.equal(
		/<a[^>]*href="\/"[^>]*data-desktop-download/i.test(html),
		false,
		'fallback / link must not carry data-desktop-download',
	);

	assert.equal(/Sealox/.test(html), false);
	assert.equal(/sealox/i.test(JSON.stringify(graph)), false);
});

test('Hub ?invite=<code> preserves canonical without query params, stays ISR-cacheable, and never reflects invalid codes in SSR HTML', async () => {
	const validResponse = await fetch(
		`${baseUrl}/use-cases/deepseek-harness?invite=ABCD2345&utm_source=bilibili&utm_campaign=dafeiyu`,
	);
	assert.equal(validResponse.status, 200);
	assert.equal(
		(validResponse.headers.get('cache-control') ?? '').includes('no-store'),
		false,
		'Hub page must stay ISR-cacheable instead of no-store',
	);
	const validHtml = await validResponse.text();
	assert.equal(extractCanonical(validHtml), 'https://sealos.cn/use-cases/deepseek-harness');
	const validGraph = extractJsonLdScripts(validHtml)[0]['@graph'];
	assert.equal(
		validGraph.find((node) => node['@type'] === 'WebPage').url,
		'https://sealos.cn/use-cases/deepseek-harness',
	);

	const invalidResponse = await fetch(`${baseUrl}/use-cases/deepseek-harness?invite=INVALID999`);
	assert.equal(invalidResponse.status, 200);
	const invalidHtml = await invalidResponse.text();
	assert.equal(extractCanonical(invalidHtml), 'https://sealos.cn/use-cases/deepseek-harness');
	assert.equal(
		invalidHtml.includes('/invite/INVALID999'),
		false,
		'invalid invite code must not produce /invite/ link',
	);
	assert.equal(
		stripScripts(invalidHtml).includes('INVALID999'),
		false,
		'invalid invite code must not be reflected in visible DOM or head metadata',
	);
});

test('All 5 Spoke blog routes return HTTP 200 with canonical, Article+BreadcrumbList+FAQPage JSON-LD, and Hub links', async () => {
	for (const slug of SPOKE_SLUGS) {
		const response = await fetch(`${baseUrl}/blog/${slug}`);
		assert.equal(response.status, 200, `/blog/${slug} status`);
		const html = await response.text();
		assert.equal(extractCanonical(html), `https://sealos.cn/blog/${slug}`);
		assert.ok(html.includes('/use-cases/deepseek-harness'), `/blog/${slug} missing Hub link`);
		for (const siblingSlug of SPOKE_SLUGS) {
			if (siblingSlug === slug) continue;
			const matches = html.match(new RegExp(`/blog/${siblingSlug}`, 'g')) ?? [];
			assert.ok(
				matches.length >= 2,
				`/blog/${slug} should link sibling /blog/${siblingSlug} in both top and bottom cluster banners`,
			);
		}

		const jsonLdList = extractJsonLdScripts(html);
		assert.ok(jsonLdList.length >= 1, `/blog/${slug} missing JSON-LD`);
		const types = jsonLdList[0]['@graph'].map((node) => node['@type']);
		assert.deepEqual(types, ['BlogPosting', 'BreadcrumbList', 'FAQPage'], `/blog/${slug} JSON-LD graph types`);
		assert.equal(/Sealox/.test(html), false, `/blog/${slug} contains Sealox`);
	}
});

test('GET /llms.txt and GET /sitemap.xml expose /use-cases, Hub, and all 5 Spoke URLs', async () => {
	const llmsResponse = await fetch(`${baseUrl}/llms.txt`);
	assert.equal(llmsResponse.status, 200);
	const llmsText = await llmsResponse.text();
	assert.ok(llmsText.includes('https://sealos.cn/use-cases'));
	assert.ok(llmsText.includes('https://sealos.cn/use-cases/deepseek-harness'));
	for (const slug of SPOKE_SLUGS) {
		assert.ok(llmsText.includes(`https://sealos.cn/blog/${slug}`), `llms.txt missing ${slug}`);
	}
	assert.equal(/sealox/i.test(llmsText), false);

	const sitemapResponse = await fetch(`${baseUrl}/sitemap.xml`);
	assert.equal(sitemapResponse.status, 200);
	const sitemapXml = await sitemapResponse.text();
	assert.ok(sitemapXml.includes('<loc>https://sealos.cn/downloads</loc>'));
	assert.ok(sitemapXml.includes('<loc>https://sealos.cn/use-cases</loc>'));
	assert.ok(sitemapXml.includes('<loc>https://sealos.cn/use-cases/deepseek-harness</loc>'));

	const blogSitemapResponse = await fetch(`${baseUrl}/blog/sitemap.xml`);
	assert.equal(blogSitemapResponse.status, 200);
	const blogSitemapXml = await blogSitemapResponse.text();
	for (const slug of SPOKE_SLUGS) {
		assert.ok(
			blogSitemapXml.includes(`<loc>https://sealos.cn/blog/${slug}</loc>`),
			`blog/sitemap.xml missing ${slug}`,
		);
	}
});

test('Internal link topology connects /, /downloads redirect, /products/app-store, and /blog to the cluster', async () => {
	const homeHtml = await (await fetch(`${baseUrl}/`)).text();
	assert.ok(homeHtml.includes('/use-cases'), 'footer missing /use-cases link on /');
	assert.ok(homeHtml.includes('/use-cases/deepseek-harness'), 'missing Hub scenario entry on /');
	assert.equal(homeHtml.includes('data-dafeiyu-campaign-banner'), false, 'campaign banner must default to off');

	const downloadsRes = await fetch(`${baseUrl}/downloads`, { redirect: 'manual' });
	assert.equal(downloadsRes.status, 200, '/downloads should render standalone download hub with HTTP 200');
	const downloadsHtml = await downloadsRes.text();
	assert.ok(
		downloadsHtml.includes('https://sealos.cn/downloads'),
		'/downloads should emit self-referencing canonical URL',
	);

	const downloadAliasRes = await fetch(`${baseUrl}/download`, { redirect: 'manual' });
	assert.equal(downloadAliasRes.status, 301, '/download should permanently redirect to /downloads');
	assert.equal(downloadAliasRes.headers.get('location'), '/downloads', '/download should redirect to /downloads');

	const appstoreRedirectRes = await fetch(`${baseUrl}/products/appstore`, { redirect: 'manual' });
	assert.equal(
		appstoreRedirectRes.status,
		301,
		'/products/appstore should permanently redirect to /products/app-store',
	);
	assert.equal(
		appstoreRedirectRes.headers.get('location'),
		'/products/app-store',
		'/products/appstore should redirect to /products/app-store',
	);

	const appstoreRes = await fetch(`${baseUrl}/products/app-store`);
	assert.equal(appstoreRes.status, 200, '/products/app-store should return 200');
	const appstoreHtml = await appstoreRes.text();
	assert.ok(appstoreHtml.includes('/use-cases/deepseek-harness'), '/products/app-store missing Hub link');
	assert.equal(
		appstoreHtml.includes('部署 AstrBot / MaiBot 养 DeepSeek 大肥鱼？'),
		false,
		'/products/app-store should not render an unrequested global top banner',
	);

	const appstoreAstrbotRes = await fetch(`${baseUrl}/products/app-store?q=astrbot`);
	assert.equal(appstoreAstrbotRes.status, 200, '/products/app-store?q=astrbot should return 200');
	assert.equal(
		(appstoreAstrbotRes.headers.get('cache-control') ?? '').includes('no-store'),
		false,
		'/products/app-store?q=astrbot must stay ISR-cacheable',
	);
	const appstoreAstrbotHtml = await appstoreAstrbotRes.text();
	assert.ok(
		appstoreAstrbotHtml.includes('/products/app-store/astrbot'),
		'/products/app-store?q=astrbot missing AstrBot template entry in SSR HTML',
	);

	const blogHtml = await (await fetch(`${baseUrl}/blog`)).text();
	assert.ok(blogHtml.includes('/use-cases/deepseek-harness'), '/blog missing topic spotlight link');
});
