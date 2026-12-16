import { createHash } from 'node:crypto';
import type { MetadataRoute } from 'next';
import { COMPARE_HUB_PATH } from '../compare/constants.ts';
import { getCompareHubLastModified } from '../compare/hub.ts';
import { COMPARE_PAGES, getComparePagePath } from '../compare/registry.ts';
import { getSkillsAgentPath, SKILLS_AGENT_ENTRIES, SKILLS_HUB_PATH } from '../skills/agents.ts';

const SKILLS_SITEMAP_ROUTES: ReadonlyArray<{
	path: string;
	lastModified: string;
	changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
	priority: number;
}> = [
	{
		path: SKILLS_HUB_PATH,
		lastModified: '2026-12-15T00:00:00Z',
		changeFrequency: 'weekly',
		priority: 0.9,
	},
	...SKILLS_AGENT_ENTRIES.map((entry) => ({
		path: getSkillsAgentPath(entry.slug),
		lastModified: entry.lastModified,
		changeFrequency: 'weekly' as const,
		priority: 0.8,
	})),
];

const COMPARE_SITEMAP_ROUTES: ReadonlyArray<{
	path: string;
	lastModified: string;
	changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
	priority: number;
}> = [
	{
		path: COMPARE_HUB_PATH,
		lastModified: getCompareHubLastModified(COMPARE_PAGES),
		changeFrequency: 'weekly',
		priority: 0.9,
	},
	...COMPARE_PAGES.map((entry) => ({
		path: getComparePagePath(entry.slug),
		lastModified: entry.lastModified,
		changeFrequency: 'weekly' as const,
		priority: 0.9,
	})),
];

const STATIC_SITEMAP_ROUTES: ReadonlyArray<{
	path: string;
	lastModified: string;
	changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
	priority: number;
}> = [
	{ path: '/', lastModified: '2026-12-08T11:50:00Z', changeFrequency: 'weekly', priority: 1 },
	{ path: '/downloads', lastModified: '2026-12-10T00:00:00Z', changeFrequency: 'weekly', priority: 0.9 },
	...SKILLS_SITEMAP_ROUTES,
	{ path: '/changelog', lastModified: '2026-12-10T00:00:00Z', changeFrequency: 'weekly', priority: 0.8 },
	{ path: '/products', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'weekly', priority: 0.9 },
	...COMPARE_SITEMAP_ROUTES,
	{ path: '/showcase', lastModified: '2026-12-07T23:57:42Z', changeFrequency: 'daily', priority: 0.8 },
	{ path: '/vibegame', lastModified: '2026-12-09T00:00:00Z', changeFrequency: 'daily', priority: 0.8 },
	{ path: '/about-us', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.7 },
	{ path: '/pricing/payg', lastModified: '2026-12-08T03:44:36Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/private-cloud', lastModified: '2026-12-10T14:30:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/solutions', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/use-cases', lastModified: '2026-12-10T14:30:00Z', changeFrequency: 'weekly', priority: 0.8 },
	{
		path: '/use-cases/deepseek-harness',
		lastModified: '2026-12-10T14:30:00Z',
		changeFrequency: 'weekly',
		priority: 0.9,
	},
	{
		path: '/use-cases/migrate-from-zeabur',
		lastModified: '2026-12-08T10:12:32Z',
		changeFrequency: 'weekly',
		priority: 0.9,
	},
	{
		path: '/use-cases/zeabur-alternative',
		lastModified: '2026-12-08T10:12:32Z',
		changeFrequency: 'weekly',
		priority: 0.9,
	},
	{
		path: '/use-cases/remote-self-hosted',
		lastModified: '2026-12-08T10:12:32Z',
		changeFrequency: 'weekly',
		priority: 0.8,
	},
	{
		path: '/use-cases/uu-remote-alternative',
		lastModified: '2026-12-10T14:30:00Z',
		changeFrequency: 'weekly',
		priority: 0.8,
	},
	{ path: '/products/devbox', lastModified: '2026-12-08T11:50:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/database', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/app-store', lastModified: '2026-12-08T11:50:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/aiproxy', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/oss', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/launchpad', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/blog', lastModified: '2026-12-09T00:00:00Z', changeFrequency: 'daily', priority: 0.8 },
	{
		path: '/legal/terms-of-service',
		lastModified: '2026-12-03T06:44:42Z',
		changeFrequency: 'yearly',
		priority: 0.3,
	},
	{ path: '/legal/privacy-policy', lastModified: '2026-12-03T06:44:42Z', changeFrequency: 'yearly', priority: 0.3 },
	{ path: '/legal/cookie-policy', lastModified: '2026-12-03T06:44:42Z', changeFrequency: 'yearly', priority: 0.3 },
];

const STATIC_ROUTE_LAST_MODIFIED_MAP: ReadonlyMap<string, string> = new Map(
	STATIC_SITEMAP_ROUTES.map((route) => [route.path, route.lastModified]),
);

export function getStaticRouteLastModified(pathname: string): string | undefined {
	const trimmed = pathname.trim();
	if (!trimmed) {
		return undefined;
	}
	const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
	const normalized = withSlash.length > 1 ? withSlash.replace(/\/+$/u, '') : '/';
	return STATIC_ROUTE_LAST_MODIFIED_MAP.get(normalized);
}

function normalizeRoutePath(pathname: string, defaultLocale = 'zh'): string {
	const withSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
	const prefix = `/${defaultLocale}`;
	if (withSlash === prefix || withSlash.startsWith(`${prefix}/`)) {
		return withSlash.slice(prefix.length) || '/';
	}
	return withSlash;
}

export function removeVibegameSitemapEntry(xml: string): string {
	return xml.replace(/<url>[\s\S]*?<\/url>/gu, (block) => {
		const loc = /<loc>([^<]+)<\/loc>/u.exec(block)?.[1];
		if (!loc) return block;
		try {
			const pathname = new URL(loc).pathname.replace(/^\/zh(?=\/|$)/u, '').replace(/\/+$/u, '') || '/';
			return pathname === '/vibegame' ? '' : block;
		} catch {
			return block;
		}
	});
}

function isExcludedSitemapPath(pathname: string, locales: ReadonlyArray<string>): boolean {
	let candidate = pathname.startsWith('/') ? pathname : `/${pathname}`;
	for (const locale of locales) {
		const prefix = `/${locale}`;
		if (candidate === prefix || candidate.startsWith(`${prefix}/`)) {
			candidate = candidate.slice(prefix.length) || '/';
			break;
		}
	}
	return candidate === '/invite' || candidate.startsWith('/invite/');
}

const SITEMAP_DATE_PATTERN =
	/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2}))?$/i;

/**
 * Validate calendar and ISO date strings strictly so malformed or overflowing
 * dates like `2026-02-31` and timezone-ambiguous datetimes are rejected instead
 * of rolled forward or interpreted in server-local time.
 */
export function parseValidSitemapDate(value: string | Date | undefined): Date | undefined {
	if (value instanceof Date) {
		return Number.isNaN(value.getTime()) ? undefined : value;
	}
	const trimmed = value?.trim();
	if (!trimmed) {
		return undefined;
	}
	const match = SITEMAP_DATE_PATTERN.exec(trimmed);
	if (!match) {
		return undefined;
	}
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const calendar = new Date(0);
	calendar.setUTCFullYear(year, month - 1, day);
	calendar.setUTCHours(0, 0, 0, 0);
	if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() + 1 !== month || calendar.getUTCDate() !== day) {
		return undefined;
	}

	const hourText = match[4];
	const minuteText = match[5];
	if (hourText === undefined || minuteText === undefined) {
		return calendar;
	}

	const hour = Number(hourText);
	const minute = Number(minuteText);
	const secondText = match[6];
	const second = secondText === undefined ? 0 : Number(secondText);
	const rawTz = match[8];
	if (hour > 23 || minute > 59 || second > 59 || !rawTz) {
		return undefined;
	}

	let normalizedTz = rawTz.toUpperCase();
	if (normalizedTz !== 'Z') {
		const offsetMatch = /^([+-])(\d{2}):?(\d{2})$/.exec(normalizedTz);
		if (!offsetMatch) {
			return undefined;
		}
		const offsetHour = Number(offsetMatch[2]);
		const offsetMinute = Number(offsetMatch[3]);
		if (offsetHour > 23 || offsetMinute > 59) {
			return undefined;
		}
		normalizedTz = `${offsetMatch[1]}${offsetMatch[2]}:${offsetMatch[3]}`;
	}

	const paddedYear = String(year).padStart(4, '0');
	const paddedMonth = String(month).padStart(2, '0');
	const paddedDay = String(day).padStart(2, '0');
	const paddedSecond = String(second).padStart(2, '0');
	const fraction = match[7] ? `.${match[7].padEnd(3, '0')}` : '';
	const iso = `${paddedYear}-${paddedMonth}-${paddedDay}T${hourText}:${minuteText}:${paddedSecond}${fraction}${normalizedTz}`;
	const timestamp = Date.parse(iso);
	return Number.isNaN(timestamp) ? undefined : new Date(timestamp);
}

export function buildBlogSitemapEntries(input: {
	siteUrl: string;
	defaultLocale?: string;
	locales?: ReadonlyArray<string>;
	blogPosts: ReadonlyArray<{ url: string; date?: string }>;
	blogCategories?: ReadonlyArray<{ url: string; date?: string }>;
}): MetadataRoute.Sitemap {
	const defaultLocale = input.defaultLocale ?? 'zh';
	const locales = input.locales && input.locales.length > 0 ? input.locales : [defaultLocale];
	const entries: MetadataRoute.Sitemap = [];
	const seen = new Set<string>();

	const pushEntry = (item: { url: string; date?: string }, priority: number) => {
		const path = normalizeRoutePath(item.url, defaultLocale);
		if (isExcludedSitemapPath(path, locales)) {
			return;
		}
		const url = `${input.siteUrl}${path}`;
		if (seen.has(url)) {
			return;
		}
		seen.add(url);
		const lastModified = parseValidSitemapDate(item.date);
		entries.push({
			url,
			...(lastModified ? { lastModified } : {}),
			changeFrequency: 'weekly',
			priority,
		});
	};

	for (const post of input.blogPosts) {
		pushEntry(post, 0.8);
	}

	for (const category of input.blogCategories ?? []) {
		pushEntry(category, 0.7);
	}

	return entries;
}

export function buildSitemapEntries(input: {
	siteUrl: string;
	defaultLocale?: string;
	locales?: ReadonlyArray<string>;
	docsPages: ReadonlyArray<{
		url: string;
		lastModified?: Date | string;
		data?: { lastModified?: Date | string };
	}>;
	blogPosts: ReadonlyArray<{ url: string; date?: string }>;
	appStoreTemplates: ReadonlyArray<{ slug: string; updatedAt?: string; url?: string }>;
}): MetadataRoute.Sitemap {
	const defaultLocale = input.defaultLocale ?? 'zh';
	const locales = input.locales && input.locales.length > 0 ? input.locales : [defaultLocale];
	const entries: MetadataRoute.Sitemap = [];
	const seen = new Set<string>();

	const pushUnique = (path: string, entry: Omit<MetadataRoute.Sitemap[number], 'url'>) => {
		if (isExcludedSitemapPath(path, locales)) {
			return;
		}
		const url = `${input.siteUrl}${path}`;
		if (seen.has(url)) {
			return;
		}
		seen.add(url);
		entries.push({ url, ...entry });
	};

	for (const locale of locales) {
		const prefix = locale === defaultLocale ? '' : `/${locale}`;
		for (const route of STATIC_SITEMAP_ROUTES) {
			const lastModified = parseValidSitemapDate(route.lastModified);
			const localizedPath = prefix ? `${prefix}${route.path === '/' ? '' : route.path}` : route.path;
			pushUnique(localizedPath, {
				...(lastModified ? { lastModified } : {}),
				changeFrequency: route.changeFrequency,
				priority: route.priority,
			});
		}
	}

	for (const page of input.docsPages) {
		const lastModified = parseValidSitemapDate(page.data?.lastModified ?? page.lastModified);
		const path = normalizeRoutePath(page.url, defaultLocale);
		const isRoot = path === '/docs';
		pushUnique(path, {
			...(lastModified ? { lastModified } : {}),
			changeFrequency: isRoot ? 'weekly' : 'monthly',
			priority: isRoot ? 0.8 : 0.7,
		});
	}

	for (const post of input.blogPosts) {
		const lastModified = parseValidSitemapDate(post.date);
		const path = normalizeRoutePath(post.url, defaultLocale);
		pushUnique(path, {
			...(lastModified ? { lastModified } : {}),
			changeFrequency: 'weekly',
			priority: 0.8,
		});
	}

	for (const template of input.appStoreTemplates) {
		const lastModified = parseValidSitemapDate(template.updatedAt);
		const path = normalizeRoutePath(template.url ?? `/products/app-store/${template.slug}`, defaultLocale);
		pushUnique(path, {
			...(lastModified ? { lastModified } : {}),
			changeFrequency: 'weekly',
			priority: 0.7,
		});
	}

	return entries;
}

const SITEMAP_XML_NAMESPACE = 'http://www.sitemaps.org/schemas/sitemap/0.9';

export const STATIC_SITEMAP_CACHE_CONTROL = 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400';
export const DYNAMIC_SITEMAP_CACHE_CONTROL = 'public, max-age=300, s-maxage=300, stale-while-revalidate=600';

function escapeXml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');
}

function formatSitemapLastModified(value: Date | string | undefined): string | undefined {
	const parsed = parseValidSitemapDate(value);
	return parsed ? parsed.toISOString() : undefined;
}

export function renderSitemapUrlsetXml(entries: ReadonlyArray<MetadataRoute.Sitemap[number]>): string {
	const lines = ['<?xml version="1.0" encoding="UTF-8"?>', `<urlset xmlns="${SITEMAP_XML_NAMESPACE}">`];

	for (const entry of entries) {
		lines.push('<url>');
		lines.push(`<loc>${escapeXml(entry.url)}</loc>`);
		const lastmod = formatSitemapLastModified(entry.lastModified);
		if (lastmod) {
			lines.push(`<lastmod>${lastmod}</lastmod>`);
		}
		if (entry.changeFrequency) {
			lines.push(`<changefreq>${escapeXml(entry.changeFrequency)}</changefreq>`);
		}
		if (typeof entry.priority === 'number' && Number.isFinite(entry.priority)) {
			lines.push(`<priority>${entry.priority}</priority>`);
		}
		lines.push('</url>');
	}

	lines.push('</urlset>');
	return `${lines.join('\n')}\n`;
}

export function renderSitemapIndexXml(sitemaps: ReadonlyArray<{ loc: string; lastModified?: Date | string }>): string {
	const lines = ['<?xml version="1.0" encoding="UTF-8"?>', `<sitemapindex xmlns="${SITEMAP_XML_NAMESPACE}">`];

	for (const sitemap of sitemaps) {
		lines.push('<sitemap>');
		lines.push(`<loc>${escapeXml(sitemap.loc)}</loc>`);
		const lastmod = formatSitemapLastModified(sitemap.lastModified);
		if (lastmod) {
			lines.push(`<lastmod>${lastmod}</lastmod>`);
		}
		lines.push('</sitemap>');
	}

	lines.push('</sitemapindex>');
	return `${lines.join('\n')}\n`;
}

export function computeLatestLastModified(values: ReadonlyArray<Date | string | undefined>): Date | undefined {
	let latestMs = Number.NEGATIVE_INFINITY;
	for (const value of values) {
		const parsed = parseValidSitemapDate(value);
		if (parsed && parsed.getTime() > latestMs) {
			latestMs = parsed.getTime();
		}
	}
	return Number.isFinite(latestMs) ? new Date(latestMs) : undefined;
}

export function computeWeakEtag(body: string): string {
	const digest = createHash('sha256').update(body, 'utf8').digest('hex').slice(0, 16);
	return `W/"${digest}"`;
}

function normalizeEtagForWeakComparison(token: string): string {
	const trimmed = token.trim();
	return trimmed.startsWith('W/') || trimmed.startsWith('w/') ? trimmed.slice(2).trim() : trimmed;
}

function isIfNoneMatchHit(ifNoneMatch: string | null | undefined, etag: string): boolean {
	const raw = ifNoneMatch?.trim();
	if (!raw) return false;
	if (raw === '*') return true;
	const target = normalizeEtagForWeakComparison(etag);
	return raw.split(',').some((candidate) => normalizeEtagForWeakComparison(candidate) === target);
}

function isIfModifiedSinceNotModified(
	ifModifiedSince: string | null | undefined,
	lastModified: Date | undefined,
): boolean {
	if (!lastModified || !ifModifiedSince?.trim()) return false;
	const parsedMs = Date.parse(ifModifiedSince);
	if (Number.isNaN(parsedMs)) return false;
	return Math.floor(lastModified.getTime() / 1000) <= Math.floor(parsedMs / 1000);
}

export function buildXmlSitemapResponse(options: {
	xml: string;
	method: string;
	cacheControl: string;
	lastModified?: Date;
	ifNoneMatch?: string | null;
	ifModifiedSince?: string | null;
}): Response {
	const method = options.method.toUpperCase();
	if (method !== 'GET' && method !== 'HEAD') {
		return new Response('Method Not Allowed', {
			status: 405,
			headers: {
				Allow: 'GET, HEAD',
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'no-store',
			},
		});
	}

	const etag = computeWeakEtag(options.xml);
	const validLastModified =
		options.lastModified instanceof Date && !Number.isNaN(options.lastModified.getTime())
			? options.lastModified
			: undefined;

	const conditionalHeaders: Record<string, string> = {
		'Cache-Control': options.cacheControl,
		ETag: etag,
		'X-Content-Type-Options': 'nosniff',
	};
	if (validLastModified) {
		conditionalHeaders['Last-Modified'] = validLastModified.toUTCString();
	}

	const notModified = options.ifNoneMatch?.trim()
		? isIfNoneMatchHit(options.ifNoneMatch, etag)
		: isIfModifiedSinceNotModified(options.ifModifiedSince, validLastModified);

	if (notModified) {
		return new Response(null, {
			status: 304,
			headers: conditionalHeaders,
		});
	}

	const headers: Record<string, string> = {
		'Content-Type': 'application/xml; charset=utf-8',
		'Content-Length': String(Buffer.byteLength(options.xml, 'utf8')),
		...conditionalHeaders,
	};

	return new Response(method === 'HEAD' ? null : options.xml, {
		status: 200,
		headers,
	});
}
