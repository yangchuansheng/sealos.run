import { createHash, randomBytes } from 'node:crypto';
import type { Queryable } from '../db/rate-limit.ts';
import {
	isTencentCnDeployment,
	normalizeTencentActionType,
	TENCENT_ATTRIBUTION_TTL_MS,
	type TencentActionType,
	type TencentClickIdType,
} from './tencent-conversion.ts';

export type TencentAdsServerConfig = {
	accessToken: string;
	accountId: number;
	userActionSetId: number;
	actionType: TencentActionType;
};

export type TencentDedupClaimResult = {
	claimed: boolean;
	store: 'postgres' | 'memory';
	attempts?: number;
};

export type TencentOutboxRecordInput = {
	outerActionId: string;
	clickId: string;
	clickIdType: TencentClickIdType;
	actionType: TencentActionType;
	landingUrl: string;
	downloadUrl: string;
	actionTime: number;
};

export const TENCENT_PENDING_LEASE_SECONDS = 120;
const TENCENT_PENDING_LEASE_MS = TENCENT_PENDING_LEASE_SECONDS * 1000;
const MAX_MEMORY_DEDUP_ENTRIES = 10_000;
const MEMORY_DEDUP_TTL_MS = TENCENT_ATTRIBUTION_TTL_MS;
const MAX_MEMORY_RATE_LIMIT_ENTRIES = 5_000;
const IPV4_PATTERN = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HEXTET_PATTERN = /^[0-9a-f]{1,4}$/i;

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

	const actionType = normalizeTencentActionType(env['TENCENT_ADS_DOWNLOAD_ACTION_TYPE']);

	return {
		accessToken,
		accountId,
		userActionSetId,
		actionType,
	};
}

/**
 * Compute a deterministic, bounded outer_action_id per click and action type so
 * repeated download clicks are idempotently deduplicated locally and on Tencent Ads.
 */
export function createDeterministicOuterActionId(input: { clickId: string; actionType: TencentActionType }): string {
	const digest = createHash('sha256').update(`${input.actionType}:${input.clickId}`).digest('hex').slice(0, 32);
	return `dl_${digest}`;
}

export function createTencentNonce(): string {
	return randomBytes(16).toString('hex');
}

function parseIpv6Hextets(rawAddress: string): number[] | undefined {
	let value = rawAddress.trim();
	if (value.startsWith('[') && value.endsWith(']')) {
		value = value.slice(1, -1);
	}
	const zoneIndex = value.indexOf('%');
	if (zoneIndex !== -1) {
		value = value.slice(0, zoneIndex);
	}
	if (!value || !value.includes(':')) return undefined;

	const doubleColonParts = value.split('::');
	if (doubleColonParts.length > 2) return undefined;

	const expandSide = (side: string, allowIpv4Tail: boolean): number[] | undefined => {
		if (!side) return [];
		const parts = side.split(':');
		const hextets: number[] = [];
		for (let i = 0; i < parts.length; i += 1) {
			const part = parts[i] ?? '';
			if (allowIpv4Tail && i === parts.length - 1 && part.includes('.')) {
				if (!IPV4_PATTERN.test(part)) return undefined;
				const octets = part.split('.').map(Number);
				hextets.push(((octets[0] ?? 0) << 8) | (octets[1] ?? 0));
				hextets.push(((octets[2] ?? 0) << 8) | (octets[3] ?? 0));
				continue;
			}
			if (!HEXTET_PATTERN.test(part)) return undefined;
			hextets.push(Number.parseInt(part, 16));
		}
		return hextets;
	};

	if (doubleColonParts.length === 1) {
		const full = expandSide(doubleColonParts[0] ?? '', true);
		return full && full.length === 8 ? full : undefined;
	}

	const left = expandSide(doubleColonParts[0] ?? '', false);
	const right = expandSide(doubleColonParts[1] ?? '', true);
	if (!left || !right) return undefined;
	const missing = 8 - (left.length + right.length);
	if (missing < 1) return undefined;
	return [...left, ...new Array<number>(missing).fill(0), ...right];
}

/**
 * Normalize an IPv4 or IPv6 address into a stable rate-limit key.
 * - IPv4 and IPv4-mapped IPv6 (::ffff:a.b.c.d) return dotted IPv4.
 * - Native IPv6 returns the canonical /64 prefix (e.g. 2408:8207:1921:abcd::/64).
 */
export function normalizeClientRateLimitIp(rawCandidate: string): string | undefined {
	const trimmed = rawCandidate.trim();
	if (!trimmed) return undefined;
	if (IPV4_PATTERN.test(trimmed)) {
		return trimmed;
	}
	const hextets = parseIpv6Hextets(trimmed);
	if (!hextets) return undefined;
	const isIpv4Mapped =
		hextets[0] === 0 &&
		hextets[1] === 0 &&
		hextets[2] === 0 &&
		hextets[3] === 0 &&
		hextets[4] === 0 &&
		hextets[5] === 0xffff;
	if (isIpv4Mapped) {
		const high = hextets[6] ?? 0;
		const low = hextets[7] ?? 0;
		return `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
	}
	const prefix = hextets
		.slice(0, 4)
		.map((part) => part.toString(16))
		.join(':');
	return `${prefix}::/64`;
}

export function extractClientRateLimitIp(headers: Pick<Headers, 'get'>): string | undefined {
	const forwarded = headers.get('x-forwarded-for');
	const candidates = [
		headers.get('x-real-ip')?.trim() ?? '',
		...(forwarded ? forwarded.split(',').map((entry) => entry.trim()) : []),
	];
	for (const candidate of candidates) {
		const normalized = normalizeClientRateLimitIp(candidate);
		if (normalized) {
			return normalized;
		}
	}
	return undefined;
}

type MemoryDedupEntry = {
	status: 'pending' | 'sent';
	expiresAt: number;
};

export class MemoryTencentDedupCache {
	private readonly entries = new Map<string, MemoryDedupEntry>();

	claim(key: string, nowMs: number = Date.now()): boolean {
		this.prune(nowMs);
		const existing = this.entries.get(key);
		if (existing && existing.expiresAt > nowMs) {
			return false;
		}
		if (this.entries.size >= MAX_MEMORY_DEDUP_ENTRIES) {
			const oldestKey = this.entries.keys().next().value;
			if (oldestKey !== undefined) {
				this.entries.delete(oldestKey);
			}
		}
		this.entries.set(key, { status: 'pending', expiresAt: nowMs + TENCENT_PENDING_LEASE_MS });
		return true;
	}

	markSent(key: string, nowMs: number = Date.now()): void {
		this.entries.set(key, { status: 'sent', expiresAt: nowMs + MEMORY_DEDUP_TTL_MS });
	}

	release(key: string): void {
		this.entries.delete(key);
	}

	private prune(nowMs: number): void {
		if (this.entries.size < 256) return;
		for (const [key, entry] of this.entries) {
			if (entry.expiresAt <= nowMs) {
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

const CLAIM_OUTBOX_SQL = `
insert into ad_conversion_outbox (
	outer_action_id,
	click_id,
	click_id_type,
	action_type,
	landing_url,
	download_url,
	action_time,
	status,
	attempts,
	created_at,
	updated_at
) values ($1, $2, $3, $4, $5, $6, $7, 'pending', 1, clock_timestamp(), clock_timestamp())
on conflict (outer_action_id) do update
set
	status = 'pending',
	attempts = ad_conversion_outbox.attempts + 1,
	action_time = excluded.action_time,
	updated_at = clock_timestamp()
where ad_conversion_outbox.status = 'failed'
	or (
		ad_conversion_outbox.status = 'pending'
		and ad_conversion_outbox.updated_at < clock_timestamp() - ($8::integer * interval '1 second')
	)
returning outer_action_id, attempts
`;

const FINALIZE_OUTBOX_SENT_SQL = `
update ad_conversion_outbox
set status = 'sent', upstream_code = $2, upstream_message = $3, updated_at = clock_timestamp(), sent_at = clock_timestamp()
where outer_action_id = $1 and status = 'pending' and attempts = $4
`;

const FINALIZE_OUTBOX_FAILED_SQL = `
update ad_conversion_outbox
set status = 'failed', upstream_code = $2, upstream_message = $3, updated_at = clock_timestamp()
where outer_action_id = $1 and status = 'pending' and attempts = $4
`;

function isUndefinedTableError(error: unknown): boolean {
	return Boolean(
		error && typeof error === 'object' && 'code' in error && (error as { code?: unknown }).code === '42P01',
	);
}

/**
 * Claim an idempotent conversion slot for outer_action_id.
 * Uses Postgres ad_conversion_outbox when available and migrated (reclaiming failed or stale pending rows),
 * and gracefully falls back to bounded in-memory deduplication when DB is optional/unmigrated.
 */
export async function claimTencentConversionSlot(
	db: Queryable | null,
	input: TencentOutboxRecordInput,
	memoryCache: MemoryTencentDedupCache = getSharedMemoryDedupCache(),
	nowMs: number = Date.now(),
): Promise<TencentDedupClaimResult> {
	if (db) {
		try {
			const { rows } = await db.query(CLAIM_OUTBOX_SQL, [
				input.outerActionId,
				input.clickId,
				input.clickIdType,
				input.actionType,
				input.landingUrl,
				input.downloadUrl,
				input.actionTime,
				TENCENT_PENDING_LEASE_SECONDS,
			]);
			if (rows.length === 0) {
				return { claimed: false, store: 'postgres' };
			}
			const parsedAttempts = Number(rows[0]?.['attempts']);
			const attempts = Number.isSafeInteger(parsedAttempts) && parsedAttempts >= 1 ? parsedAttempts : 1;
			return { claimed: true, store: 'postgres', attempts };
		} catch (error) {
			if (!isUndefinedTableError(error)) {
				console.warn('[tencent-conversion] Postgres dedup claim failed, falling back to memory cache', error);
			}
		}
	}

	return {
		claimed: memoryCache.claim(input.outerActionId, nowMs),
		store: 'memory',
	};
}

export async function finalizeTencentConversionSlot(
	db: Queryable | null,
	store: 'postgres' | 'memory',
	params: {
		outerActionId: string;
		attempts?: number;
		ok: boolean;
		upstreamCode?: number;
		upstreamMessage?: string;
	},
	memoryCache: MemoryTencentDedupCache = getSharedMemoryDedupCache(),
	nowMs: number = Date.now(),
): Promise<void> {
	if (store === 'postgres' && db) {
		const attempts = params.attempts ?? 1;
		try {
			if (params.ok) {
				await db.query(FINALIZE_OUTBOX_SENT_SQL, [
					params.outerActionId,
					params.upstreamCode ?? 0,
					params.upstreamMessage ?? null,
					attempts,
				]);
			} else {
				await db.query(FINALIZE_OUTBOX_FAILED_SQL, [
					params.outerActionId,
					params.upstreamCode ?? null,
					params.upstreamMessage ?? null,
					attempts,
				]);
			}
			return;
		} catch (error) {
			console.warn('[tencent-conversion] Postgres outbox finalization failed', error);
		}
	}

	if (params.ok) {
		memoryCache.markSent(params.outerActionId, nowMs);
	} else {
		memoryCache.release(params.outerActionId);
	}
}
