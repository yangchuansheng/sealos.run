import { parseValidSitemapDate } from './sitemap.ts';

export type RssPostItem = {
	title: string;
	description?: string;
	url: string;
	date?: string;
	author?: string;
	category?: string;
};

function stripIllegalXmlChars(value: string): string {
	let out = '';
	for (let i = 0; i < value.length; i += 1) {
		const code = value.charCodeAt(i);
		if (code >= 0xd800 && code <= 0xdbff) {
			const next = value.charCodeAt(i + 1);
			if (next >= 0xdc00 && next <= 0xdfff) {
				out += value.slice(i, i + 2);
				i += 1;
			}
			continue;
		}
		if (code >= 0xdc00 && code <= 0xdfff) {
			continue;
		}
		if (
			code === 0x09 ||
			code === 0x0a ||
			code === 0x0d ||
			(code >= 0x20 && code <= 0xd7ff) ||
			(code >= 0xe000 && code <= 0xfffd)
		) {
			out += value[i];
		}
	}
	return out;
}

function escapeXml(value: string): string {
	return stripIllegalXmlChars(value)
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');
}

function normalizeBlogPath(pathname: string, defaultLocale = 'zh'): string {
	const withSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
	const prefix = `/${defaultLocale}`;
	if (withSlash === prefix || withSlash.startsWith(`${prefix}/`)) {
		return withSlash.slice(prefix.length) || '/';
	}
	return withSlash;
}

export function buildBlogRssXml(input: {
	siteUrl: string;
	posts: ReadonlyArray<RssPostItem>;
	defaultLocale?: string;
}): string {
	const siteUrl = input.siteUrl.replace(/\/+$/, '');
	const defaultLocale = input.defaultLocale ?? 'zh';
	const blogUrl = `${siteUrl}/blog`;
	const feedUrl = `${siteUrl}/blog/rss.xml`;
	const seen = new Set<string>();
	const items: string[] = [];

	for (const post of input.posts) {
		const path = normalizeBlogPath(post.url, defaultLocale);
		const link = `${siteUrl}${path}`;
		if (seen.has(link)) {
			continue;
		}
		seen.add(link);

		const pubDate = parseValidSitemapDate(post.date);
		const lines = [
			'    <item>',
			`      <title>${escapeXml(post.title)}</title>`,
			`      <link>${escapeXml(link)}</link>`,
			`      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
			`      <description>${escapeXml(post.description ?? '')}</description>`,
		];
		if (pubDate) {
			lines.push(`      <pubDate>${pubDate.toUTCString()}</pubDate>`);
		}
		if (post.category?.trim()) {
			lines.push(`      <category>${escapeXml(post.category.trim())}</category>`);
		}
		if (post.author?.trim()) {
			lines.push(`      <dc:creator>${escapeXml(post.author.trim())}</dc:creator>`);
		}
		lines.push('    </item>');
		items.push(lines.join('\n'));
	}

	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
		'  <channel>',
		'    <title>Sealos 技术博客</title>',
		`    <link>${escapeXml(blogUrl)}</link>`,
		`    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
		'    <description>Sealos 博客分享云原生、Kubernetes、AI Agent、数据库与产品实践。</description>',
		'    <language>zh-CN</language>',
		...items,
		'  </channel>',
		'</rss>',
		'',
	].join('\n');
}
