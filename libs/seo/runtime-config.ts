import type { Metadata } from 'next';
import { normalizeClarityProjectId } from './clarity.ts';

export type RuntimeEnv = Record<string, string | undefined>;

/**
 * Build Next.js verification metadata from server-runtime environment variables.
 * Returns undefined when neither GSC nor Bing is configured so parent metadata
 * never emits empty verification tags.
 */
export function readVerificationEnv(env: RuntimeEnv): Metadata['verification'] | undefined {
	const google = env['GSC_VERIFICATION']?.trim();
	const bing = env['BING_VERIFICATION']?.trim();

	if (!google && !bing) {
		return undefined;
	}

	const verification: NonNullable<Metadata['verification']> = {};
	if (google) {
		verification.google = google;
	}
	if (bing) {
		verification.other = { 'msvalidate.01': bing };
	}

	return verification;
}

export function readClarityProjectId(env: RuntimeEnv): string | undefined {
	return normalizeClarityProjectId(env['CLARITY_PROJECT_ID']);
}
