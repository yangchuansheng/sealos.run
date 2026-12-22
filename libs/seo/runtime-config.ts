import type { Metadata } from 'next';
import { normalizeClarityProjectId } from './clarity.ts';

export type RuntimeEnv = Record<string, string | undefined>;

/**
 * Build Next.js verification metadata from server-runtime environment variables.
 * Returns undefined when no engine verification token is configured so parent metadata
 * never emits empty verification tags.
 */
export function readVerificationEnv(env: RuntimeEnv): Metadata['verification'] | undefined {
	const google = env['GSC_VERIFICATION']?.trim();
	const bing = env['BING_VERIFICATION']?.trim();
	const baidu = env['BAIDU_VERIFICATION']?.trim();
	const so360 = env['SO360_VERIFICATION']?.trim();
	const sogou = env['SOGOU_VERIFICATION']?.trim();

	if (!google && !bing && !baidu && !so360 && !sogou) {
		return undefined;
	}

	const verification: NonNullable<Metadata['verification']> = {};
	if (google) {
		verification.google = google;
	}
	if (bing || baidu || so360 || sogou) {
		verification.other = {
			...(bing ? { 'msvalidate.01': bing } : {}),
			...(baidu ? { 'baidu-site-verification': baidu } : {}),
			...(so360 ? { '360-site-verification': so360 } : {}),
			...(sogou ? { sogou_site_verification: sogou } : {}),
		};
	}

	return verification;
}

export function readClarityProjectId(env: RuntimeEnv): string | undefined {
	return normalizeClarityProjectId(env['CLARITY_PROJECT_ID']);
}
