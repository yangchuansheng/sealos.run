import type { Metadata } from 'next';
import { normalizeClarityProjectId } from './clarity.ts';

export type RuntimeEnv = Record<string, string | undefined>;

/**
 * Build Next.js verification metadata from server-runtime environment variables.
 * Returns undefined when none of GSC, Bing, or Baidu is configured so parent metadata
 * never emits empty verification tags.
 */
export function readVerificationEnv(env: RuntimeEnv): Metadata['verification'] | undefined {
	const google = env['GSC_VERIFICATION']?.trim();
	const bing = env['BING_VERIFICATION']?.trim();
	const baidu = env['BAIDU_VERIFICATION']?.trim();

	if (!google && !bing && !baidu) {
		return undefined;
	}

	const verification: NonNullable<Metadata['verification']> = {};
	if (google) {
		verification.google = google;
	}
	if (bing || baidu) {
		verification.other = {
			...(bing ? { 'msvalidate.01': bing } : {}),
			...(baidu ? { 'baidu-site-verification': baidu } : {}),
		};
	}

	return verification;
}

export function readClarityProjectId(env: RuntimeEnv): string | undefined {
	return normalizeClarityProjectId(env['CLARITY_PROJECT_ID']);
}
