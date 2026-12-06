import { NextResponse } from 'next/server';
import { isAllowedBlogOrigin } from '@/libs/blog/auth';
import { recordBlogView } from '@/libs/blog/draft-helpers';
import { isPublishedBlogSlug } from '@/libs/blog/published-slug';
import { BLOG_SLUG_PATTERN } from '@/libs/blog/schema';
import { getOptionalPool } from '@/libs/db/pool';
import { parseRateLimitSecret } from '@/libs/db/rate-limit';
import { clientIp } from '@/libs/showcase/vote-request';

export async function POST(request: Request) {
	const allowedOrigins = process.env['BLOG_ALLOWED_ORIGINS'];
	if (!allowedOrigins?.trim()) {
		return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	}
	if (!isAllowedBlogOrigin(request.headers.get('origin'), request.headers.get('referer'), allowedOrigins)) {
		return NextResponse.json({ error: 'invalid_origin' }, { status: 403 });
	}

	const pool = getOptionalPool('BLOG_DATABASE_URL');
	const rateLimitSecret = parseRateLimitSecret(process.env['RATE_LIMIT_HASH_SECRET']);
	if (!pool || !rateLimitSecret) {
		return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	}

	const ip = clientIp(request.headers);
	if (!ip) {
		return NextResponse.json({ error: 'unavailable' }, { status: 503 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
	}

	const slug =
		body &&
		typeof body === 'object' &&
		!Array.isArray(body) &&
		typeof (body as { slug?: unknown }).slug === 'string'
			? (body as { slug: string }).slug.trim()
			: '';
	if (!BLOG_SLUG_PATTERN.test(slug)) {
		return NextResponse.json({ error: 'invalid_slug' }, { status: 400 });
	}

	const outcome = await recordBlogView({
		db: pool,
		rateLimitSecret,
		ip,
		slug,
		isPublishedSlug: (candidate) => isPublishedBlogSlug(candidate),
	});

	if (outcome.status === 204) {
		return new NextResponse(null, { status: 204 });
	}
	return NextResponse.json({ error: outcome.error ?? 'unavailable' }, { status: outcome.status });
}
