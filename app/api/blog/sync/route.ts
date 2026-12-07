import { NextResponse } from 'next/server';
import { authenticateBearerSecret } from '@/libs/blog/auth';
import { invalidateBlogCache } from '@/libs/blog/catalog';
import { drainBlogSync } from '@/libs/blog/sync';

export async function POST(request: Request) {
	const auth = authenticateBearerSecret(request.headers.get('authorization'), process.env['BLOG_SYNC_SECRET']);
	if (!auth.ok) {
		return NextResponse.json(
			auth.status === 503 ? { status: 'unconfigured', missing: ['BLOG_SYNC_SECRET'] } : { error: 'unauthorized' },
			{ status: auth.status },
		);
	}

	const result = await drainBlogSync({
		scheduled: false,
		force: new URL(request.url).searchParams.get('force') === '1',
		revalidate: true,
		onPublished: () => invalidateBlogCache(),
	});
	const status = { ok: 200, skipped: 200, busy: 409, blocked: 409, failed: 502, unconfigured: 503 }[result.status];
	return NextResponse.json(result, { status });
}
