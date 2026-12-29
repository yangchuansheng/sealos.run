import type { Queryable } from '../../../../libs/db/rate-limit.ts';
import { isTencentCnDeployment } from '../../../../libs/utils/tencent-conversion.ts';
import {
	authenticateTencentRefreshBearer,
	getSharedMemoryTencentTokenCache,
	type MemoryTencentTokenCache,
	parseTencentOAuthManagedConfig,
	resolveTencentAccessToken,
	TENCENT_TOKEN_ENDPOINT_REFRESH_SECONDS,
} from '../../../../libs/utils/tencent-oauth-token.ts';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 4096;

type TencentTokenRefreshResponseBody = {
	ok: boolean;
	refreshed: boolean;
	accountId: string | null;
	accessTokenExpiresAt: string | null;
	refreshTokenExpiresAt: string | null;
	lastError: string | null;
};

export type TencentTokenRefreshRouteDeps = {
	env?: Record<string, string | undefined>;
	getPool?: () => Queryable | null | Promise<Queryable | null>;
	fetchImpl?: typeof fetch;
	tokenCache?: MemoryTencentTokenCache;
	now?: () => number;
	sleep?: (ms: number) => Promise<void>;
	loserRetryDelaysMs?: readonly number[];
	createLockOwner?: () => string;
};

function jsonResponse(body: TencentTokenRefreshResponseBody, status: number): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Cache-Control': 'no-store',
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
}

async function defaultGetPool(env: Record<string, string | undefined>): Promise<Queryable | null> {
	const { getOptionalPool } = await import('../../../../libs/db/pool.ts');
	return getOptionalPool('ACQUISITION_DATABASE_URL', env) ?? getOptionalPool('SHOWCASE_DATABASE_URL', env);
}

export async function handleTencentTokenRefreshRequest(
	request: Request,
	deps: TencentTokenRefreshRouteDeps = {},
): Promise<Response> {
	const env = deps.env ?? process.env;
	if (!isTencentCnDeployment(env)) {
		return jsonResponse(
			{
				ok: false,
				refreshed: false,
				accountId: null,
				accessTokenExpiresAt: null,
				refreshTokenExpiresAt: null,
				lastError: 'not_found',
			},
			404,
		);
	}

	const auth = authenticateTencentRefreshBearer(
		request.headers.get('authorization'),
		env['TENCENT_ADS_TOKEN_REFRESH_SECRET'],
	);
	if (!auth.ok) {
		return jsonResponse(
			{
				ok: false,
				refreshed: false,
				accountId: null,
				accessTokenExpiresAt: null,
				refreshTokenExpiresAt: null,
				lastError: auth.status === 503 ? 'refresh_secret_unconfigured' : 'unauthorized',
			},
			auth.status,
		);
	}

	let force = false;
	try {
		const raw = await request.text();
		if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
			return jsonResponse(
				{
					ok: false,
					refreshed: false,
					accountId: null,
					accessTokenExpiresAt: null,
					refreshTokenExpiresAt: null,
					lastError: 'payload_too_large',
				},
				413,
			);
		}
		if (raw.trim().length > 0) {
			const decoded: unknown = JSON.parse(raw);
			if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
				return jsonResponse(
					{
						ok: false,
						refreshed: false,
						accountId: null,
						accessTokenExpiresAt: null,
						refreshTokenExpiresAt: null,
						lastError: 'invalid_json_body',
					},
					400,
				);
			}
			const record = decoded as Record<string, unknown>;
			if (record['force'] !== undefined && typeof record['force'] !== 'boolean') {
				return jsonResponse(
					{
						ok: false,
						refreshed: false,
						accountId: null,
						accessTokenExpiresAt: null,
						refreshTokenExpiresAt: null,
						lastError: 'invalid_force_flag',
					},
					400,
				);
			}
			force = record['force'] === true;
		}
	} catch {
		return jsonResponse(
			{
				ok: false,
				refreshed: false,
				accountId: null,
				accessTokenExpiresAt: null,
				refreshTokenExpiresAt: null,
				lastError: 'invalid_json_body',
			},
			400,
		);
	}

	const managedConfig = parseTencentOAuthManagedConfig(env);
	const pool = await (deps.getPool ? deps.getPool() : defaultGetPool(env));
	if (!managedConfig || !pool) {
		return jsonResponse(
			{
				ok: false,
				refreshed: false,
				accountId: managedConfig?.accountId ?? null,
				accessTokenExpiresAt: null,
				refreshTokenExpiresAt: null,
				lastError: 'oauth_token_store_not_configured',
			},
			503,
		);
	}

	const result = await resolveTencentAccessToken({
		db: pool,
		config: managedConfig,
		thresholdSeconds: TENCENT_TOKEN_ENDPOINT_REFRESH_SECONDS,
		force,
		bypassCache: true,
		allowStaticFallback: false,
		allowStaleFallback: false,
		cache: deps.tokenCache ?? getSharedMemoryTencentTokenCache(),
		fetchImpl: deps.fetchImpl,
		now: deps.now,
		sleep: deps.sleep,
		loserRetryDelaysMs: deps.loserRetryDelaysMs,
		createLockOwner: deps.createLockOwner,
	});

	const status = result.ok ? 200 : result.tableMissing ? 503 : result.busy ? 409 : 502;
	return jsonResponse(
		{
			ok: result.ok,
			refreshed: result.refreshed,
			accountId: result.accountId || managedConfig.accountId,
			accessTokenExpiresAt: result.accessTokenExpiresAt,
			refreshTokenExpiresAt: result.refreshTokenExpiresAt,
			lastError: result.lastError,
		},
		status,
	);
}

export async function POST(request: Request): Promise<Response> {
	return handleTencentTokenRefreshRequest(request);
}
