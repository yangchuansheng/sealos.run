#!/usr/bin/env node

import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The sitemap generators emit https://sealos.cn <loc> values (libs/seo/site.ts SITE_URL), and
// sealos.run 301-redirects here — so fetch, filter, and push must all use the sealos.cn identity
// or the sealos.run host filter silently drops every URL.
const SITE_URL = 'https://sealos.cn';
const BAIDU_PUSH_SITE = 'sealos.cn';
// Baidu Link Submit officially serves plain HTTP; HTTPS fails TLS hostname verification for data.zz.baidu.com.
export const BAIDU_PUSH_ENDPOINT = 'http://data.zz.baidu.com/urls';
export const SITEMAP_URLS = [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/blog/sitemap.xml`];

export function redactBaiduSecrets(text, token) {
	let sanitized = String(text).replace(/([?&]token=)[^&\s'"]+/gi, '$1[REDACTED]');
	const trimmed = typeof token === 'string' ? token.trim() : '';
	if (trimmed) {
		sanitized = sanitized.replaceAll(trimmed, '[REDACTED]');
		const encoded = encodeURIComponent(trimmed);
		if (encoded !== trimmed) {
			sanitized = sanitized.replaceAll(encoded, '[REDACTED]');
		}
	}
	return sanitized;
}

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
	const sanitizedResponseText = redactBaiduSecrets(responseText, token);
	let result;
	try {
		result = JSON.parse(sanitizedResponseText);
	} catch {
		result = sanitizedResponseText;
	}

	if (!response.ok) {
		throw new Error(`baidu url submit failed with ${response.status}: ${sanitizedResponseText}`);
	}

	return {
		endpoint: `${BAIDU_PUSH_ENDPOINT}?site=${BAIDU_PUSH_SITE}&token=***`,
		submittedCount: urls.length,
		result,
	};
}

const MAX_SITEMAP_INDEX_DEPTH = 3;

function mergeRoundRobin(urlLists) {
	const merged = [];
	for (let i = 0; ; i++) {
		let exhausted = true;
		for (const urls of urlLists) {
			if (i < urls.length) {
				exhausted = false;
				merged.push(urls[i]);
			}
		}
		if (exhausted) break;
	}
	return [...new Set(merged)];
}

// Merge per-sitemap URL lists round-robin so a BAIDU_SUBMIT_LIMIT quota is shared fairly and
// blog URLs (appended last by the generators) are never deterministically starved.
// Leaf urlset sitemaps are deduplicated by URL before merging so a child sitemap listed both
// inside a <sitemapindex> and in SITEMAP_URLS is neither fetched twice nor double-weighted.
export async function getAllSitemapUrls(sitemapUrls, fetchImpl = fetch) {
	const leafUrlSets = new Map();
	const visitedIndexes = new Set();
	for (const sitemapUrl of sitemapUrls) {
		await collectLeafSitemaps(sitemapUrl, fetchImpl, new Set(), visitedIndexes, leafUrlSets, 0);
	}
	return mergeRoundRobin([...leafUrlSets.values()]);
}

async function collectLeafSitemaps(
	sitemapUrl,
	fetchImpl = fetch,
	activeStack = new Set(),
	visitedIndexes = new Set(),
	leafUrlSets = new Map(),
	depth = 0,
) {
	if (leafUrlSets.has(sitemapUrl) || visitedIndexes.has(sitemapUrl)) {
		return;
	}
	if (activeStack.has(sitemapUrl)) {
		throw new Error(`cyclic sitemap index detected at ${sitemapUrl}`);
	}
	if (depth > MAX_SITEMAP_INDEX_DEPTH) {
		throw new Error(`sitemap index nesting exceeded depth ${MAX_SITEMAP_INDEX_DEPTH} at ${sitemapUrl}`);
	}

	const response = await fetchImpl(sitemapUrl, {
		headers: {
			Accept: 'application/xml,text/xml,text/plain,*/*',
		},
	});

	if (!response.ok) {
		throw new Error(`failed to fetch sitemap ${sitemapUrl}: ${response.status}`);
	}

	const sitemap = await response.text();
	const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)]
		.map((match) => decodeXmlEntity(match[1]?.trim() ?? ''))
		.filter((url) => url.startsWith(`${SITE_URL}/`) || url === SITE_URL);

	if (/<sitemapindex\b/i.test(sitemap)) {
		const nextStack = new Set(activeStack);
		nextStack.add(sitemapUrl);
		for (const childUrl of [...new Set(locs)]) {
			await collectLeafSitemaps(childUrl, fetchImpl, nextStack, visitedIndexes, leafUrlSets, depth + 1);
		}
		visitedIndexes.add(sitemapUrl);
		return;
	}

	leafUrlSets.set(sitemapUrl, [...new Set(locs)]);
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
			const message = error instanceof Error ? error.message : String(error);
			console.error(redactBaiduSecrets(message, process.env.BAIDU_PUSH_TOKEN));
			process.exit(1);
		});
}
