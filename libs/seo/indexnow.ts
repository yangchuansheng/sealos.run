export const INDEXNOW_KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;

const RESERVED_ROOT_KEYS = new Set(['robots', 'llms', 'rss', 'sitemap', 'favicon']);

export function isValidIndexNowKey(rawKey: string | undefined): boolean {
	const key = rawKey?.trim();
	if (!key || !INDEXNOW_KEY_PATTERN.test(key)) {
		return false;
	}
	if (RESERVED_ROOT_KEYS.has(key.toLowerCase()) || key.startsWith('api')) {
		return false;
	}
	return true;
}

/**
 * Resolve an IndexNow verification key only when the request pathname matches
 * `/<key>.txt` exactly and the key does not collide with excluded proxy paths.
 */
export function resolveIndexNowKey(pathname: string, rawKey: string | undefined): string | null {
	const key = rawKey?.trim();
	if (!key || !isValidIndexNowKey(key)) {
		return null;
	}
	return pathname === `/${key}.txt` ? key : null;
}

export function createIndexNowResponse(pathname: string, rawKey: string | undefined): Response | null {
	const key = resolveIndexNowKey(pathname, rawKey);
	if (!key) {
		return null;
	}

	return new Response(key, {
		status: 200,
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'no-store',
		},
	});
}
