export const DEFAULT_ASSET_CHECK_PAGES: readonly string[] = [
	'/',
	'/pricing/payg',
	'/products/launchpad',
	'/products/devbox',
	'/products/database',
	'/products/aiproxy',
	'/products/app-store',
	'/about-us',
	'/blog',
];

export const ASSET_ALERT_FAILURE_THRESHOLD = 2;
const ASSET_ALERT_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const ASSET_MAX_CHECKED = 60;
const ASSET_FETCH_CONCURRENCY = 8;
const ASSET_FETCH_TIMEOUT_MS = 15_000;
const BLOG_INDEX_PATH = '/blog';
const BLOG_LINK_LIMIT = 3;
const BLOG_LINK_PATTERN = /href="\/blog\/([a-z0-9][a-z0-9-]{1,120})"/gu;
const BLOG_LINK_EXCLUDED_SLUGS = new Set(['page', 'category']);
const MEDIA_URL_PATTERN = /\/_next\/static\/media\/[^\s"'<>\\),]+/gu;
const OPTIMIZER_URL_PATTERN = /\/_next\/image\?[^\s"'<>\\]+/gu;
const IMAGE_MEDIA_EXT_PATTERN = /\.(?:png|jpe?g|webp|gif|avif|svg|ico|bmp|tiff?)$/iu;
const REMOTE_IMG_SRC_PATTERN = /<img\b[^>]*\bsrc=["'](https?:\/\/[^"']+)["'][^>]*>/giu;

export type AssetFailure = { url: string; status: number | 'error'; reason: string };

export type AssetHealthResult = {
	checkedPages: number;
	pageFailures: string[];
	checkedAssets: number;
	failedAssets: AssetFailure[];
	optimizerChecked: number;
	failedOptimizerUrls: AssetFailure[];
	svgOptimizerUrls: string[];
	summary: string;
};

export type AssetHealthState = { lastAlertAtMs: number | null; alerted: boolean };

export function createInitialAssetHealthState(): AssetHealthState {
	return { lastAlertAtMs: null, alerted: false };
}

function stripHtmlEscapeResidue(url: string): string {
	const decoded = url.replaceAll('&amp;', '&');
	return decoded.replace(/&(?:amp|am|a)?$/u, '');
}

function dedupeUrls(matches: RegExpExecArray[], stripTrailingComma: boolean): string[] {
	const seen = new Set<string>();
	const urls: string[] = [];
	for (const match of matches) {
		let candidate = stripHtmlEscapeResidue(match[0] ?? '');
		if (stripTrailingComma) {
			candidate = candidate.replace(/,+$/u, '');
		}
		if (!seen.has(candidate)) {
			seen.add(candidate);
			urls.push(candidate);
		}
	}
	return urls;
}

export function extractPageAssetUrls(html: string): { mediaUrls: string[]; optimizerUrls: string[] } {
	// React flight 数据里的路径是 JSON 转义形式（\/_next\/...），先归一成普通路径再匹配。
	const normalized = html.replaceAll('\\/', '/');
	const mediaMatches = [...normalized.matchAll(MEDIA_URL_PATTERN)];
	const optimizerMatches = [...normalized.matchAll(OPTIMIZER_URL_PATTERN)];
	return {
		mediaUrls: dedupeUrls(mediaMatches, false).filter((url) => {
			const pathOnly = url.split(/[?#]/u, 1)[0] ?? url;
			return IMAGE_MEDIA_EXT_PATTERN.test(pathOnly);
		}),
		optimizerUrls: dedupeUrls(optimizerMatches, true).filter((url) => url.startsWith('/_next/image?')),
	};
}

export function extractRemoteImageUrls(html: string): string[] {
	const normalized = html.replaceAll('\\/', '/');
	const seen = new Set<string>();
	for (const match of normalized.matchAll(REMOTE_IMG_SRC_PATTERN)) {
		const candidate = (match[1] ?? '').replaceAll('&amp;', '&');
		if (candidate) seen.add(candidate);
	}
	return [...seen];
}

export function findSvgOptimizerUrls(optimizerUrls: string[]): string[] {
	const hits: string[] = [];
	for (const candidate of optimizerUrls) {
		let target: string | null;
		try {
			target = new URL(candidate, 'https://example.invalid').searchParams.get('url');
		} catch {
			target = null;
		}
		if (!target) {
			continue;
		}
		const bare = target.split(/[?#]/u, 1)[0] ?? target;
		let decoded = bare;
		try {
			decoded = decodeURIComponent(bare);
		} catch {
			decoded = bare;
		}
		if (decoded.toLowerCase().endsWith('.svg')) {
			hits.push(candidate);
		}
	}
	return hits;
}

async function mapWithConcurrency<T, R>(
	items: readonly T[],
	limit: number,
	worker: (item: T) => Promise<R>,
): Promise<R[]> {
	const results: R[] = new Array(items.length);
	let cursor = 0;
	const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (cursor < items.length) {
			const index = cursor;
			cursor += 1;
			results[index] = await worker(items[index] as T);
		}
	});
	await Promise.all(runners);
	return results;
}

type PageFetchOutcome = { path: string; ok: boolean; html?: string; failure?: string };

async function fetchPageHtml(pagePath: string, base: string, fetchImpl: typeof fetch): Promise<PageFetchOutcome> {
	try {
		const response = await fetchImpl(`${base}${pagePath}`, {
			cache: 'no-store',
			headers: { 'cache-control': 'no-cache' },
			signal: AbortSignal.timeout(ASSET_FETCH_TIMEOUT_MS),
		});
		if (!response.ok) {
			await response.body?.cancel().catch(() => {});
			return { path: pagePath, ok: false, failure: `${pagePath} HTTP ${response.status}` };
		}
		return { path: pagePath, ok: true, html: await response.text() };
	} catch (error) {
		return {
			path: pagePath,
			ok: false,
			failure: `${pagePath} ${error instanceof Error ? error.name : 'fetch error'}`,
		};
	}
}

function extractBlogPostLinks(html: string): string[] {
	const links: string[] = [];
	const seen = new Set<string>();
	for (const match of html.matchAll(BLOG_LINK_PATTERN)) {
		const slug = match[1];
		if (!slug || BLOG_LINK_EXCLUDED_SLUGS.has(slug) || seen.has(slug)) {
			continue;
		}
		seen.add(slug);
		links.push(`${BLOG_INDEX_PATH}/${slug}`);
		if (links.length >= BLOG_LINK_LIMIT) {
			break;
		}
	}
	return links;
}

function buildSummaryLine(
	checkedPages: number,
	pageFailures: number,
	checkedAssets: number,
	failedAssets: number,
	failedOptimizerUrls: number,
	svgOptimizerUrls: number,
): string {
	return (
		`[asset-health] pages=${checkedPages} pageFailures=${pageFailures} ` +
		`assets=${checkedAssets} failed=${failedAssets} optimizerFailed=${failedOptimizerUrls} ` +
		`svgOptimizer=${svgOptimizerUrls} problems=${pageFailures + failedAssets + svgOptimizerUrls}`
	);
}

export async function runAssetHealthCheck(options: {
	baseUrl: string;
	fetchImpl?: typeof fetch;
	pagePaths?: readonly string[];
	threshold?: number;
	remoteImagePrefixes?: readonly string[];
	notify?: (text: string) => Promise<void>;
	state?: AssetHealthState;
	nowMs?: number;
	logger?: Pick<Console, 'warn' | 'error'>;
}): Promise<{ result: AssetHealthResult; state: AssetHealthState }> {
	const fetchImpl = options.fetchImpl ?? fetch;
	const nowMs = options.nowMs ?? Date.now();
	const threshold = options.threshold ?? ASSET_ALERT_FAILURE_THRESHOLD;
	const logger = options.logger ?? console;
	const state = options.state ?? createInitialAssetHealthState();
	const base = options.baseUrl.replace(/^\/+/u, '').replace(/\/+$/u, '');

	const requestedPages = [...new Set(options.pagePaths ?? DEFAULT_ASSET_CHECK_PAGES)];
	const pageOutcomes: PageFetchOutcome[] = await mapWithConcurrency(requestedPages, ASSET_FETCH_CONCURRENCY, (path) =>
		fetchPageHtml(path, base, fetchImpl),
	);

	const blogIndex = pageOutcomes.find((outcome) => outcome.path === BLOG_INDEX_PATH && outcome.ok);
	if (blogIndex?.html) {
		const postLinks = extractBlogPostLinks(blogIndex.html).filter(
			(link) => !requestedPages.some((page) => page.split('?')[0] === link),
		);
		if (postLinks.length > 0) {
			const postOutcomes = await mapWithConcurrency(postLinks, ASSET_FETCH_CONCURRENCY, (path) =>
				fetchPageHtml(path, base, fetchImpl),
			);
			pageOutcomes.push(...postOutcomes);
		}
	}

	const rawBlogBase = process.env['BLOG_S3_PUBLIC_BASE_URL']?.trim().replace(/\/+$/, '');
	const remotePrefixes = options.remoteImagePrefixes ?? (rawBlogBase ? [`${rawBlogBase}/blog/images/`] : []);
	const mediaSet = new Set<string>();
	const optimizerSet = new Set<string>();
	const remoteImageSet = new Set<string>();
	for (const outcome of pageOutcomes) {
		if (!outcome.ok || !outcome.html) {
			continue;
		}
		const { mediaUrls, optimizerUrls } = extractPageAssetUrls(outcome.html);
		for (const url of mediaUrls) {
			mediaSet.add(url);
		}
		for (const url of optimizerUrls) {
			optimizerSet.add(url);
		}
		for (const url of extractRemoteImageUrls(outcome.html)) {
			if (!remotePrefixes.some((prefix) => url.startsWith(prefix))) continue;
			const pathOnly = url.split(/[?#]/u, 1)[0] ?? url;
			if (IMAGE_MEDIA_EXT_PATTERN.test(pathOnly)) {
				remoteImageSet.add(url);
			}
		}
	}

	const assetOrder = [...optimizerSet, ...remoteImageSet, ...mediaSet];
	const checkedAssets = [...new Set(assetOrder)].slice(0, ASSET_MAX_CHECKED);
	const svgOptimizerUrls = findSvgOptimizerUrls([...optimizerSet]);

	const pageFailures = pageOutcomes
		.filter((outcome) => !outcome.ok)
		.map((outcome) => outcome.failure ?? outcome.path);

	const failedAssets: AssetFailure[] = [];
	const assetProbe = async (assetPath: string): Promise<void> => {
		try {
			const requestUrl = /^https?:\/\//iu.test(assetPath) ? assetPath : `${base}${assetPath}`;
			const response = await fetchImpl(requestUrl, {
				cache: 'no-store',
				headers: { 'cache-control': 'no-cache' },
				signal: AbortSignal.timeout(ASSET_FETCH_TIMEOUT_MS),
			});
			const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
			if (response.ok && contentType.startsWith('image/')) {
				await response.arrayBuffer().catch(() => {});
				return;
			}
			await response.arrayBuffer().catch(() => {});
			failedAssets.push({
				url: assetPath,
				status: response.status,
				reason: response.ok ? `content-type ${contentType || 'missing'}` : `HTTP ${response.status}`,
			});
		} catch (error) {
			failedAssets.push({
				url: assetPath,
				status: 'error',
				reason: error instanceof Error ? error.name : 'fetch error',
			});
		}
	};
	await mapWithConcurrency(checkedAssets, ASSET_FETCH_CONCURRENCY, assetProbe);

	const failedOptimizerUrls = failedAssets.filter((failure) => optimizerSet.has(failure.url));
	const problems = pageFailures.length + failedAssets.length + svgOptimizerUrls.length;
	const summary = buildSummaryLine(
		pageOutcomes.length,
		pageFailures.length,
		checkedAssets.length,
		failedAssets.length,
		failedOptimizerUrls.length,
		svgOptimizerUrls.length,
	);
	logger.warn(summary);

	let nextState: AssetHealthState;
	if (problems >= threshold) {
		nextState = { lastAlertAtMs: state.lastAlertAtMs, alerted: true };
		const shouldDeliver =
			Boolean(options.notify) &&
			(state.lastAlertAtMs === null || nowMs - state.lastAlertAtMs >= ASSET_ALERT_COOLDOWN_MS);
		if (options.notify && shouldDeliver) {
			const details = [
				...pageFailures,
				...failedAssets.map((failure) => `${failure.url}: ${failure.reason}`),
				...svgOptimizerUrls,
			]
				.slice(0, 5)
				.map((entry) => `- ${entry}`)
				.join('\n');
			const text =
				`[官网图片/优化器告警] 页面 ${pageOutcomes.length} 页、资产 ${checkedAssets.length} 个，` +
				`失败 ${failedAssets.length}（其中优化器 ${failedOptimizerUrls.length}）、SVG 优化器引用 ${svgOptimizerUrls.length}、` +
				`页面失败 ${pageFailures.length}。\n${summary}\n${details}\n请检查发布后资源/HTML 不同步或静态资源异常。`;
			try {
				await options.notify(text);
				nextState = { alerted: true, lastAlertAtMs: nowMs };
			} catch (error) {
				logger.error(
					`[asset-health] alert delivery failed: ${error instanceof Error ? error.message : String(error)}`,
				);
			}
		}
	} else if (problems === 0) {
		if (state.alerted && state.lastAlertAtMs !== null && options.notify) {
			try {
				await options.notify('[官网图片/优化器恢复] 小时检查已恢复正常，失败数 0');
				nextState = { alerted: false, lastAlertAtMs: null };
			} catch (error) {
				logger.error(
					`[asset-health] recovery delivery failed: ${error instanceof Error ? error.message : String(error)}`,
				);
				nextState = { alerted: true, lastAlertAtMs: state.lastAlertAtMs };
			}
		} else {
			nextState = { alerted: false, lastAlertAtMs: null };
		}
	} else {
		// 0 < problems < threshold: degraded below alert threshold — never claim recovery or clear incident state.
		nextState = { alerted: state.alerted, lastAlertAtMs: state.lastAlertAtMs };
	}

	return {
		result: {
			checkedPages: pageOutcomes.length,
			pageFailures,
			checkedAssets: checkedAssets.length,
			failedAssets,
			optimizerChecked: checkedAssets.filter((url) => optimizerSet.has(url)).length,
			failedOptimizerUrls,
			svgOptimizerUrls,
			summary,
		},
		state: nextState,
	};
}
