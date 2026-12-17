import {
	extractClientIpv4,
	forwardBilibiliConversion,
	normalizeBilibiliConvTime,
	normalizeBilibiliConvType,
	normalizeBilibiliTrackId,
} from '@/libs/utils/bilibili-conversion';

export const dynamic = 'force-dynamic';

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

export async function POST(request: Request): Promise<Response> {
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
	const clientIp = extractClientIpv4(request.headers);
	const userAgent = request.headers.get('user-agent') ?? undefined;

	const result = await forwardBilibiliConversion({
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
