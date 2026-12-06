export const DEFAULT_PG_POOL_MAX = 5;
export const MIN_PG_POOL_MAX = 3;
export const MAX_PG_POOL_MAX = 20;

const POSITIVE_INT = /^\d+$/;

export function parsePoolMax(raw: string | undefined): number {
	const trimmed = raw?.trim() ?? '';
	if (!trimmed) {
		return DEFAULT_PG_POOL_MAX;
	}
	if (!POSITIVE_INT.test(trimmed)) {
		throw new Error(`Invalid PG_POOL_MAX="${raw}": expected integer in [${MIN_PG_POOL_MAX}, ${MAX_PG_POOL_MAX}]`);
	}
	const value = Number(trimmed);
	if (!Number.isSafeInteger(value) || value < MIN_PG_POOL_MAX || value > MAX_PG_POOL_MAX) {
		throw new Error(`Invalid PG_POOL_MAX="${raw}": expected integer in [${MIN_PG_POOL_MAX}, ${MAX_PG_POOL_MAX}]`);
	}
	return value;
}

export type PoolRegistry<TPool> = {
	get: (dsn: string, rawMax?: string) => TPool;
	closeAll: () => Promise<void>;
	size: () => number;
};

export function createPoolRegistry<TPool>(
	factory: (dsn: string, max: number) => TPool,
	destroy: (pool: TPool) => Promise<void>,
): PoolRegistry<TPool> {
	const pools = new Map<string, TPool>();

	return {
		get(dsn: string, rawMax?: string): TPool {
			const normalized = dsn.trim();
			if (!normalized) {
				throw new Error('PostgreSQL connection string must not be empty');
			}
			const max = parsePoolMax(rawMax);
			const existing = pools.get(normalized);
			if (existing !== undefined) {
				return existing;
			}
			const created = factory(normalized, max);
			pools.set(normalized, created);
			return created;
		},
		async closeAll(): Promise<void> {
			const current = Array.from(pools.values());
			pools.clear();
			await Promise.all(current.map((pool) => destroy(pool)));
		},
		size(): number {
			return pools.size;
		},
	};
}
