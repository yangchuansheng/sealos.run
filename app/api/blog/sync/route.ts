import { authenticateBearerSecret } from '@/libs/blog/auth';
import { invalidateBlogCache } from '@/libs/blog/catalog';
import { drainBlogSync } from '@/libs/blog/sync';

export type BlogSyncRouteDeps = {
	secret?: string;
	drain?: typeof drainBlogSync;
	invalidate?: typeof invalidateBlogCache;
};

export async function handleBlogSyncRequest(request: Request, deps: BlogSyncRouteDeps = {}): Promise<Response> {
	const auth = authenticateBearerSecret(
		request.headers.get('authorization'),
		deps.secret ?? process.env['BLOG_SYNC_SECRET'],
	);
	if (!auth.ok) {
		return Response.json(
			auth.status === 503 ? { status: 'unconfigured', missing: ['BLOG_SYNC_SECRET'] } : { error: 'unauthorized' },
			{ status: auth.status },
		);
	}

	const result = await (deps.drain ?? drainBlogSync)({
		scheduled: false,
		force: new URL(request.url).searchParams.get('force') === '1',
		refreshPublished: new URL(request.url).searchParams.get('refresh') === '1',
		revalidate: true,
		onPublished: () => (deps.invalidate ?? invalidateBlogCache)(),
	});
	const status = { ok: 200, skipped: 200, busy: 409, blocked: 409, failed: 502, unconfigured: 503 }[result.status];
	return Response.json(result, { status });
}

export async function POST(request: Request) {
	return handleBlogSyncRequest(request);
}
