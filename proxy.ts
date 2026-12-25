import { type NextRequest, NextResponse } from 'next/server';
import createNextIntlMiddleware from 'next-intl/middleware';
import { routing } from '@/libs/i18n/routing';
import { createIndexNowResponse } from '@/libs/seo/indexnow';
import { createGoneLegacyBlogResponse } from '@/libs/seo/legacy-blog-gone';
import { resolveCaseSensitiveCanonicalRedirect } from '@/libs/seo/legacy-redirects';
import { createSitemapProxyResponse } from '@/libs/seo/sitemap-proxy';
import { createVibegameKillSwitchResponse } from '@/libs/vibegame/route-guard';

const handleI18nRouting = createNextIntlMiddleware(routing);

export default async function proxy(request: NextRequest) {
	const vibegameResponse = createVibegameKillSwitchResponse(request.nextUrl.pathname);
	if (vibegameResponse) {
		return vibegameResponse;
	}
	if (request.nextUrl.pathname === '/api/vibegame' || request.nextUrl.pathname.startsWith('/api/vibegame/')) {
		return NextResponse.next();
	}

	const indexNowResponse = createIndexNowResponse(request.nextUrl.pathname, process.env['INDEXNOW_KEY']);
	if (indexNowResponse) {
		return indexNowResponse;
	}

	const sitemapResponse = await createSitemapProxyResponse(request, {
		defaultLocale: routing.defaultLocale,
		locales: routing.locales,
	});
	if (sitemapResponse) {
		return sitemapResponse;
	}

	const goneResponse = createGoneLegacyBlogResponse(request.nextUrl.pathname, request.method);
	if (goneResponse) {
		return goneResponse;
	}

	const canonicalDocPath = resolveCaseSensitiveCanonicalRedirect(request.nextUrl.pathname);
	if (canonicalDocPath) {
		const redirectUrl = request.nextUrl.clone();
		redirectUrl.pathname = canonicalDocPath;
		return NextResponse.redirect(redirectUrl, 301);
	}

	const { pathname } = request.nextUrl;
	if (pathname === '/zh' || pathname.startsWith('/zh/')) {
		const stripped = pathname.slice(3).replace(/^\/+/, '');
		const redirectUrl = request.nextUrl.clone();
		redirectUrl.pathname = `/${stripped}`;
		return NextResponse.redirect(redirectUrl, 301);
	}

	return handleI18nRouting(request);
}

export const config = {
	matcher: [
		'/api/vibegame/:path*',
		'/((?!api|_next/static|_next/image|appstore/icons/|appstore/screenshots/|appstore/assets/|appstore/og/|images/|icons/|favicon/|favicon.ico|logo.svg|sealos.svg|sealos-full.svg|Deploy-on-Sealos[.]svg$|robots.txt|blog/rss[.]xml|showcase/sitemap[.]xml|llms-full[.]txt|llms.txt|rss.xml|shenma-site-verification[.]txt$|baidu_verify_codeva-VhjEqATFCt[.]html).*)',
	],
};
