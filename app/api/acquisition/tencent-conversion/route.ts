import type { Queryable } from '../../../../libs/db/rate-limit.ts';
import { requestOriginFromHeaders } from '../../../../libs/showcase/auth.ts';
import { enforcePgRateLimit } from '../../../../libs/showcase/rate-limit-guard.ts';
import { isDesktopInstallerUrl } from '../../../../libs/utils/desktop-download-feed.ts';
import {
	extractTencentClickAttribution,
	forwardTencentConversion,
	isTencentCnDeployment,
	isTencentCnHref,
	normalizeTencentActionTime,
	normalizeTencentClickId,
	resolveTencentClick,
	sanitizeTencentLandingUrl,
	TENCENT_DEFAULT_ACTION_TYPE,
} from '../../../../libs/utils/tencent-conversion.ts';
import {
	claimTencentConversionSlot,
	createDeterministicOuterActionId,
	createTencentNonce,
	extractClientRateLimitIp,
	finalizeTencentConversionSlot,
	getSharedMemoryDedupCache,
	getSharedMemoryRateLimiter,
	type MemoryRateLimiter,
	type MemoryTencentDedupCache,
	parseTencentAdsServerConfig,
} from '../../../../libs/utils/tencent-conversion-server.ts';
import {
	getSharedMemoryTencentTokenCache,
	isTencentAccessTokenAuthError,
	type MemoryTencentTokenCache,
	parseTencentOAuthManagedConfig,
	resolveTencentAccessToken,
	TENCENT_TOKEN_PROACTIVE_REFRESH_SECONDS,
} from '../../../../libs/utils/tencent-oauth-token.ts';

export const dynamic = 'force-dynamic';

const TENCENT_CONVERSION_RATE_LIMIT = {
	scope: 'tencent_conversion',
	limit: 20,
	windowSeconds: 60,
} as const;

const MAX_BODY_BYTES = 16_384;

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
	gdtVid?: unknown;
	qzGdt?: unknown;
	weixinadinfo?: unknown;
	landingUrl?: unknown;
	downloadUrl?: unknown;
	actionTime?: unknown;
};

export type TencentConversionRouteDeps = {
	env?: Record<string, string | undefined>;
	getPool?: () => Queryable | null | Promise<Queryable | null>;
	enforceRateLimit?: typeof enforcePgRateLimit;
	forwardConversion?: typeof forwardTencentConversion;
	dedupCache?: MemoryTencentDedupCache;
	memoryRateLimiter?: MemoryRateLimiter;
	tokenCache?: MemoryTencentTokenCache;
	oauthFetch?: typeof fetch;
	sleep?: (ms: number) => Promise<void>;
	loserRetryDelaysMs?: readonly number[];
	createLockOwner?: () => string;
	createNonce?: () => string;
	now?: () => number;
};

async function defaultGetPool(env: Record<string, string | undefined>): Promise<Queryable | null> {
	const { getOptionalPool } = await import('../../../../libs/db/pool.ts');
	return getOptionalPool('ACQUISITION_DATABASE_URL', env) ?? getOptionalPool('SHOWCASE_DATABASE_URL', env);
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

	const rawDownloadUrl = typeof parsedBody.downloadUrl === 'string' ? parsedBody.downloadUrl : '';
	if (!isDesktopInstallerUrl(rawDownloadUrl)) {
		return jsonResponse({ ok: false, error: 'invalid_download_url' }, 400);
	}

	const landingUrl = sanitizeTencentLandingUrl(parsedBody.landingUrl) ?? `${requestOrigin}/downloads`;
	const fromLanding = extractTencentClickAttribution(landingUrl);
	const resolvedClick = resolveTencentClick({
		gdtVid: normalizeTencentClickId(parsedBody.gdtVid) ?? fromLanding?.gdtVid,
		qzGdt: normalizeTencentClickId(parsedBody.qzGdt) ?? fromLanding?.qzGdt,
		weixinadinfo: normalizeTencentClickId(parsedBody.weixinadinfo) ?? fromLanding?.weixinadinfo,
	});
	if (!resolvedClick) {
		return jsonResponse({ ok: false, skipped: true, reason: 'missing_per_click_id' }, 200);
	}

	const nowMs = deps.now ? deps.now() : Date.now();
	const rateLimitKey = extractClientRateLimitIp(request.headers) ?? 'unknown_ip';
	const pool = await (deps.getPool ? deps.getPool() : defaultGetPool(env));

	let rateLimitOutcome: 'allowed' | 'rate_limited' | 'unavailable' = 'unavailable';
	if (pool && env['RATE_LIMIT_HASH_SECRET']?.trim()) {
		rateLimitOutcome = await (deps.enforceRateLimit ?? enforcePgRateLimit)({
			db: pool,
			secret: env['RATE_LIMIT_HASH_SECRET'],
			...TENCENT_CONVERSION_RATE_LIMIT,
			rawKey: rateLimitKey,
		});
	}
	if (rateLimitOutcome === 'unavailable') {
		const limiter = deps.memoryRateLimiter ?? getSharedMemoryRateLimiter();
		const allowed = limiter.check(
			rateLimitKey,
			TENCENT_CONVERSION_RATE_LIMIT.limit,
			TENCENT_CONVERSION_RATE_LIMIT.windowSeconds,
			nowMs,
		);
		rateLimitOutcome = allowed ? 'allowed' : 'rate_limited';
	}
	if (rateLimitOutcome === 'rate_limited') {
		return jsonResponse({ ok: false, error: 'rate_limited' }, 429);
	}

	const serverConfig = parseTencentAdsServerConfig(env);
	const actionType = serverConfig?.actionType ?? TENCENT_DEFAULT_ACTION_TYPE;
	// Always compute outer_action_id server-side from (actionType, clickId) so callers cannot bypass dedup.
	const outerActionId = createDeterministicOuterActionId({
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

	const actionTime = normalizeTencentActionTime(parsedBody.actionTime, nowMs);
	const dedupCache = deps.dedupCache ?? getSharedMemoryDedupCache();
	const claim = await claimTencentConversionSlot(
		pool,
		{
			outerActionId,
			clickId: resolvedClick.clickId,
			clickIdType: resolvedClick.clickIdType,
			actionType: serverConfig.actionType,
			landingUrl,
			downloadUrl: rawDownloadUrl,
			actionTime,
		},
		dedupCache,
		nowMs,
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

	const managedOAuthConfig = parseTencentOAuthManagedConfig(env);
	const tokenCache = deps.tokenCache ?? getSharedMemoryTencentTokenCache();
	const tokenResolution =
		managedOAuthConfig && pool
			? await resolveTencentAccessToken({
					db: pool,
					config: managedOAuthConfig,
					staticAccessToken: serverConfig.accessToken,
					accountId: String(serverConfig.accountId),
					thresholdSeconds: TENCENT_TOKEN_PROACTIVE_REFRESH_SECONDS,
					allowStaticFallback: true,
					allowStaleFallback: true,
					cache: tokenCache,
					fetchImpl: deps.oauthFetch,
					now: deps.now,
					sleep: deps.sleep,
					loserRetryDelaysMs: deps.loserRetryDelaysMs,
					createLockOwner: deps.createLockOwner,
				})
			: null;

	const forwardConversion = deps.forwardConversion ?? forwardTencentConversion;
	let result =
		tokenResolution && !tokenResolution.ok
			? {
					ok: false,
					status: 502,
					tencentMessage: tokenResolution.lastError ?? 'oauth_token_unavailable',
				}
			: await forwardConversion({
					accessToken: tokenResolution?.accessToken ?? serverConfig.accessToken,
					accountId: serverConfig.accountId,
					userActionSetId: serverConfig.userActionSetId,
					clickId: resolvedClick.clickId,
					actionType: serverConfig.actionType,
					actionTime,
					outerActionId,
					landingUrl,
					timestamp: Math.floor(nowMs / 1000),
					nonce: deps.createNonce ? deps.createNonce() : createTencentNonce(),
				});

	if (
		!result.ok &&
		isTencentAccessTokenAuthError(result.tencentCode) &&
		managedOAuthConfig &&
		pool &&
		tokenResolution?.mode === 'managed' &&
		tokenResolution.accessToken
	) {
		tokenCache.delete(managedOAuthConfig.accountId);
		const forcedRefresh = await resolveTencentAccessToken({
			db: pool,
			config: managedOAuthConfig,
			accountId: managedOAuthConfig.accountId,
			thresholdSeconds: TENCENT_TOKEN_PROACTIVE_REFRESH_SECONDS,
			force: true,
			bypassCache: true,
			staleAccessToken: tokenResolution.accessToken,
			allowStaticFallback: false,
			allowStaleFallback: false,
			cache: tokenCache,
			fetchImpl: deps.oauthFetch,
			now: deps.now,
			sleep: deps.sleep,
			loserRetryDelaysMs: deps.loserRetryDelaysMs,
			createLockOwner: deps.createLockOwner,
		});
		if (forcedRefresh.ok && forcedRefresh.accessToken) {
			const retryNowMs = deps.now ? deps.now() : Date.now();
			result = await forwardConversion({
				accessToken: forcedRefresh.accessToken,
				accountId: serverConfig.accountId,
				userActionSetId: serverConfig.userActionSetId,
				clickId: resolvedClick.clickId,
				actionType: serverConfig.actionType,
				actionTime,
				outerActionId,
				landingUrl,
				timestamp: Math.floor(retryNowMs / 1000),
				nonce: deps.createNonce ? deps.createNonce() : createTencentNonce(),
			});
		}
	}

	await finalizeTencentConversionSlot(
		pool,
		claim.store,
		{
			outerActionId,
			attempts: claim.attempts,
			ok: result.ok,
			upstreamCode: result.tencentCode ?? result.status,
			upstreamMessage: result.tencentMessage,
		},
		dedupCache,
		nowMs,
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
