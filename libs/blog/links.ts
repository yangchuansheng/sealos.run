import { SITE_URL } from '../seo/site.ts';

const ALLOWED_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);
const SITE_ORIGIN = new URL(SITE_URL).origin;

function validateAbsoluteUrl(urlString: string): URL {
	let parsed: URL;
	try {
		parsed = new URL(urlString);
	} catch {
		throw new Error(`链接格式非法：${urlString}`);
	}
	if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
		throw new Error(`不支持的链接协议（${parsed.protocol}）：${urlString}`);
	}
	return parsed;
}

export function decodeFeishuLinkUrl(rawUrl: string): string {
	const trimmed = rawUrl.trim();
	if (!trimmed) {
		throw new Error('链接地址为空');
	}
	let decoded: string;
	try {
		decoded = decodeURIComponent(trimmed);
	} catch {
		throw new Error(`链接 URL 编码非法：${rawUrl}`);
	}
	validateAbsoluteUrl(decoded);
	return decoded;
}

export function toFeishuExternalUrl(href: string): string {
	const trimmed = href.trim();
	if (!trimmed) {
		throw new Error('链接地址为空');
	}
	if (trimmed.startsWith('//')) {
		throw new Error(`不支持无协议链接：${href}`);
	}
	if (trimmed.startsWith('/')) {
		const expanded = new URL(trimmed, SITE_ORIGIN).toString();
		validateAbsoluteUrl(expanded);
		return expanded;
	}
	validateAbsoluteUrl(trimmed);
	return trimmed;
}

export function toSiteHref(rawUrl: string): { href: string; external: boolean } {
	const decoded = decodeFeishuLinkUrl(rawUrl);
	const parsed = validateAbsoluteUrl(decoded);
	if (parsed.protocol === 'mailto:') {
		return { href: decoded, external: true };
	}
	if (parsed.origin === SITE_ORIGIN) {
		const relative = `${parsed.pathname || '/'}${parsed.search}${parsed.hash}`;
		return { href: relative, external: false };
	}
	return { href: decoded, external: true };
}
