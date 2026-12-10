import { isOfficialConsoleUrl, sanitizeLandingPath } from './acquisition-handoff';
import { isCircuitBrokenTemplateSlug } from './console-links';

/**
 * Verified client deep link for opening Sealos without a specific template
 * (labring/sealox 0.10.12: bare `sealos://` returns false; must be exact `sealos://sealos/open`).
 */
export const SEALOS_OPEN_DEEPLINK = 'sealos://sealos/open';

// Aligned with labring/sealox packages/shared/src/platform.ts TEMPLATE_LINK_NAME_PATTERN (v0.10.11+).
const SAFE_TEMPLATE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/;

export type InterceptEntryType = 'template' | 'general';
export type InterceptDeviceKind = 'mobile' | 'mac' | 'windows' | 'other';

export interface ConsoleInterceptTarget {
	entryType: InterceptEntryType;
	templateName?: string;
	deeplinkUrl: string;
	downloadsHref: string;
	webUrl: string;
}

export function sanitizeTemplateName(raw: string | null | undefined): string | null {
	if (!raw) return null;
	const trimmed = raw.trim();
	if (!SAFE_TEMPLATE_NAME_PATTERN.test(trimmed)) return null;
	if (isCircuitBrokenTemplateSlug(trimmed)) return null;
	return trimmed;
}

export function buildSealosTemplateDeeplink(templateName: string): string | null {
	const safe = sanitizeTemplateName(templateName);
	if (!safe) return null;
	return `sealos://template/deploy?name=${encodeURIComponent(safe)}`;
}

export function extractConsoleTemplateName(rawHref: string): string | null {
	if (!isOfficialConsoleUrl(rawHref)) return null;
	let parsed: URL;
	try {
		parsed = new URL(rawHref);
	} catch {
		return null;
	}
	const openapp = parsed.searchParams.get('openapp');
	if (!openapp) return null;

	const prefix = 'system-template?';
	if (!openapp.toLowerCase().startsWith(prefix)) return null;

	const subQuery = openapp.slice(prefix.length);
	const subParams = new URLSearchParams(subQuery);
	return sanitizeTemplateName(subParams.get('templateName'));
}

export function buildDownloadsHrefForIntercept(sourcePath?: string | null, templateName?: string | null): string {
	const params = new URLSearchParams();
	const safeFrom = sanitizeLandingPath(sourcePath);
	if (safeFrom && safeFrom !== '/downloads') {
		params.set('from', safeFrom);
	}
	const safeTemplate = sanitizeTemplateName(templateName);
	if (safeTemplate) {
		params.set('template', safeTemplate);
	}
	const query = params.toString();
	return query ? `/downloads?${query}` : '/downloads';
}

export function classifyConsoleInterceptTarget(
	rawHref: string,
	sourcePath?: string | null,
): ConsoleInterceptTarget | null {
	if (!isOfficialConsoleUrl(rawHref)) return null;
	const templateName = extractConsoleTemplateName(rawHref);
	if (templateName) {
		const deeplinkUrl = buildSealosTemplateDeeplink(templateName);
		if (deeplinkUrl) {
			return {
				entryType: 'template',
				templateName,
				deeplinkUrl,
				downloadsHref: buildDownloadsHrefForIntercept(sourcePath, templateName),
				webUrl: rawHref,
			};
		}
	}

	return {
		entryType: 'general',
		deeplinkUrl: SEALOS_OPEN_DEEPLINK,
		downloadsHref: buildDownloadsHrefForIntercept(sourcePath),
		webUrl: rawHref,
	};
}

export function detectInterceptDeviceKind(userAgent: string, platform = '', maxTouchPoints = 0): InterceptDeviceKind {
	const ua = userAgent.toLowerCase();
	const plat = platform.toLowerCase();

	if (
		/iphone|ipod|ipad|android|mobile|harmonyos|windows phone|blackberry|webos/.test(ua) ||
		(plat.includes('mac') && maxTouchPoints > 1)
	) {
		return 'mobile';
	}
	if (plat.includes('mac') || ua.includes('macintosh') || ua.includes('mac os')) {
		return 'mac';
	}
	if (plat.includes('win') || ua.includes('windows')) {
		return 'windows';
	}
	return 'other';
}
