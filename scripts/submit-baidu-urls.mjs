#!/usr/bin/env node

import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The sitemap generators emit https://sealos.cn <loc> values (libs/seo/site.ts SITE_URL), and
// sealos.run 301-redirects here — so fetch, filter, and push must all use the sealos.cn identity
// or the sealos.run host filter silently drops every URL.
const SITE_URL = 'https://sealos.cn';
const BAIDU_PUSH_SITE = 'sealos.cn';
const BAIDU_PUSH_ENDPOINT = 'https://data.zz.baidu.com/urls';
export const SITEMAP_URLS = [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/blog/sitemap.xml`];

export function getBaiduPushToken(env = process.env) {
	const token = env.BAIDU_PUSH_TOKEN?.trim();
	if (!token) {
		throw new Error('BAIDU_PUSH_TOKEN environment variable is required to submit URLs to Baidu');
	}
	return token;
}

async function submitBaiduUrls() {
	const token = getBaiduPushToken();
	const urls = limitUrls(await getAllSitemapUrls(SITEMAP_URLS), getSubmitLimit());

	if (urls.length === 0) {
		throw new Error(`no urls found in sitemaps: ${SITEMAP_URLS.join(', ')}`);
	}

	const endpoint = new URL(BAIDU_PUSH_ENDPOINT);
	endpoint.searchParams.set('site', BAIDU_PUSH_SITE);
	endpoint.searchParams.set('token', token);

	const response = await fetch(endpoint, {
		method: 'POST',
		headers: {
			'Content-Type': 'text/plain',
		},
		body: urls.join('\n'),
	});

	const responseText = await response.text();
	let result;
	try {
		result = JSON.parse(responseText);
	} catch {
		result = responseText;
	}

	if (!response.ok) {
		throw new Error(`baidu url submit failed with ${response.status}: ${responseText}`);
	}

	return {
		endpoint: `${BAIDU_PUSH_ENDPOINT}?site=${BAIDU_PUSH_SITE}&token=***`,
		submittedCount: urls.length,
		result,
	};
}

// Merge per-sitemap URL lists round-robin so a BAIDU_SUBMIT_LIMIT quota is shared fairly and
// blog URLs (appended last by the generators) are never deterministically starved.
export async function getAllSitemapUrls(sitemapUrls, fetchImpl = fetch) {
	const perSitemap = [];
	for (const sitemapUrl of sitemapUrls) {
		perSitemap.push(await getSitemapUrls(sitemapUrl, fetchImpl));
	}
	const merged = [];
	for (let i = 0; ; i++) {
		let exhausted = true;
		for (const urls of perSitemap) {
			if (i < urls.length) {
				exhausted = false;
				merged.push(urls[i]);
			}
		}
		if (exhausted) break;
	}
	return [...new Set(merged)];
}

async function getSitemapUrls(sitemapUrl, fetchImpl = fetch) {
	const response = await fetchImpl(sitemapUrl, {
		headers: {
			Accept: 'application/xml,text/xml,text/plain,*/*',
		},
	});

	if (!response.ok) {
		throw new Error(`failed to fetch sitemap ${sitemapUrl}: ${response.status}`);
	}

	const sitemap = await response.text();
	const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)]
		.map((match) => decodeXmlEntity(match[1]?.trim() ?? ''))
		.filter((url) => url.startsWith(`${SITE_URL}/`) || url === SITE_URL);

	return [...new Set(urls)];
}

function decodeXmlEntity(value) {
	return value
		.replaceAll('&amp;', '&')
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&quot;', '"')
		.replaceAll('&apos;', "'");
}

function getSubmitLimit() {
	const limit = process.env.BAIDU_SUBMIT_LIMIT;
	if (!limit) {
		return null;
	}

	const parsedLimit = Number.parseInt(limit, 10);
	if (!Number.isInteger(parsedLimit) || parsedLimit <= 0) {
		throw new Error(`BAIDU_SUBMIT_LIMIT must be a positive integer, received: ${limit}`);
	}

	return parsedLimit;
}

function limitUrls(urls, limit) {
	if (limit === null) {
		return urls;
	}

	return urls.slice(0, limit);
}

export function isDirectExecution(moduleUrl, argvPath = process.argv[1]) {
	if (!argvPath) {
		return false;
	}
	const resolvedArgv = path.resolve(argvPath);
	if (pathToFileURL(resolvedArgv).href === moduleUrl) {
		return true;
	}
	const resolvedModule = fileURLToPath(moduleUrl);
	if (!existsSync(resolvedArgv) || !existsSync(resolvedModule)) {
		return false;
	}
	return realpathSync(resolvedArgv) === realpathSync(resolvedModule);
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
	submitBaiduUrls()
		.then(({ endpoint, result, submittedCount }) => {
			console.log(`submitted ${submittedCount} urls to ${endpoint}`);
			console.log(JSON.stringify(result, null, 2));
		})
		.catch((error) => {
			console.error(error instanceof Error ? error.message : String(error));
			process.exit(1);
		});
}
