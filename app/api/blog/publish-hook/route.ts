import { after, NextResponse } from 'next/server';
import { authenticateBearerSecret, isAllowedWebhookIp } from '@/libs/blog/auth';
import { invalidateBlogCache } from '@/libs/blog/catalog';
import { drainBlogSync } from '@/libs/blog/sync';
import { markPendingSync } from '@/libs/blog/sync-store';
import { getOptionalPool } from '@/libs/db/pool';
import { clientIp } from '@/libs/showcase/vote-request';

export async function POST(request: Request) {
	const auth = authenticateBearerSecret(request.headers.get('authorization'), process.env['BLOG_WEBHOOK_SECRET']);
	if (!auth.ok) {
		return NextResponse.json(
			auth.status === 503
				? { status: 'unconfigured', missing: ['BLOG_WEBHOOK_SECRET'] }
				: { error: 'unauthorized' },
			{ status: auth.status },
		);
	}

	if (!isAllowedWebhookIp(clientIp(request.headers), process.env['BLOG_WEBHOOK_ALLOWED_IPS'])) {
		return NextResponse.json({ error: 'forbidden_ip' }, { status: 403 });
	}

	const rawText = (await request.text()).trim();
	if (rawText) {
		let parsed: unknown;
		try {
			parsed = JSON.parse(rawText);
		} catch {
			return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
		}
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
		}
	}

	const pool = getOptionalPool('BLOG_DATABASE_URL');
	if (!pool) {
		return NextResponse.json({ status: 'unconfigured', missing: ['BLOG_DATABASE_URL'] }, { status: 503 });
	}

	try {
		await markPendingSync(pool);
	} catch (error) {
		console.error('[blog] publish-hook failed to persist pending_sync', error);
		return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	}

	after(async () => {
		try {
			await drainBlogSync({
				scheduled: false,
				revalidate: true,
				onPublished: () => invalidateBlogCache(),
			});
		} catch (error) {
			console.error('[blog] publish-hook background drain failed', error);
		}
	});

	return NextResponse.json({ accepted: true }, { status: 202 });
}
