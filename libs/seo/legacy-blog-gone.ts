export const GONE_LEGACY_BLOG_PATHS = new Set([
	'/blog/mdx-components-test',
	'/blog/sealos-higress-ingress-performance-optimization-minute-to-second',
	'/blog/the-ultimate-guide-to-making-ai-games',
	'/blog/what-is-microvm',
]);

function stripZhPrefix(pathname: string): string {
	if (pathname === '/zh') return '/';
	if (pathname.startsWith('/zh/')) return pathname.slice(3);
	return pathname;
}

export function createGoneLegacyBlogResponse(pathname: string, method = 'GET'): Response | null {
	const normalized = stripZhPrefix(pathname).replace(/\/+$/, '');
	if (!GONE_LEGACY_BLOG_PATHS.has(normalized)) {
		return null;
	}

	const isHead = method.toUpperCase() === 'HEAD';
	return new Response(isHead ? null : 'Gone', {
		status: 410,
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': 'public, max-age=86400',
			'X-Robots-Tag': 'noindex',
		},
	});
}
