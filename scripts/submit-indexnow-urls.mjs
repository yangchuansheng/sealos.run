#!/usr/bin/env node

import { getAllSitemapUrls, isDirectExecution } from './submit-baidu-urls.mjs';

const SITE_URL = 'https://sealos.cn';
const SITE_HOST = 'sealos.cn';
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const INDEXNOW_KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;
const RESERVED_ROOT_KEYS = new Set(['robots', 'llms', 'rss', 'sitemap', 'favicon']);
const DEFAULT_BATCH_SIZE = 10_000;

export const SITEMAP_URLS = [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/blog/sitemap.xml`];

function redactKey(text, key) {
	if (!key) return text;
	let sanitized = text.replaceAll(key, '[REDACTED]');
	const encoded = encodeURIComponent(key);
	if (encoded !== key) {
		sanitized = sanitized.replaceAll(encoded, '[REDACTED]');
	}
	return sanitized;
}

export function getIndexNowKey(env = process.env) {
	const key = env.INDEXNOW_KEY?.trim();
	if (!key || !INDEXNOW_KEY_PATTERN.test(key) || RESERVED_ROOT_KEYS.has(key.toLowerCase()) || key.startsWith('api')) {
		throw new Error('INDEXNOW_KEY environment variable must be 8-128 alphanumeric/hyphen characters');
	}
	return key;
}

export function chunkUrls(urls, batchSize = DEFAULT_BATCH_SIZE) {
	if (!Number.isInteger(batchSize) || batchSize <= 0) {
		throw new Error(`batchSize must be a positive integer, received: ${String(batchSize)}`);
	}
	const chunks = [];
	for (let i = 0; i < urls.length; i += batchSize) {
		chunks.push(urls.slice(i, i + batchSize));
	}
	return chunks;
}

export async function submitIndexNowUrls({
	env = process.env,
	fetchImpl = fetch,
	batchSize = DEFAULT_BATCH_SIZE,
} = {}) {
	const key = getIndexNowKey(env);
	const urls = await getAllSitemapUrls(SITEMAP_URLS, fetchImpl);
	if (urls.length === 0) {
		throw new Error(`no urls found in sitemaps: ${SITEMAP_URLS.join(', ')}`);
	}

	const batches = chunkUrls(urls, batchSize);
	for (const batch of batches) {
		let response;
		try {
			response = await fetchImpl(INDEXNOW_ENDPOINT, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json; charset=utf-8',
				},
				body: JSON.stringify({
					host: SITE_HOST,
					key,
					keyLocation: `${SITE_URL}/${key}.txt`,
					urlList: batch,
				}),
			});
		} catch (error) {
			const message = redactKey(error instanceof Error ? error.message : String(error), key);
			throw new Error(`IndexNow batch submit failed: ${message}`);
		}

		if (!response.ok) {
			const responseText = redactKey(await response.text().catch(() => ''), key);
			throw new Error(`IndexNow batch submit failed with ${response.status}: ${responseText}`);
		}
	}

	return {
		submittedCount: urls.length,
		batches: batches.length,
	};
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
	submitIndexNowUrls()
		.then(({ submittedCount, batches }) => {
			console.log(`submitted ${submittedCount} urls to IndexNow in ${batches} batch(es)`);
		})
		.catch((error) => {
			console.error(error instanceof Error ? error.message : String(error));
			process.exit(1);
		});
}
