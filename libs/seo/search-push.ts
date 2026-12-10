import { isValidIndexNowKey } from './indexnow.ts';
import { SITE_DOMAIN, SITE_URL } from './site.ts';

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const BING_WEBMASTER_PUSH_ENDPOINT = 'https://ssl.bing.com/webmaster/api.svc/json/SubmitUrlbatch';
// Baidu Link Submit officially serves http://data.zz.baidu.com/urls; https:// fails TLS hostname verification.
const BAIDU_PUSH_ENDPOINT = 'http://data.zz.baidu.com/urls';
const SEARCH_PUSH_TIMEOUT_MS = 8_000;
export const INDEXNOW_MAX_URLS_PER_BATCH = 10_000;
export const BING_WEBMASTER_MAX_URLS_PER_BATCH = 500;
export const BAIDU_MAX_URLS_PER_BATCH = 2_000;

export type SearchPushEnv = Record<string, string | undefined>;

export type SearchPushOptions = {
	indexNowBatchSize?: number;
	bingWebmasterBatchSize?: number;
	baiduBatchSize?: number;
	indexNowMaxUrls?: number;
	bingWebmasterMaxUrls?: number;
	baiduMaxUrls?: number;
};

export type SearchPushChannelResult = {
	status: 'ok' | 'skipped' | 'failed';
	httpStatus?: number;
	submittedCount?: number;
	reason?: string;
	error?: string;
};

export type SearchPushReport = {
	urls: string[];
	indexNow: SearchPushChannelResult;
	bingWebmaster: SearchPushChannelResult;
	baidu: SearchPushChannelResult;
};

const XML_ENTITY_MAP: Readonly<Record<string, string>> = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&apos;': "'",
};

function decodeXmlEntities(value: string): string {
	return value
		.replace(/&(amp|lt|gt|quot|apos);/gu, (entity) => XML_ENTITY_MAP[entity] ?? entity)
		.replace(/&#x([0-9a-fA-F]+);/gu, (entity, hex: string) => {
			const codePoint = Number.parseInt(hex, 16);
			if (
				!Number.isInteger(codePoint) ||
				codePoint < 0 ||
				codePoint > 0x10ffff ||
				(codePoint >= 0xd800 && codePoint <= 0xdfff)
			) {
				return entity;
			}
			return String.fromCodePoint(codePoint);
		})
		.replace(/&#(\d+);/gu, (entity, dec: string) => {
			const codePoint = Number.parseInt(dec, 10);
			if (
				!Number.isInteger(codePoint) ||
				codePoint < 0 ||
				codePoint > 0x10ffff ||
				(codePoint >= 0xd800 && codePoint <= 0xdfff)
			) {
				return entity;
			}
			return String.fromCodePoint(codePoint);
		});
}

/**
 * Filter and deduplicate candidate URLs to valid canonical `https://` URLs on `SITE_DOMAIN`.
 */
export function normalizeSearchPushUrls(urls: ReadonlyArray<string>): string[] {
	const normalized: string[] = [];
	const seen = new Set<string>();
	for (const raw of urls) {
		const trimmed = raw.trim();
		if (!trimmed) continue;
		let parsed: URL;
		try {
			parsed = new URL(trimmed);
		} catch {
			continue;
		}
		if (parsed.protocol !== 'https:' || parsed.hostname !== SITE_DOMAIN) {
			continue;
		}
		const canonical = parsed.toString();
		if (seen.has(canonical)) continue;
		seen.add(canonical);
		normalized.push(canonical);
	}
	return normalized;
}

/**
 * Extract canonical site URLs from a leaf `<urlset>` sitemap XML (such as `public/sitemap-pages.xml`).
 */
export function extractSitemapLocUrls(xml: string): string[] {
	if (/<sitemapindex\b/iu.test(xml)) {
		throw new Error('Expected a leaf <urlset> sitemap XML, received <sitemapindex>');
	}
	const locMatches = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[([\s\S]*?)\]\]>|([^<]+?))\s*<\/loc>/giu)];
	const rawUrls = locMatches.map((match) =>
		(match[1] !== undefined ? match[1] : decodeXmlEntities(match[2] ?? '')).trim(),
	);
	return normalizeSearchPushUrls(rawUrls);
}

export function buildBlogPublishUrls(slugs: ReadonlyArray<string>): string[] {
	const urls: string[] = [];
	for (const rawSlug of slugs) {
		const cleaned = rawSlug.trim().replace(/^\/+|\/+$/g, '');
		if (!cleaned) continue;
		const normalizedSlug = cleaned.startsWith('blog/') ? cleaned.slice('blog/'.length) : cleaned;
		if (normalizedSlug) {
			urls.push(`${SITE_URL}/blog/${normalizedSlug}`);
		}
	}
	return [...new Set(urls)];
}

function applyMaxUrls(urls: ReadonlyArray<string>, maxUrls: number | undefined): string[] {
	if (maxUrls === undefined) {
		return [...urls];
	}
	if (!Number.isInteger(maxUrls) || maxUrls < 0) {
		throw new Error(`maxUrls must be a non-negative integer, received: ${String(maxUrls)}`);
	}
	return urls.slice(0, maxUrls);
}

function chunkUrls(urls: ReadonlyArray<string>, batchSize: number): string[][] {
	const size = Number.isInteger(batchSize) && batchSize > 0 ? batchSize : urls.length || 1;
	const batches: string[][] = [];
	for (let i = 0; i < urls.length; i += size) {
		batches.push(urls.slice(i, i + size));
	}
	return batches;
}

function redactSecrets(text: string, secrets: ReadonlyArray<string | undefined>): string {
	let sanitized = text.replace(/([?&](?:token|apikey)=)[^&\s'"]+/gi, '$1[REDACTED]');
	for (const rawSecret of secrets) {
		const secret = rawSecret?.trim();
		if (!secret) continue;
		sanitized = sanitized.replaceAll(secret, '[REDACTED]');
		const encoded = encodeURIComponent(secret);
		if (encoded !== secret) {
			sanitized = sanitized.replaceAll(encoded, '[REDACTED]');
		}
	}
	return sanitized;
}

async function pushIndexNow(
	urls: string[],
	rawKey: string | undefined,
	fetchImpl: typeof fetch,
	batchSize: number,
): Promise<SearchPushChannelResult> {
	const key = rawKey?.trim();
	if (!key || !isValidIndexNowKey(key)) {
		return { status: 'skipped', reason: 'missing_or_invalid_indexnow_key' };
	}

	let submittedCount = 0;
	let lastHttpStatus: number | undefined;
	for (const batch of chunkUrls(urls, batchSize)) {
		try {
			const response = await fetchImpl(INDEXNOW_ENDPOINT, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json; charset=utf-8',
				},
				body: JSON.stringify({
					host: SITE_DOMAIN,
					key,
					keyLocation: `${SITE_URL}/${key}.txt`,
					urlList: batch,
				}),
				signal: AbortSignal.timeout(SEARCH_PUSH_TIMEOUT_MS),
			});

			lastHttpStatus = response.status;
			if (!response.ok) {
				const errorText = redactSecrets(await response.text().catch(() => ''), [key]);
				console.warn(`[seo/search-push] IndexNow push failed (${response.status}): ${errorText.slice(0, 200)}`);
				return {
					status: 'failed',
					httpStatus: response.status,
					...(submittedCount > 0 ? { submittedCount } : {}),
					error: `HTTP ${response.status}`,
				};
			}

			submittedCount += batch.length;
		} catch (error) {
			const message = redactSecrets(error instanceof Error ? error.message : String(error), [key]);
			console.warn(`[seo/search-push] IndexNow push error: ${message}`);
			return {
				status: 'failed',
				...(submittedCount > 0 ? { submittedCount } : {}),
				error: message,
			};
		}
	}

	return {
		status: 'ok',
		httpStatus: lastHttpStatus,
		submittedCount,
	};
}

async function pushBaidu(
	urls: string[],
	rawToken: string | undefined,
	fetchImpl: typeof fetch,
	batchSize: number,
): Promise<SearchPushChannelResult> {
	const token = rawToken?.trim();
	if (!token) {
		return { status: 'skipped', reason: 'missing_baidu_push_token' };
	}

	const endpoint = new URL(BAIDU_PUSH_ENDPOINT);
	endpoint.searchParams.set('site', SITE_DOMAIN);
	endpoint.searchParams.set('token', token);

	let submittedCount = 0;
	let lastHttpStatus: number | undefined;
	for (const batch of chunkUrls(urls, batchSize)) {
		try {
			const response = await fetchImpl(endpoint.toString(), {
				method: 'POST',
				headers: {
					'Content-Type': 'text/plain',
				},
				body: batch.join('\n'),
				signal: AbortSignal.timeout(SEARCH_PUSH_TIMEOUT_MS),
			});

			lastHttpStatus = response.status;
			if (!response.ok) {
				const errorText = redactSecrets(await response.text().catch(() => ''), [token]);
				console.warn(
					`[seo/search-push] Baidu URL push failed (${response.status}): ${errorText.slice(0, 200)}`,
				);
				return {
					status: 'failed',
					httpStatus: response.status,
					...(submittedCount > 0 ? { submittedCount } : {}),
					error: `HTTP ${response.status}`,
				};
			}

			submittedCount += batch.length;
		} catch (error) {
			const message = redactSecrets(error instanceof Error ? error.message : String(error), [token]);
			console.warn(`[seo/search-push] Baidu URL push error: ${message}`);
			return {
				status: 'failed',
				...(submittedCount > 0 ? { submittedCount } : {}),
				error: message,
			};
		}
	}

	return {
		status: 'ok',
		httpStatus: lastHttpStatus,
		submittedCount,
	};
}

async function pushBingWebmaster(
	urls: string[],
	rawApiKey: string | undefined,
	fetchImpl: typeof fetch,
	batchSize: number,
): Promise<SearchPushChannelResult> {
	const apiKey = rawApiKey?.trim();
	if (!apiKey) {
		return { status: 'skipped', reason: 'missing_bing_webmaster_api_key' };
	}

	const endpoint = new URL(BING_WEBMASTER_PUSH_ENDPOINT);
	endpoint.searchParams.set('apikey', apiKey);

	let submittedCount = 0;
	let lastHttpStatus: number | undefined;
	for (const batch of chunkUrls(urls, batchSize)) {
		try {
			const response = await fetchImpl(endpoint.toString(), {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json; charset=utf-8',
				},
				body: JSON.stringify({
					siteUrl: SITE_URL,
					urlList: batch,
				}),
				signal: AbortSignal.timeout(SEARCH_PUSH_TIMEOUT_MS),
			});

			lastHttpStatus = response.status;
			if (!response.ok) {
				const errorText = redactSecrets(await response.text().catch(() => ''), [apiKey]);
				console.warn(
					`[seo/search-push] Bing Webmaster URL push failed (${response.status}): ${errorText.slice(0, 200)}`,
				);
				return {
					status: 'failed',
					httpStatus: response.status,
					...(submittedCount > 0 ? { submittedCount } : {}),
					error: `HTTP ${response.status}`,
				};
			}

			submittedCount += batch.length;
		} catch (error) {
			const message = redactSecrets(error instanceof Error ? error.message : String(error), [apiKey]);
			console.warn(`[seo/search-push] Bing Webmaster URL push error: ${message}`);
			return {
				status: 'failed',
				...(submittedCount > 0 ? { submittedCount } : {}),
				error: message,
			};
		}
	}

	return {
		status: 'ok',
		httpStatus: lastHttpStatus,
		submittedCount,
	};
}

async function dispatchSearchEnginePush(input: {
	reportedUrls: string[];
	indexNowUrls: string[];
	bingWebmasterUrls: string[];
	baiduUrls: string[];
	env: SearchPushEnv;
	fetchImpl: typeof fetch;
	options: SearchPushOptions;
}): Promise<SearchPushReport> {
	const indexNowBatchUrls = applyMaxUrls(input.indexNowUrls, input.options.indexNowMaxUrls);
	const bingBatchUrls = applyMaxUrls(input.bingWebmasterUrls, input.options.bingWebmasterMaxUrls);
	const baiduBatchUrls = applyMaxUrls(input.baiduUrls, input.options.baiduMaxUrls);

	const [indexNow, bingWebmaster, baidu] = await Promise.all([
		indexNowBatchUrls.length === 0
			? Promise.resolve<SearchPushChannelResult>({ status: 'skipped', reason: 'no_urls' })
			: pushIndexNow(
					indexNowBatchUrls,
					input.env['INDEXNOW_KEY'],
					input.fetchImpl,
					input.options.indexNowBatchSize ?? INDEXNOW_MAX_URLS_PER_BATCH,
				),
		bingBatchUrls.length === 0
			? Promise.resolve<SearchPushChannelResult>({ status: 'skipped', reason: 'no_urls' })
			: pushBingWebmaster(
					bingBatchUrls,
					input.env['BING_WEBMASTER_API_KEY'],
					input.fetchImpl,
					input.options.bingWebmasterBatchSize ?? BING_WEBMASTER_MAX_URLS_PER_BATCH,
				),
		baiduBatchUrls.length === 0
			? Promise.resolve<SearchPushChannelResult>({ status: 'skipped', reason: 'no_urls' })
			: pushBaidu(
					baiduBatchUrls,
					input.env['BAIDU_PUSH_TOKEN'],
					input.fetchImpl,
					input.options.baiduBatchSize ?? BAIDU_MAX_URLS_PER_BATCH,
				),
	]);

	const skippedChannels: string[] = [];
	if (indexNow.status === 'skipped') {
		skippedChannels.push(`indexNow (${indexNow.reason ?? 'unconfigured'})`);
	}
	if (bingWebmaster.status === 'skipped') {
		skippedChannels.push(`bingWebmaster (${bingWebmaster.reason ?? 'unconfigured'})`);
	}
	if (baidu.status === 'skipped') {
		skippedChannels.push(`baidu (${baidu.reason ?? 'unconfigured'})`);
	}
	if (skippedChannels.length > 0) {
		console.warn(
			`[seo/search-push] skipped unconfigured channel(s) for ${input.reportedUrls.length} URL(s): ${skippedChannels.join(', ')}`,
		);
	}

	return { urls: input.reportedUrls, indexNow, bingWebmaster, baidu };
}

/**
 * Notify Bing IndexNow, Bing Webmaster URL Submission API, and Baidu Push API for an explicit list of canonical
 * site URLs (for example non-blog static pages extracted from `public/sitemap-pages.xml`).
 */
export async function notifySearchEnginesForUrls(
	urls: ReadonlyArray<string>,
	env: SearchPushEnv = process.env,
	fetchImpl: typeof fetch = fetch,
	options: SearchPushOptions = {},
): Promise<SearchPushReport> {
	const canonicalUrls = normalizeSearchPushUrls(urls);
	if (canonicalUrls.length === 0) {
		return {
			urls: [],
			indexNow: { status: 'skipped', reason: 'no_urls' },
			bingWebmaster: { status: 'skipped', reason: 'no_urls' },
			baidu: { status: 'skipped', reason: 'no_urls' },
		};
	}

	return dispatchSearchEnginePush({
		reportedUrls: canonicalUrls,
		indexNowUrls: canonicalUrls,
		bingWebmasterUrls: canonicalUrls,
		baiduUrls: canonicalUrls,
		env,
		fetchImpl,
		options,
	});
}

/**
 * Notify Bing IndexNow, Bing Webmaster URL Submission API, and Baidu Push API after blog articles are published.
 * Never throws: unconfigured channels are skipped with a warning log, and push failures never block CMS publishing.
 */
export async function notifySearchEnginesOnBlogPublish(
	slugs: ReadonlyArray<string>,
	env: SearchPushEnv = process.env,
	fetchImpl: typeof fetch = fetch,
	options: SearchPushOptions = {},
): Promise<SearchPushReport> {
	const articleUrls = buildBlogPublishUrls(slugs);
	if (articleUrls.length === 0) {
		return {
			urls: [],
			indexNow: { status: 'skipped', reason: 'no_urls' },
			bingWebmaster: { status: 'skipped', reason: 'no_urls' },
			baidu: { status: 'skipped', reason: 'no_urls' },
		};
	}

	const indexNowUrls = [`${SITE_URL}/blog`, ...articleUrls];
	return dispatchSearchEnginePush({
		reportedUrls: articleUrls,
		indexNowUrls,
		bingWebmasterUrls: articleUrls,
		baiduUrls: articleUrls,
		env,
		fetchImpl,
		options,
	});
}
