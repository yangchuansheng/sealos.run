import { getStaticRouteLastModified, parseValidSitemapDate } from './sitemap.ts';

export const BAIDU_TITLE_MAX_GBK_BYTES = 64;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const CST_OFFSET_MS = 8 * 60 * 60 * 1000;

function pad2(value: number): string {
	return String(value).padStart(2, '0');
}

function pad4(value: number): string {
	return String(value).padStart(4, '0');
}

/**
 * Compute Baidu's GBK byte length for `<title>` validation (ASCII = 1 byte, CJK / fullwidth = 2 bytes).
 */
export function getBaiduGbkByteLength(text: string): number {
	let bytes = 0;
	for (const char of text) {
		const codePoint = char.codePointAt(0);
		if (codePoint === undefined) {
			continue;
		}
		bytes += codePoint <= 0x7f ? 1 : codePoint > 0xffff ? 4 : 2;
	}
	return bytes;
}

/**
 * Format an authoritative timestamp into ISO-8601 China Standard Time (`YYYY-MM-DDThh:mm:ss+08:00`)
 * for Baidu's `<meta name="dateUpdate">` freshness signal.
 *
 * Returns `undefined` when the input is missing or invalid so callers omit the meta tag rather than
 * fabricating a synthetic timestamp.
 */
export function formatBaiduDateUpdate(input: Date | string | undefined): string | undefined {
	if (!input) {
		return undefined;
	}

	if (typeof input === 'string') {
		const trimmed = input.trim();
		const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);
		if (dateOnlyMatch) {
			const validated = parseValidSitemapDate(trimmed);
			if (!validated) {
				return undefined;
			}
			const year = pad4(validated.getUTCFullYear());
			const month = pad2(validated.getUTCMonth() + 1);
			const day = pad2(validated.getUTCDate());
			return `${year}-${month}-${day}T00:00:00+08:00`;
		}
	}

	const parsed = parseValidSitemapDate(input);
	if (!parsed) {
		return undefined;
	}

	const cstDate = new Date(parsed.getTime() + CST_OFFSET_MS);
	const year = pad4(cstDate.getUTCFullYear());
	const month = pad2(cstDate.getUTCMonth() + 1);
	const day = pad2(cstDate.getUTCDate());
	const hours = pad2(cstDate.getUTCHours());
	const minutes = pad2(cstDate.getUTCMinutes());
	const seconds = pad2(cstDate.getUTCSeconds());
	return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+08:00`;
}

/**
 * Build Next.js `Metadata.other` entries containing `<meta name="dateUpdate">`.
 * Returns `undefined` when the timestamp is missing or invalid.
 */
export function buildBaiduDateUpdateMeta(input: Date | string | undefined): Record<string, string> | undefined {
	const formatted = formatBaiduDateUpdate(input);
	return formatted ? { dateUpdate: formatted } : undefined;
}

export function buildStaticRouteBaiduDateUpdateMeta(pathname: string): Record<string, string> | undefined {
	return buildBaiduDateUpdateMeta(getStaticRouteLastModified(pathname));
}
