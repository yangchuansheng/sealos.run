import type { Queryable } from '../../../../libs/db/rate-limit.ts';
import { requestOriginFromHeaders } from '../../../../libs/showcase/auth.ts';
import { enforcePgRateLimit } from '../../../../libs/showcase/rate-limit-guard.ts';
import {
	extractClientIpv4,
	forwardBilibiliConversion,
	normalizeBilibiliConvTime,
	normalizeBilibiliConvType,
	normalizeBilibiliTrackId,
} from '../../../../libs/utils/bilibili-conversion.ts';

export const dynamic = 'force-dynamic';

const BILIBILI_CONVERSION_RATE_LIMIT = {
	scope: 'bilibili_conversion',
	limit: 10,
	windowSeconds: 60,
} as const;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Cache-Control': 'no-store',
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
}

type BilibiliConversionRequestBody = {
	trackId?: unknown;
	track_id?: unknown;
	convType?: unknown;
	conv_type?: unknown;
	convTime?: unknown;
	conv_time?: unknown;
};

export type BilibiliConversionRouteDeps = {
	getPool?: () => Queryable | null | Promise<Queryable | null>;
	enforceRateLimit?: typeof enforcePgRateLimit;
	forwardConversion?: typeof forwardBilibiliConversion;
};

async function defaultGetPool(): Promise<Queryable | null> {
	const { getOptionalPool } = await import('../../../../libs/db/pool.ts');
	return getOptionalPool('SHOWCASE_DATABASE_URL');
}

export async function handleBilibiliConversionRequest(
	request: Request,
	deps: BilibiliConversionRouteDeps = {},
): Promise<Response> {
	const requestOrigin = requestOriginFromHeaders(request.headers);
	if (!requestOrigin || request.headers.get('origin') !== requestOrigin) {
		return jsonResponse({ ok: false, error: 'invalid_origin' }, 403);
	}

	const pool = await (deps.getPool ?? defaultGetPool)();
	if (!pool) {
		return jsonResponse({ ok: false, error: 'unavailable' }, 503);
	}

	const clientIp = extractClientIpv4(request.headers);
	if (!clientIp) {
		return jsonResponse({ ok: false, error: 'unavailable' }, 503);
	}

	const rateLimitOutcome = await (deps.enforceRateLimit ?? enforcePgRateLimit)({
		db: pool,
		secret: process.env['RATE_LIMIT_HASH_SECRET'],
		...BILIBILI_CONVERSION_RATE_LIMIT,
		rawKey: clientIp,
	});
	if (rateLimitOutcome === 'unavailable') {
		return jsonResponse({ ok: false, error: 'unavailable' }, 503);
	}
	if (rateLimitOutcome === 'rate_limited') {
		return jsonResponse({ ok: false, error: 'rate_limited' }, 429);
	}

	let parsedBody: BilibiliConversionRequestBody;
	try {
		const raw = await request.text();
		const decoded: unknown = raw ? JSON.parse(raw) : {};
		if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
			return jsonResponse({ ok: false, error: 'invalid json body' }, 400);
		}
		parsedBody = decoded as BilibiliConversionRequestBody;
	} catch {
		return jsonResponse({ ok: false, error: 'invalid json body' }, 400);
	}

	const trackId = normalizeBilibiliTrackId(
		typeof parsedBody.trackId === 'string'
			? parsedBody.trackId
			: typeof parsedBody.track_id === 'string'
				? parsedBody.track_id
				: undefined,
	);
	if (!trackId) {
		return jsonResponse({ ok: false, error: 'missing or invalid track_id' }, 400);
	}

	const convType = normalizeBilibiliConvType(parsedBody.convType ?? parsedBody.conv_type);
	const convTime = normalizeBilibiliConvTime(parsedBody.convTime ?? parsedBody.conv_time);
	const userAgent = request.headers.get('user-agent') ?? undefined;

	const result = await (deps.forwardConversion ?? forwardBilibiliConversion)({
		trackId,
		convType,
		convTime,
		clientIp,
		userAgent,
	});

	return jsonResponse(
		{
			ok: result.ok,
			convType,
			bilibiliCode: result.bilibiliCode,
			bilibiliMessage: result.bilibiliMessage,
		},
		result.ok ? 200 : 502,
	);
}

export async function POST(request: Request): Promise<Response> {
	return handleBilibiliConversionRequest(request);
}
