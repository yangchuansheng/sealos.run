import { isValidIndexNowKey } from './indexnow.ts';
import { SITE_DOMAIN, SITE_URL } from './site.ts';

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const BING_WEBMASTER_PUSH_ENDPOINT = 'https://ssl.bing.com/webmaster/api.svc/json/SubmitUrlbatch';
const BAIDU_PUSH_ENDPOINT = 'https://data.zz.baidu.com/urls';
const SEARCH_PUSH_TIMEOUT_MS = 8_000;
export const INDEXNOW_MAX_URLS_PER_BATCH = 10_000;
export const BING_WEBMASTER_MAX_URLS_PER_BATCH = 500;
export const BAIDU_MAX_URLS_PER_BATCH = 2_000;

export type SearchPushEnv = Record<string, string | undefined>;

export type SearchPushOptions = {
	indexNowBatchSize?: number;
	bingWebmasterBatchSize?: number;
	baiduBatchSize?: number;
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
	const [indexNow, bingWebmaster, baidu] = await Promise.all([
		pushIndexNow(
			indexNowUrls,
			env['INDEXNOW_KEY'],
			fetchImpl,
			options.indexNowBatchSize ?? INDEXNOW_MAX_URLS_PER_BATCH,
		),
		pushBingWebmaster(
			articleUrls,
			env['BING_WEBMASTER_API_KEY'],
			fetchImpl,
			options.bingWebmasterBatchSize ?? BING_WEBMASTER_MAX_URLS_PER_BATCH,
		),
		pushBaidu(articleUrls, env['BAIDU_PUSH_TOKEN'], fetchImpl, options.baiduBatchSize ?? BAIDU_MAX_URLS_PER_BATCH),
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
			`[seo/search-push] skipped unconfigured channel(s) for ${articleUrls.length} URL(s): ${skippedChannels.join(', ')}`,
		);
	}

	return { urls: articleUrls, indexNow, bingWebmaster, baidu };
}
