import fs from 'node:fs/promises';
import path from 'node:path';
import { type BlogCatalogResult, defaultBlogCatalogReader } from '../blog/catalog.ts';
import { isVibegameEnabled } from '../vibegame/config.ts';
import { SITE_URL } from './site.ts';
import {
	buildBlogSitemapEntries,
	buildXmlSitemapResponse,
	computeLatestLastModified,
	DYNAMIC_SITEMAP_CACHE_CONTROL,
	removeVibegameSitemapEntry,
	renderSitemapIndexXml,
	renderSitemapUrlsetXml,
	STATIC_SITEMAP_CACHE_CONTROL,
} from './sitemap.ts';

export const CHILD_SITEMAP_URLS = [`${SITE_URL}/sitemap-pages.xml`, `${SITE_URL}/blog/sitemap.xml`] as const;

export type SitemapProxyDeps = {
	getBlogCatalog?: () => Promise<BlogCatalogResult>;
	getStaticSitemapXml?: () => Promise<string>;
	defaultLocale?: string;
	locales?: ReadonlyArray<string>;
	vibegameEnabled?: boolean;
};

const SITEMAP_INDEX_XML = renderSitemapIndexXml(CHILD_SITEMAP_URLS.map((loc) => ({ loc })));
let cachedStaticSitemapXml: string | null = null;

async function readDefaultStaticSitemapXml(): Promise<string> {
	if (cachedStaticSitemapXml !== null && process.env['NODE_ENV'] !== 'development') {
		return cachedStaticSitemapXml;
	}
	const filePath = path.join(process.cwd(), 'public', 'sitemap-pages.xml');
	const xml = await fs.readFile(filePath, 'utf8');
	cachedStaticSitemapXml = xml;
	return xml;
}

function extractLastModifiedDatesFromXml(xml: string): string[] {
	const dates: string[] = [];
	for (const match of xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/gu)) {
		if (match[1]) {
			dates.push(match[1]);
		}
	}
	return dates;
}

/**
 * Serve `/sitemap.xml` (sitemapindex), `/sitemap-pages.xml`, and `/blog/sitemap.xml` directly from
 * `proxy.ts` so Next.js App Router's `BaseServer.setVaryHeader` never attaches RSC `Vary` headers
 * (`vary: rsc, next-router-state-tree, ...`) and crawlers receive stable caching, ETag,
 * Last-Modified, 304 revalidation, and fail-closed 503 semantics.
 */
export async function createSitemapProxyResponse(
	request: Request,
	deps: SitemapProxyDeps = {},
): Promise<Response | null> {
	const { pathname } = new URL(request.url);

	if (pathname === '/sitemap.xml') {
		return buildXmlSitemapResponse({
			xml: SITEMAP_INDEX_XML,
			method: request.method,
			cacheControl: DYNAMIC_SITEMAP_CACHE_CONTROL,
			ifNoneMatch: request.headers.get('if-none-match'),
			ifModifiedSince: request.headers.get('if-modified-since'),
		});
	}

	if (pathname === '/sitemap-pages.xml') {
		const method = request.method.toUpperCase();
		if (method !== 'GET' && method !== 'HEAD') {
			return buildXmlSitemapResponse({
				xml: '',
				method,
				cacheControl: STATIC_SITEMAP_CACHE_CONTROL,
			});
		}

		const getStaticSitemapXml = deps.getStaticSitemapXml ?? readDefaultStaticSitemapXml;
		const vibegameEnabled = deps.vibegameEnabled ?? isVibegameEnabled();
		try {
			const sourceXml = await getStaticSitemapXml();
			const xml = vibegameEnabled ? sourceXml : removeVibegameSitemapEntry(sourceXml);
			const lastModified = computeLatestLastModified(extractLastModifiedDatesFromXml(xml));
			return buildXmlSitemapResponse({
				xml,
				method,
				cacheControl: vibegameEnabled ? STATIC_SITEMAP_CACHE_CONTROL : 'no-store',
				lastModified,
				ifNoneMatch: request.headers.get('if-none-match'),
				ifModifiedSince: request.headers.get('if-modified-since'),
			});
		} catch (error) {
			console.error('[sitemap-pages.xml] failed to load prebuilt static sitemap', error);
			return new Response('Service Unavailable', {
				status: 503,
				headers: {
					'Content-Type': 'text/plain; charset=utf-8',
					'Cache-Control': 'no-store',
				},
			});
		}
	}

	if (pathname !== '/blog/sitemap.xml') {
		return null;
	}

	const method = request.method.toUpperCase();
	if (method !== 'GET' && method !== 'HEAD') {
		return buildXmlSitemapResponse({
			xml: '',
			method,
			cacheControl: DYNAMIC_SITEMAP_CACHE_CONTROL,
		});
	}

	const getBlogCatalog = deps.getBlogCatalog ?? (() => defaultBlogCatalogReader.getCatalog());
	const defaultLocale = deps.defaultLocale ?? 'zh';
	const locales = deps.locales ?? ['zh'];

	try {
		const { catalog } = await getBlogCatalog();
		const sortedPosts = [...catalog.posts].sort((a, b) => {
			const dateDiff = b.date.localeCompare(a.date);
			return dateDiff !== 0 ? dateDiff : a.slug.localeCompare(b.slug);
		});

		const blogPosts = locales.flatMap((locale) => {
			const prefix = locale === defaultLocale ? '' : `/${locale}`;
			return sortedPosts.map((post) => {
				const rawUrl = post.url.startsWith('/') ? post.url : `/blog/${post.slug}`;
				const localizedUrl =
					prefix && rawUrl !== `/${locale}` && !rawUrl.startsWith(`/${locale}/`)
						? `${prefix}${rawUrl}`
						: rawUrl;
				return {
					url: localizedUrl,
					date: post.date,
				};
			});
		});

		const categoryLatestDate = new Map<string, string>();
		for (const post of sortedPosts) {
			const categorySlug = post.categorySlug?.trim();
			if (!categorySlug) continue;
			const existingDate = categoryLatestDate.get(categorySlug);
			if (!existingDate || post.date.localeCompare(existingDate) > 0) {
				categoryLatestDate.set(categorySlug, post.date);
			}
		}

		const blogCategories = locales.flatMap((locale) => {
			const prefix = locale === defaultLocale ? '' : `/${locale}`;
			return Array.from(categoryLatestDate.entries())
				.sort(([slugA], [slugB]) => slugA.localeCompare(slugB))
				.map(([categorySlug, date]) => ({
					url: `${prefix}/blog/category/${categorySlug}`,
					date,
				}));
		});

		const entries = buildBlogSitemapEntries({
			siteUrl: SITE_URL,
			defaultLocale,
			locales,
			blogPosts,
			blogCategories,
		});
		const xml = renderSitemapUrlsetXml(entries);
		const lastModified = computeLatestLastModified([
			catalog.generatedAt,
			...entries.map((entry) => entry.lastModified),
		]);

		return buildXmlSitemapResponse({
			xml,
			method,
			cacheControl: DYNAMIC_SITEMAP_CACHE_CONTROL,
			lastModified,
			ifNoneMatch: request.headers.get('if-none-match'),
			ifModifiedSince: request.headers.get('if-modified-since'),
		});
	} catch (error) {
		console.error('[blog/sitemap.xml] failed to build blog sitemap from blog storage', error);
		return new Response('Service Unavailable', {
			status: 503,
			headers: {
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'no-store',
			},
		});
	}
}
