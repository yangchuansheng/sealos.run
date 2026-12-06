import { createHmac } from 'node:crypto';

export type Queryable = {
	query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};

export const MIN_RATE_LIMIT_SECRET_BYTES = 32;
export const DEFAULT_PURGE_BATCH_SIZE = 500;
export const DEFAULT_OPPORTUNISTIC_PURGE_RATE = 0.01;

export function parseRateLimitSecret(raw: string | undefined): string | null {
	const trimmed = raw?.trim() ?? '';
	if (Buffer.byteLength(trimmed, 'utf8') < MIN_RATE_LIMIT_SECRET_BYTES) {
		return null;
	}
	return trimmed;
}

export function hashRateLimitKey(secret: string, scope: string, rawKey: string): string {
	if (Buffer.byteLength(secret, 'utf8') < MIN_RATE_LIMIT_SECRET_BYTES) {
		throw new Error(`Rate limit hash secret must be at least ${MIN_RATE_LIMIT_SECRET_BYTES} bytes`);
	}
	return createHmac('sha256', secret).update(`${scope}:${rawKey}`).digest('hex');
}

const RATE_LIMIT_UPSERT_SQL = `
with now_ts as (select clock_timestamp() as ts),
bucket as (
	select
		(floor(extract(epoch from ts) / $3::bigint)::bigint * $3::bigint) as ws,
		to_timestamp((floor(extract(epoch from ts) / $3::bigint)::bigint + 1) * $3::bigint) as exp
	from now_ts
)
insert into site_rate_limits (scope, key_hash, window_start, count, expires_at)
select $1, $2, bucket.ws, 1, bucket.exp from bucket
on conflict (scope, key_hash, window_start) do update
	set count = site_rate_limits.count + 1
returning count
`;

export async function checkRateLimit(
	db: Queryable,
	input: { scope: string; keyHash: string; limit: number; windowSeconds: number },
): Promise<{ allowed: boolean; count: number }> {
	if (!Number.isSafeInteger(input.limit) || input.limit < 1) {
		throw new Error(`Invalid rate limit: ${input.limit}`);
	}
	if (!Number.isSafeInteger(input.windowSeconds) || input.windowSeconds < 1) {
		throw new Error(`Invalid rate limit windowSeconds: ${input.windowSeconds}`);
	}
	const { rows } = await db.query(RATE_LIMIT_UPSERT_SQL, [input.scope, input.keyHash, input.windowSeconds]);
	const count = Number(rows[0]?.['count']);
	if (!Number.isFinite(count) || count < 1) {
		throw new Error('Missing count from site_rate_limits upsert');
	}
	return { allowed: count <= input.limit, count };
}

const PURGE_EXPIRED_SQL = `
delete from site_rate_limits
where ctid in (
	select ctid from site_rate_limits where expires_at < clock_timestamp() limit $1::integer
)
returning 1
`;

export async function purgeExpiredRateLimits(
	db: Queryable,
	batchSize: number = DEFAULT_PURGE_BATCH_SIZE,
): Promise<number> {
	if (!Number.isSafeInteger(batchSize) || batchSize < 1) {
		throw new Error(`Invalid rate limit purge batchSize: ${batchSize}`);
	}
	const { rows } = await db.query(PURGE_EXPIRED_SQL, [batchSize]);
	return rows.length;
}
