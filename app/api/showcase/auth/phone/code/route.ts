import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
	isAllowedOrigin,
	parseAuthConfig,
	parsePhoneLoginConfig,
	phoneChallengeFromCloudResponse,
	phoneCloudRejection,
} from '@/libs/showcase/auth';
import { getShowcasePool } from '@/libs/showcase/db';
import { enforcePgRateLimit, SHOWCASE_RATE_LIMITS } from '@/libs/showcase/rate-limit-guard';
import { clientIp } from '@/libs/showcase/vote-request';
import { liveVoteQueries } from '@/libs/showcase/votes';

// The cloud's phone/sms contract: `id` is the phone number, `captchaVerifyParam` comes from its Aliyun captcha.
const bodySchema = z.object({
	phone: z.string().regex(/^1[3-9]\d{9}$/),
	captchaVerifyParam: z.string().min(1).max(4096),
});

function rejected(reason: string, status: number, extra: Record<string, number> = {}): NextResponse {
	const response = NextResponse.json({ reason, ...extra }, { status });
	if (status === 429 && typeof extra['retryAfter'] === 'number') {
		response.headers.set('retry-after', String(extra['retryAfter']));
	}
	response.headers.set('cache-control', 'no-store');
	return response;
}

export async function POST(request: Request) {
	const config = parsePhoneLoginConfig(process.env);
	const oauth = parseAuthConfig(process.env);
	const pool = getShowcasePool();
	if (!config || !oauth || !pool) return rejected('unavailable', 503);
	if (!isAllowedOrigin(oauth, request.headers.get('origin'))) return rejected('forbidden', 403);
	const ip = clientIp(request.headers);
	if (!ip) return rejected('unavailable', 503);
	const limitOutcome = await enforcePgRateLimit({
		db: liveVoteQueries(pool),
		secret: process.env['RATE_LIMIT_HASH_SECRET'],
		...SHOWCASE_RATE_LIMITS.phoneCode,
		rawKey: ip,
	});
	if (limitOutcome === 'unavailable') return rejected('unavailable', 503);
	if (limitOutcome === 'rate_limited') return rejected('rate_limited', 429);
	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return rejected('invalid', 400);

	let upstream: unknown;
	try {
		const response = await fetch(new URL('/api/auth/phone/sms', config.origin), {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ id: parsed.data.phone, captchaVerifyParam: parsed.data.captchaVerifyParam }),
			cache: 'no-store',
			redirect: 'error',
			signal: AbortSignal.timeout(10_000),
		});
		if (!response.ok) throw new Error(`status ${response.status}`);
		// The cloud answers HTTP 200 for every outcome; the real status is the `code` in this body.
		upstream = await response.json();
	} catch (error) {
		console.error('[showcase] phone sms upstream unreachable', error instanceof Error ? error.message : '');
		return rejected('upstream', 502);
	}

	const challenge = phoneChallengeFromCloudResponse(upstream);
	if (challenge) {
		const response = NextResponse.json(challenge);
		response.headers.set('cache-control', 'no-store');
		return response;
	}
	const rejection = phoneCloudRejection(upstream);
	if (rejection.reason === 'upstream') console.error('[showcase] phone sms upstream rejected');
	return rejected(rejection.reason, rejection.status, {
		...(rejection.retryAfter !== undefined && { retryAfter: rejection.retryAfter }),
	});
}
