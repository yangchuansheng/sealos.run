import type { MetadataRoute } from 'next';

const STATIC_SITEMAP_ROUTES: ReadonlyArray<{
	path: string;
	lastModified: string;
	changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
	priority: number;
}> = [
	{ path: '/', lastModified: '2026-12-08T11:50:00Z', changeFrequency: 'weekly', priority: 1 },
	{ path: '/products', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'weekly', priority: 0.9 },
	{ path: '/showcase', lastModified: '2026-12-07T23:57:42Z', changeFrequency: 'daily', priority: 0.8 },
	{ path: '/about-us', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.7 },
	{ path: '/pricing/payg', lastModified: '2026-12-08T03:44:36Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/private-cloud', lastModified: '2026-12-07T23:57:42Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/solutions', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/use-cases', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'weekly', priority: 0.8 },
	{
		path: '/use-cases/deepseek-harness',
		lastModified: '2026-12-08T10:12:32Z',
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
		lastModified: '2026-12-08T10:12:32Z',
		changeFrequency: 'weekly',
		priority: 0.8,
	},
	{ path: '/products/devbox', lastModified: '2026-12-08T11:50:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/database', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/app-store', lastModified: '2026-12-08T11:50:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/aiproxy', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/oss', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/products/launchpad', lastModified: '2026-12-08T11:18:00Z', changeFrequency: 'monthly', priority: 0.8 },
	{ path: '/blog', lastModified: '2026-12-08T11:50:00Z', changeFrequency: 'daily', priority: 0.7 },
	{
		path: '/legal/terms-of-service',
		lastModified: '2026-12-03T06:44:42Z',
		changeFrequency: 'yearly',
		priority: 0.3,
	},
	{ path: '/legal/privacy-policy', lastModified: '2026-12-03T06:44:42Z', changeFrequency: 'yearly', priority: 0.3 },
	{ path: '/legal/cookie-policy', lastModified: '2026-12-03T06:44:42Z', changeFrequency: 'yearly', priority: 0.3 },
];

function normalizeRoutePath(pathname: string, defaultLocale = 'zh'): string {
	const withSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
	const prefix = `/${defaultLocale}`;
	if (withSlash === prefix || withSlash.startsWith(`${prefix}/`)) {
		return withSlash.slice(prefix.length) || '/';
	}
	return withSlash;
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
}): MetadataRoute.Sitemap {
	const defaultLocale = input.defaultLocale ?? 'zh';
	const locales = input.locales && input.locales.length > 0 ? input.locales : [defaultLocale];
	const entries: MetadataRoute.Sitemap = [];
	const seen = new Set<string>();

	for (const post of input.blogPosts) {
		const path = normalizeRoutePath(post.url, defaultLocale);
		if (isExcludedSitemapPath(path, locales)) {
			continue;
		}
		const url = `${input.siteUrl}${path}`;
		if (seen.has(url)) {
			continue;
		}
		seen.add(url);
		const lastModified = parseValidSitemapDate(post.date);
		entries.push({
			url,
			...(lastModified ? { lastModified } : {}),
			changeFrequency: 'monthly',
			priority: 0.6,
		});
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
			changeFrequency: 'monthly',
			priority: 0.6,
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
