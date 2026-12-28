import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { Queryable } from '../db/rate-limit.ts';
import {
	isTencentCnDeployment,
	normalizeTencentActionType,
	normalizeTencentCustomAction,
	TENCENT_ADS_API_ENDPOINT,
	TENCENT_ATTRIBUTION_TTL_MS,
	type TencentActionType,
	type TencentClickIdType,
} from './tencent-conversion.ts';

export type TencentAdsServerConfig = {
	accessToken: string;
	accountId: number;
	userActionSetId: number;
	actionType: TencentActionType;
	customAction: string;
	endpoint: string;
};

export type TencentDedupClaimResult = {
	claimed: boolean;
	store: 'postgres' | 'memory';
};

export type TencentAttributionRecordInput = {
	attributionId: string;
	clickId: string;
	clickIdType: TencentClickIdType;
	accountId: number;
	weixinadinfo?: string;
	wxAid?: string;
	landingUrl: string;
	utmSource?: string;
	utmMedium?: string;
	utmCampaign?: string;
	utmContent?: string;
	utmTerm?: string;
	visitorId?: string;
	clientIpHash?: string;
	osFamily?: string;
	arch?: string;
	actionType: TencentActionType;
	outerActionId: string;
};

const MAX_MEMORY_DEDUP_ENTRIES = 10_000;
const MEMORY_DEDUP_TTL_MS = TENCENT_ATTRIBUTION_TTL_MS;
const MAX_MEMORY_RATE_LIMIT_ENTRIES = 5_000;

function parsePositiveSafeInt(raw: string | undefined): number | undefined {
	if (!raw) return undefined;
	const trimmed = raw.trim();
	if (!/^\d{1,16}$/.test(trimmed)) return undefined;
	const parsed = Number(trimmed);
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function parseTencentAdsServerConfig(
	env: Record<string, string | undefined> = process.env,
): TencentAdsServerConfig | null {
	if (!isTencentCnDeployment(env)) {
		return null;
	}
	const accessToken = env['TENCENT_ADS_ACCESS_TOKEN']?.trim();
	const accountId = parsePositiveSafeInt(env['TENCENT_ADS_ACCOUNT_ID']);
	const userActionSetId = parsePositiveSafeInt(env['TENCENT_ADS_USER_ACTION_SET_ID']);
	if (!accessToken || !accountId || !userActionSetId) {
		return null;
	}

	const rawEndpoint = env['TENCENT_ADS_API_ENDPOINT']?.trim() || TENCENT_ADS_API_ENDPOINT;
	let endpoint: string;
	try {
		const parsed = new URL(rawEndpoint);
		if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
			return null;
		}
		endpoint = parsed.toString();
	} catch {
		return null;
	}

	const actionType = normalizeTencentActionType(env['TENCENT_ADS_DOWNLOAD_ACTION_TYPE']);
	const customAction = normalizeTencentCustomAction(env['TENCENT_ADS_CUSTOM_ACTION']);

	return {
		accessToken,
		accountId,
		userActionSetId,
		actionType,
		customAction,
		endpoint,
	};
}

/**
 * Compute a deterministic, bounded outer_action_id per click and action type so
 * repeated download clicks are idempotently deduplicated locally and on Tencent Ads.
 */
export function createDeterministicOuterActionId(input: { clickId: string; actionType: TencentActionType }): string {
	const digest = createHash('sha256').update(`${input.actionType}:${input.clickId}`).digest('hex').slice(0, 32);
	return `dl:${digest}`;
}

export function createTencentNonce(): string {
	return randomBytes(16).toString('hex');
}

export function hashClientIpForAttribution(
	clientIp: string | undefined,
	secret: string | undefined,
): string | undefined {
	if (!clientIp) return undefined;
	const key = secret?.trim();
	if (key && Buffer.byteLength(key, 'utf8') >= 32) {
		return createHmac('sha256', key).update(`tencent_attr_ip:${clientIp}`).digest('hex');
	}
	return createHash('sha256').update(`tencent_attr_ip:${clientIp}`).digest('hex');
}

export function inferOsAndArchFromDownloadUrl(downloadUrl: string): { osFamily?: string; arch?: string } {
	try {
		const pathname = new URL(downloadUrl).pathname.toLowerCase();
		if (pathname.endsWith('.exe')) {
			return { osFamily: 'windows', arch: /(?:arm64|aarch64)/i.test(pathname) ? 'arm64' : 'x64' };
		}
		if (pathname.endsWith('.dmg')) {
			if (/(?:arm64|aarch64)/i.test(pathname)) return { osFamily: 'macos', arch: 'arm64' };
			if (/(?:x64|x86_64|intel)/i.test(pathname)) return { osFamily: 'macos', arch: 'x64' };
			return { osFamily: 'macos' };
		}
		return {};
	} catch {
		return {};
	}
}

export class MemoryTencentDedupCache {
	private readonly entries = new Map<string, number>();

	claim(key: string, nowMs: number = Date.now()): boolean {
		this.prune(nowMs);
		const expiresAt = this.entries.get(key);
		if (expiresAt !== undefined && expiresAt > nowMs) {
			return false;
		}
		if (this.entries.size >= MAX_MEMORY_DEDUP_ENTRIES) {
			const oldestKey = this.entries.keys().next().value;
			if (oldestKey !== undefined) {
				this.entries.delete(oldestKey);
			}
		}
		this.entries.set(key, nowMs + MEMORY_DEDUP_TTL_MS);
		return true;
	}

	release(key: string): void {
		this.entries.delete(key);
	}

	private prune(nowMs: number): void {
		if (this.entries.size < 256) return;
		for (const [key, expiresAt] of this.entries) {
			if (expiresAt <= nowMs) {
				this.entries.delete(key);
			}
		}
	}
}

export class MemoryRateLimiter {
	private readonly buckets = new Map<string, { windowStart: number; count: number }>();

	check(key: string, limit: number, windowSeconds: number, nowMs: number = Date.now()): boolean {
		const windowStart = Math.floor(nowMs / 1000 / windowSeconds) * windowSeconds;
		const existing = this.buckets.get(key);
		if (!existing || existing.windowStart !== windowStart) {
			if (this.buckets.size >= MAX_MEMORY_RATE_LIMIT_ENTRIES) {
				const oldestKey = this.buckets.keys().next().value;
				if (oldestKey !== undefined) {
					this.buckets.delete(oldestKey);
				}
			}
			this.buckets.set(key, { windowStart, count: 1 });
			return true;
		}
		existing.count += 1;
		return existing.count <= limit;
	}
}

const globalForTencentConversion = globalThis as typeof globalThis & {
	tencentDedupCache?: MemoryTencentDedupCache;
	tencentRateLimiter?: MemoryRateLimiter;
};

export function getSharedMemoryDedupCache(): MemoryTencentDedupCache {
	globalForTencentConversion.tencentDedupCache ??= new MemoryTencentDedupCache();
	return globalForTencentConversion.tencentDedupCache;
}

export function getSharedMemoryRateLimiter(): MemoryRateLimiter {
	globalForTencentConversion.tencentRateLimiter ??= new MemoryRateLimiter();
	return globalForTencentConversion.tencentRateLimiter;
}

const INSERT_ATTRIBUTION_SQL = `
insert into ad_download_attributions (
	attribution_id,
	channel,
	click_id,
	click_id_type,
	ad_account_id,
	weixinadinfo,
	wx_aid,
	landing_url,
	utm_source,
	utm_medium,
	utm_campaign,
	utm_content,
	utm_term,
	visitor_id,
	client_ip_hash,
	os_family,
	arch,
	downloaded_at,
	expires_at
) values (
	$1, 'tencent', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
	clock_timestamp(), clock_timestamp() + interval '7 days'
)
on conflict (attribution_id) do nothing
`;

const CLAIM_OUTBOX_SQL = `
insert into ad_conversion_outbox (
	outer_action_id,
	attribution_id,
	action_type,
	status,
	attempts,
	created_at
) values ($1, $2, $3, 'pending', 1, clock_timestamp())
on conflict (outer_action_id) do nothing
returning outer_action_id
`;

const FINALIZE_OUTBOX_SENT_SQL = `
update ad_conversion_outbox
set status = 'sent', upstream_code = $2, upstream_message = $3, sent_at = clock_timestamp()
where outer_action_id = $1
`;

const RELEASE_OUTBOX_FAILED_SQL = `
delete from ad_conversion_outbox
where outer_action_id = $1 and status = 'pending'
`;

function isUndefinedTableError(error: unknown): boolean {
	return Boolean(
		error && typeof error === 'object' && 'code' in error && (error as { code?: unknown }).code === '42P01',
	);
}

/**
 * Claim an idempotent conversion slot for outer_action_id.
 * Uses Postgres ad_conversion_outbox + ad_download_attributions when available and migrated,
 * and gracefully falls back to bounded in-memory deduplication when DB is optional/unmigrated.
 */
export async function claimTencentConversionSlot(
	db: Queryable | null,
	input: TencentAttributionRecordInput,
	memoryCache: MemoryTencentDedupCache = getSharedMemoryDedupCache(),
): Promise<TencentDedupClaimResult> {
	if (db) {
		try {
			await db.query(INSERT_ATTRIBUTION_SQL, [
				input.attributionId,
				input.clickId,
				input.clickIdType,
				String(input.accountId),
				input.weixinadinfo ?? null,
				input.wxAid ?? null,
				input.landingUrl,
				input.utmSource ?? null,
				input.utmMedium ?? null,
				input.utmCampaign ?? null,
				input.utmContent ?? null,
				input.utmTerm ?? null,
				input.visitorId ?? null,
				input.clientIpHash ?? null,
				input.osFamily ?? null,
				input.arch ?? null,
			]);
			const { rows } = await db.query(CLAIM_OUTBOX_SQL, [
				input.outerActionId,
				input.attributionId,
				input.actionType,
			]);
			return { claimed: rows.length > 0, store: 'postgres' };
		} catch (error) {
			if (!isUndefinedTableError(error)) {
				console.warn('[tencent-conversion] Postgres dedup claim failed, falling back to memory cache', error);
			}
		}
	}

	return {
		claimed: memoryCache.claim(input.outerActionId),
		store: 'memory',
	};
}

export async function finalizeTencentConversionSlot(
	db: Queryable | null,
	store: 'postgres' | 'memory',
	params: {
		outerActionId: string;
		ok: boolean;
		upstreamCode?: number;
		upstreamMessage?: string;
	},
	memoryCache: MemoryTencentDedupCache = getSharedMemoryDedupCache(),
): Promise<void> {
	if (store === 'postgres' && db) {
		try {
			if (params.ok) {
				await db.query(FINALIZE_OUTBOX_SENT_SQL, [
					params.outerActionId,
					params.upstreamCode ?? 0,
					params.upstreamMessage ?? null,
				]);
			} else {
				await db.query(RELEASE_OUTBOX_FAILED_SQL, [params.outerActionId]);
			}
			return;
		} catch (error) {
			console.warn('[tencent-conversion] Postgres outbox finalization failed', error);
		}
	}

	if (!params.ok) {
		memoryCache.release(params.outerActionId);
	}
}
