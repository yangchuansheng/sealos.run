import { NextResponse } from 'next/server';
import { isAllowedOrigin, parseAuthConfig, SESSION_COOKIE } from '@/libs/showcase/auth';

export async function POST(request: Request) {
	const config = parseAuthConfig(process.env);
	if (!config) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	if (!isAllowedOrigin(config, request.headers.get('origin'))) {
		return NextResponse.json({ error: 'invalid_origin' }, { status: 403 });
	}
	const response = NextResponse.json({ ok: true });
	response.headers.set('cache-control', 'no-store');
	response.cookies.set(SESSION_COOKIE, '', {
		httpOnly: true,
		secure: config.secure,
		sameSite: 'lax',
		path: '/',
		maxAge: 0,
	});
	return response;
}
