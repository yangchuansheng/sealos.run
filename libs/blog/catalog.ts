import {
	BLOG_SLUG_PATTERN,
	type BlogCatalog,
	type BlogPostSnapshot,
	blogCatalogSchema,
	blogPostSnapshotSchema,
} from './schema.ts';
import { BLOG_CATALOG_KEY, BLOG_POST_KEY } from './storage.ts';

export const DEFAULT_BLOG_CACHE_TTL_MS = 30_000;
export const DEFAULT_BLOG_POST_CACHE_MAX = 200;
export const BLOG_READ_TIMEOUT_MS = 5_000;

export class BlogStorageUnavailableError extends Error {
	constructor(message: string, options?: { cause?: unknown }) {
		super(message, options);
		this.name = 'BlogStorageUnavailableError';
	}
}

export type BlogCatalogReaderDeps = {
	baseUrl?: () => string | null;
	fetch?: typeof fetch;
	now?: () => number;
	ttlMs?: number;
	maxPosts?: number;
};

export type BlogCatalogResult = {
	catalog: BlogCatalog;
	version: string;
};

export type BlogCatalogReader = {
	getCatalog(): Promise<BlogCatalogResult>;
	getPost(slug: string): Promise<BlogPostSnapshot | null>;
	invalidate(slug?: string): void;
};

type CatalogCacheEntry = {
	catalog: BlogCatalog;
	etag: string | null;
	version: string;
	expiresAt: number;
};

type PostCacheEntry = {
	snapshot: BlogPostSnapshot;
	etag: string | null;
	expiresAt: number;
};

function defaultBaseUrl(): string | null {
	const raw = process.env['BLOG_S3_PUBLIC_BASE_URL']?.trim();
	return raw ? raw : null;
}

export function createBlogCatalogReader(deps: BlogCatalogReaderDeps = {}): BlogCatalogReader {
	const getBaseUrl = deps.baseUrl ?? defaultBaseUrl;
	const fetchImpl = deps.fetch ?? fetch;
	const now = deps.now ?? Date.now;
	const ttlMs = deps.ttlMs ?? DEFAULT_BLOG_CACHE_TTL_MS;
	const maxPosts = Math.max(1, deps.maxPosts ?? DEFAULT_BLOG_POST_CACHE_MAX);

	let catalogEntry: CatalogCacheEntry | null = null;
	let catalogEpoch = 0;
	let catalogInFlight: Promise<BlogCatalogResult> | null = null;

	const postCache = new Map<string, PostCacheEntry>();
	const postEpochs = new Map<string, number>();
	let globalPostEpoch = 0;
	const postInFlight = new Map<string, Promise<BlogPostSnapshot | null>>();

	function resolveBaseUrl(): string {
		const raw = getBaseUrl()?.trim().replace(/\/+$/, '');
		if (!raw) {
			throw new BlogStorageUnavailableError('BLOG_S3_PUBLIC_BASE_URL is not configured');
		}
		return raw;
	}

	function setPostLru(slug: string, entry: PostCacheEntry): void {
		postCache.delete(slug);
		postCache.set(slug, entry);
		while (postCache.size > maxPosts) {
			const oldest = postCache.keys().next().value;
			if (oldest === undefined) break;
			postCache.delete(oldest);
		}
	}

	function getPostEpoch(slug: string): string {
		return `${globalPostEpoch}:${postEpochs.get(slug) ?? 0}`;
	}

	async function fetchWithTimeout(url: string, etag: string | null): Promise<Response> {
		const headers: Record<string, string> = {};
		if (etag) {
			headers['if-none-match'] = etag;
		}
		try {
			// Omit explicit no-store fetch caching because Next.js 16 treats it as a dynamic opt-out
			// that disables ISR caching for blog routes; freshness is governed by this reader's 30s TTL + ETag cache
			// alongside route-level `revalidate = 30` and on-demand `revalidatePath`.
			return await fetchImpl(url, {
				method: 'GET',
				redirect: 'error',
				headers,
				signal: AbortSignal.timeout(BLOG_READ_TIMEOUT_MS),
			});
		} catch (error) {
			throw new BlogStorageUnavailableError(`博客对象存储请求失败（${url}）`, { cause: error });
		}
	}

	async function getCatalog(): Promise<BlogCatalogResult> {
		const baseUrl = resolveBaseUrl();
		const currentMs = now();
		if (catalogEntry && currentMs < catalogEntry.expiresAt) {
			return { catalog: catalogEntry.catalog, version: catalogEntry.version };
		}
		if (catalogInFlight) {
			return catalogInFlight;
		}

		const prior = catalogEntry;
		const startEpoch = catalogEpoch;
		const promise = (async (): Promise<BlogCatalogResult> => {
			const response = await fetchWithTimeout(`${baseUrl}/${BLOG_CATALOG_KEY}`, prior?.etag ?? null);
			if (response.status === 304 && prior) {
				const nextEtag = response.headers.get('etag') ?? prior.etag;
				const nextVersion = nextEtag ?? prior.catalog.generatedAt;
				const refreshed: CatalogCacheEntry = {
					catalog: prior.catalog,
					etag: nextEtag,
					version: nextVersion,
					expiresAt: now() + ttlMs,
				};
				if (catalogEpoch === startEpoch) {
					catalogEntry = refreshed;
				}
				return { catalog: refreshed.catalog, version: refreshed.version };
			}

			if (!response.ok) {
				throw new BlogStorageUnavailableError(`博客目录不可用（HTTP ${response.status}）`);
			}

			let rawJson: unknown;
			try {
				rawJson = await response.json();
			} catch (error) {
				throw new BlogStorageUnavailableError('博客目录返回了非法的 JSON', { cause: error });
			}

			const parsed = blogCatalogSchema.safeParse(rawJson);
			if (!parsed.success) {
				throw new BlogStorageUnavailableError(`博客目录 Schema 校验失败：${parsed.error.message}`);
			}

			const etag = response.headers.get('etag');
			const version = etag ?? parsed.data.generatedAt;
			const nextEntry: CatalogCacheEntry = {
				catalog: parsed.data,
				etag,
				version,
				expiresAt: now() + ttlMs,
			};
			if (catalogEpoch === startEpoch) {
				catalogEntry = nextEntry;
			}
			return { catalog: nextEntry.catalog, version: nextEntry.version };
		})();

		catalogInFlight = promise;
		try {
			return await promise;
		} finally {
			if (catalogInFlight === promise) {
				catalogInFlight = null;
			}
		}
	}

	async function getPost(slug: string): Promise<BlogPostSnapshot | null> {
		const baseUrl = resolveBaseUrl();
		if (!BLOG_SLUG_PATTERN.test(slug)) {
			return null;
		}

		const currentMs = now();
		const cached = postCache.get(slug);
		if (cached && currentMs < cached.expiresAt) {
			setPostLru(slug, cached);
			return cached.snapshot;
		}

		const existingPromise = postInFlight.get(slug);
		if (existingPromise) {
			return existingPromise;
		}

		const startEpoch = getPostEpoch(slug);
		const promise = (async (): Promise<BlogPostSnapshot | null> => {
			const response = await fetchWithTimeout(`${baseUrl}/${BLOG_POST_KEY(slug)}`, cached?.etag ?? null);
			if (response.status === 304 && cached) {
				const nextEtag = response.headers.get('etag') ?? cached.etag;
				const refreshed: PostCacheEntry = {
					snapshot: cached.snapshot,
					etag: nextEtag,
					expiresAt: now() + ttlMs,
				};
				if (getPostEpoch(slug) === startEpoch) {
					setPostLru(slug, refreshed);
				}
				return refreshed.snapshot;
			}

			if (response.status === 404) {
				if (getPostEpoch(slug) === startEpoch) {
					postCache.delete(slug);
				}
				return null;
			}

			if (!response.ok) {
				throw new BlogStorageUnavailableError(`博客文章读取失败（slug=${slug}, HTTP ${response.status}）`);
			}

			let rawJson: unknown;
			try {
				rawJson = await response.json();
			} catch (error) {
				throw new BlogStorageUnavailableError(`博客文章返回了非法的 JSON（slug=${slug}）`, { cause: error });
			}

			const parsed = blogPostSnapshotSchema.safeParse(rawJson);
			if (!parsed.success) {
				throw new BlogStorageUnavailableError(
					`博客文章 Schema 校验失败（slug=${slug}）：${parsed.error.message}`,
				);
			}

			const nextEntry: PostCacheEntry = {
				snapshot: parsed.data,
				etag: response.headers.get('etag'),
				expiresAt: now() + ttlMs,
			};
			if (getPostEpoch(slug) === startEpoch) {
				setPostLru(slug, nextEntry);
			}
			return nextEntry.snapshot;
		})();

		postInFlight.set(slug, promise);
		try {
			return await promise;
		} finally {
			if (postInFlight.get(slug) === promise) {
				postInFlight.delete(slug);
			}
		}
	}

	function invalidate(slug?: string): void {
		if (slug) {
			postCache.delete(slug);
			postEpochs.set(slug, (postEpochs.get(slug) ?? 0) + 1);
			postInFlight.delete(slug);
			return;
		}
		catalogEntry = null;
		catalogEpoch += 1;
		catalogInFlight = null;
		postCache.clear();
		postEpochs.clear();
		globalPostEpoch += 1;
		postInFlight.clear();
	}

	return {
		getCatalog,
		getPost,
		invalidate,
	};
}

const globalForBlogCatalog = globalThis as typeof globalThis & {
	sealosDefaultBlogCatalogReader?: BlogCatalogReader;
};

function getDefaultBlogCatalogReader(): BlogCatalogReader {
	if (!globalForBlogCatalog.sealosDefaultBlogCatalogReader) {
		globalForBlogCatalog.sealosDefaultBlogCatalogReader = createBlogCatalogReader();
	}
	return globalForBlogCatalog.sealosDefaultBlogCatalogReader;
}

export const defaultBlogCatalogReader: BlogCatalogReader = getDefaultBlogCatalogReader();

export function invalidateBlogCache(slug?: string): void {
	defaultBlogCatalogReader.invalidate(slug);
}
