import type { Queryable } from '../../../../libs/db/rate-limit.ts';
import { requestOriginFromHeaders } from '../../../../libs/showcase/auth.ts';
import { enforcePgRateLimit } from '../../../../libs/showcase/rate-limit-guard.ts';
import { extractClientIpv4 } from '../../../../libs/utils/bilibili-conversion.ts';
import { isDesktopInstallerUrl } from '../../../../libs/utils/desktop-download-feed.ts';
import {
	extractTencentClickAttribution,
	forwardTencentConversion,
	isTencentCnDeployment,
	isTencentCnHref,
	normalizeTencentActionTime,
	normalizeTencentAttributionId,
	normalizeTencentClickId,
	normalizeTencentClickIdType,
	normalizeTencentOuterActionId,
	normalizeTencentUtmParam,
	parseWeixinAdInfo,
	sanitizeTencentLandingUrl,
	type TencentClickIdType,
} from '../../../../libs/utils/tencent-conversion.ts';
import {
	claimTencentConversionSlot,
	createDeterministicOuterActionId,
	createTencentNonce,
	finalizeTencentConversionSlot,
	getSharedMemoryDedupCache,
	getSharedMemoryRateLimiter,
	hashClientIpForAttribution,
	inferOsAndArchFromDownloadUrl,
	type MemoryRateLimiter,
	type MemoryTencentDedupCache,
	parseTencentAdsServerConfig,
} from '../../../../libs/utils/tencent-conversion-server.ts';

export const dynamic = 'force-dynamic';

const TENCENT_CONVERSION_RATE_LIMIT = {
	scope: 'tencent_conversion',
	limit: 20,
	windowSeconds: 60,
} as const;

const MAX_BODY_BYTES = 16_384;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Cache-Control': 'no-store',
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
}

type TencentConversionRequestBody = {
	attributionId?: unknown;
	attribution_id?: unknown;
	clickId?: unknown;
	click_id?: unknown;
	clickIdType?: unknown;
	click_id_type?: unknown;
	gdtVid?: unknown;
	gdt_vid?: unknown;
	qzGdt?: unknown;
	qz_gdt?: unknown;
	weixinadinfo?: unknown;
	wxAid?: unknown;
	wx_aid?: unknown;
	utmSource?: unknown;
	utm_source?: unknown;
	utmMedium?: unknown;
	utm_medium?: unknown;
	utmCampaign?: unknown;
	utm_campaign?: unknown;
	utmContent?: unknown;
	utm_content?: unknown;
	utmTerm?: unknown;
	utm_term?: unknown;
	landingUrl?: unknown;
	landing_url?: unknown;
	url?: unknown;
	downloadUrl?: unknown;
	download_url?: unknown;
	visitorId?: unknown;
	visitor_id?: unknown;
	actionTime?: unknown;
	action_time?: unknown;
	outerActionId?: unknown;
	outer_action_id?: unknown;
};

export type TencentConversionRouteDeps = {
	env?: Record<string, string | undefined>;
	getPool?: () => Queryable | null | Promise<Queryable | null>;
	enforceRateLimit?: typeof enforcePgRateLimit;
	forwardConversion?: typeof forwardTencentConversion;
	dedupCache?: MemoryTencentDedupCache;
	memoryRateLimiter?: MemoryRateLimiter;
	createNonce?: () => string;
	now?: () => number;
};

async function defaultGetPool(env: Record<string, string | undefined>): Promise<Queryable | null> {
	const { getOptionalPool } = await import('../../../../libs/db/pool.ts');
	return getOptionalPool('ACQUISITION_DATABASE_URL', env) ?? getOptionalPool('SHOWCASE_DATABASE_URL', env);
}

function resolveClickParameters(
	body: TencentConversionRequestBody,
	landingUrl: string,
): {
	clickId: string;
	clickIdType: TencentClickIdType;
	gdtVid?: string;
	qzGdt?: string;
	weixinadinfo?: string;
	wxAid?: string;
} | null {
	const fromLanding = extractTencentClickAttribution(landingUrl);
	const gdtVid = normalizeTencentClickId(body.gdtVid ?? body.gdt_vid) ?? fromLanding?.gdtVid;
	const qzGdt = normalizeTencentClickId(body.qzGdt ?? body.qz_gdt) ?? fromLanding?.qzGdt;
	const weixinadinfo = normalizeTencentClickId(body.weixinadinfo) ?? fromLanding?.weixinadinfo;
	const parsedWeixinAdInfo = weixinadinfo ? parseWeixinAdInfo(weixinadinfo) : undefined;
	const wxAid = normalizeTencentClickId(body.wxAid ?? body.wx_aid) ?? parsedWeixinAdInfo?.wxAid ?? fromLanding?.wxAid;

	if (gdtVid) {
		return {
			clickId: gdtVid,
			clickIdType: 'gdt_vid',
			gdtVid,
			...(qzGdt ? { qzGdt } : {}),
			...(weixinadinfo ? { weixinadinfo } : {}),
			...(wxAid ? { wxAid } : {}),
		};
	}
	if (qzGdt) {
		return {
			clickId: qzGdt,
			clickIdType: 'qz_gdt',
			...(weixinadinfo ? { weixinadinfo } : {}),
			...(wxAid ? { wxAid } : {}),
		};
	}
	if (weixinadinfo) {
		return {
			clickId: parsedWeixinAdInfo?.traceId ?? weixinadinfo,
			clickIdType: 'weixinadinfo',
			weixinadinfo,
			...(wxAid ? { wxAid } : {}),
		};
	}
	if (wxAid) {
		return {
			clickId: wxAid,
			clickIdType: 'wx_aid',
			wxAid,
		};
	}

	const explicitClickId = normalizeTencentClickId(body.clickId ?? body.click_id);
	const explicitType = normalizeTencentClickIdType(body.clickIdType ?? body.click_id_type);
	if (explicitClickId && explicitType) {
		return {
			clickId: explicitClickId,
			clickIdType: explicitType,
		};
	}

	return null;
}

export async function handleTencentConversionRequest(
	request: Request,
	deps: TencentConversionRouteDeps = {},
): Promise<Response> {
	const env = deps.env ?? process.env;
	if (!isTencentCnDeployment(env)) {
		return jsonResponse({ ok: false, skipped: true, reason: 'non_cn_scope' }, 200);
	}

	const requestOrigin = requestOriginFromHeaders(request.headers);
	const headerOrigin = request.headers.get('origin');
	if (!requestOrigin || headerOrigin !== requestOrigin || !isTencentCnHref(requestOrigin)) {
		return jsonResponse({ ok: false, error: 'invalid_origin' }, 403);
	}

	let parsedBody: TencentConversionRequestBody;
	try {
		const raw = await request.text();
		if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
			return jsonResponse({ ok: false, error: 'payload_too_large' }, 413);
		}
		const decoded: unknown = raw ? JSON.parse(raw) : {};
		if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
			return jsonResponse({ ok: false, error: 'invalid_json_body' }, 400);
		}
		parsedBody = decoded as TencentConversionRequestBody;
	} catch {
		return jsonResponse({ ok: false, error: 'invalid_json_body' }, 400);
	}

	const rawDownloadUrl =
		typeof parsedBody.downloadUrl === 'string'
			? parsedBody.downloadUrl
			: typeof parsedBody.download_url === 'string'
				? parsedBody.download_url
				: '';
	if (!isDesktopInstallerUrl(rawDownloadUrl)) {
		return jsonResponse({ ok: false, error: 'invalid_download_url' }, 400);
	}

	const landingUrl =
		sanitizeTencentLandingUrl(parsedBody.landingUrl ?? parsedBody.landing_url ?? parsedBody.url) ??
		`${requestOrigin}/downloads`;

	const resolvedClick = resolveClickParameters(parsedBody, landingUrl);
	if (!resolvedClick) {
		return jsonResponse({ ok: false, error: 'missing_click_id' }, 400);
	}

	const nowMs = deps.now ? deps.now() : Date.now();
	const clientIp = extractClientIpv4(request.headers);
	const pool = await (deps.getPool ? deps.getPool() : defaultGetPool(env));

	// Use Postgres rate limit when both DB and secret are configured; fall back to bounded in-memory limiter
	// when optional DB env is unset in dev/test so the route remains safe and testable without crashing.
	const rateLimitKey = clientIp ?? 'unknown_ip';
	if (pool && env['RATE_LIMIT_HASH_SECRET']?.trim()) {
		const outcome = await (deps.enforceRateLimit ?? enforcePgRateLimit)({
			db: pool,
			secret: env['RATE_LIMIT_HASH_SECRET'],
			...TENCENT_CONVERSION_RATE_LIMIT,
			rawKey: rateLimitKey,
		});
		if (outcome === 'rate_limited') {
			return jsonResponse({ ok: false, error: 'rate_limited' }, 429);
		}
		if (outcome === 'unavailable') {
			const limiter = deps.memoryRateLimiter ?? getSharedMemoryRateLimiter();
			if (
				!limiter.check(
					rateLimitKey,
					TENCENT_CONVERSION_RATE_LIMIT.limit,
					TENCENT_CONVERSION_RATE_LIMIT.windowSeconds,
					nowMs,
				)
			) {
				return jsonResponse({ ok: false, error: 'rate_limited' }, 429);
			}
		}
	} else {
		const limiter = deps.memoryRateLimiter ?? getSharedMemoryRateLimiter();
		if (
			!limiter.check(
				rateLimitKey,
				TENCENT_CONVERSION_RATE_LIMIT.limit,
				TENCENT_CONVERSION_RATE_LIMIT.windowSeconds,
				nowMs,
			)
		) {
			return jsonResponse({ ok: false, error: 'rate_limited' }, 429);
		}
	}

	const serverConfig = parseTencentAdsServerConfig(env);
	const actionType = serverConfig?.actionType ?? 'DOWNLOAD';
	const outerActionId =
		normalizeTencentOuterActionId(parsedBody.outerActionId ?? parsedBody.outer_action_id) ??
		createDeterministicOuterActionId({
			clickId: resolvedClick.clickId,
			actionType,
		});

	if (!serverConfig) {
		return jsonResponse(
			{
				ok: false,
				skipped: true,
				reason: 'not_configured',
				outerActionId,
			},
			200,
		);
	}

	const attributionId =
		normalizeTencentAttributionId(parsedBody.attributionId ?? parsedBody.attribution_id) ??
		outerActionId.replace(/^dl:/, '').slice(0, 16);
	const rawVisitorId =
		typeof parsedBody.visitorId === 'string'
			? parsedBody.visitorId.trim()
			: typeof parsedBody.visitor_id === 'string'
				? parsedBody.visitor_id.trim()
				: '';
	const visitorId = UUID_PATTERN.test(rawVisitorId) ? rawVisitorId : undefined;
	const { osFamily, arch } = inferOsAndArchFromDownloadUrl(rawDownloadUrl);
	const dedupCache = deps.dedupCache ?? getSharedMemoryDedupCache();

	const claim = await claimTencentConversionSlot(
		pool,
		{
			attributionId,
			clickId: resolvedClick.clickId,
			clickIdType: resolvedClick.clickIdType,
			accountId: serverConfig.accountId,
			weixinadinfo: resolvedClick.weixinadinfo,
			wxAid: resolvedClick.wxAid,
			landingUrl,
			utmSource: normalizeTencentUtmParam(parsedBody.utmSource ?? parsedBody.utm_source),
			utmMedium: normalizeTencentUtmParam(parsedBody.utmMedium ?? parsedBody.utm_medium),
			utmCampaign: normalizeTencentUtmParam(parsedBody.utmCampaign ?? parsedBody.utm_campaign),
			utmContent: normalizeTencentUtmParam(parsedBody.utmContent ?? parsedBody.utm_content),
			utmTerm: normalizeTencentUtmParam(parsedBody.utmTerm ?? parsedBody.utm_term),
			visitorId,
			clientIpHash: hashClientIpForAttribution(clientIp, env['RATE_LIMIT_HASH_SECRET']),
			osFamily,
			arch,
			actionType: serverConfig.actionType,
			outerActionId,
		},
		dedupCache,
	);

	if (!claim.claimed) {
		return jsonResponse(
			{
				ok: true,
				deduplicated: true,
				actionType: serverConfig.actionType,
				outerActionId,
			},
			200,
		);
	}

	const actionTime = normalizeTencentActionTime(parsedBody.actionTime ?? parsedBody.action_time, nowMs);
	const result = await (deps.forwardConversion ?? forwardTencentConversion)({
		endpoint: serverConfig.endpoint,
		accessToken: serverConfig.accessToken,
		accountId: serverConfig.accountId,
		userActionSetId: serverConfig.userActionSetId,
		clickId: resolvedClick.clickId,
		actionType: serverConfig.actionType,
		customAction: serverConfig.customAction,
		actionTime,
		outerActionId,
		landingUrl,
		timestamp: Math.floor(nowMs / 1000),
		nonce: deps.createNonce ? deps.createNonce() : createTencentNonce(),
	});

	await finalizeTencentConversionSlot(
		pool,
		claim.store,
		{
			outerActionId,
			ok: result.ok,
			upstreamCode: result.tencentCode ?? result.status,
			upstreamMessage: result.tencentMessage,
		},
		dedupCache,
	);

	if (!result.ok) {
		console.warn(
			'[tencent-conversion] upstream upload failed',
			JSON.stringify({
				outerActionId,
				clickIdType: resolvedClick.clickIdType,
				actionType: serverConfig.actionType,
				status: result.status,
				tencentCode: result.tencentCode,
				timedOut: Boolean(result.timedOut),
			}),
		);
	}

	return jsonResponse(
		{
			ok: result.ok,
			actionType: serverConfig.actionType,
			outerActionId,
			...(result.tencentCode !== undefined ? { tencentCode: result.tencentCode } : {}),
			...(result.tencentMessage !== undefined ? { tencentMessage: result.tencentMessage } : {}),
		},
		result.ok ? 200 : 502,
	);
}

export async function POST(request: Request): Promise<Response> {
	return handleTencentConversionRequest(request);
}
