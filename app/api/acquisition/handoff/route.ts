import { resolveAcquisitionHandoff } from '@/libs/utils/acquisition-handoff';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Response {
	const result = resolveAcquisitionHandoff(request.url, request.headers.get('host'), request.headers.get('cookie'));
	if (result.status === 400) {
		return new Response('invalid handoff target', {
			status: 400,
			headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
		});
	}
	const headers = new Headers({
		Location: result.location,
		'Cache-Control': 'no-store',
		'Referrer-Policy': 'no-referrer',
	});
	if (result.setCookie) headers.append('Set-Cookie', result.setCookie);
	if (result.inviteSetCookie) headers.append('Set-Cookie', result.inviteSetCookie);
	return new Response(null, { status: 302, headers });
}
