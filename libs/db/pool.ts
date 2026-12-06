import 'server-only';
import { Pool } from 'pg';
import { createPoolRegistry, type PoolRegistry } from './pool-config.ts';

const globalForPools = globalThis as typeof globalThis & {
	sharedPgPoolRegistry?: PoolRegistry<Pool>;
};

function getRegistry(): PoolRegistry<Pool> {
	globalForPools.sharedPgPoolRegistry ??= createPoolRegistry(
		(connectionString, max) =>
			new Pool({
				connectionString,
				max,
				connectionTimeoutMillis: 3000,
			}),
		(pool) => pool.end(),
	);
	return globalForPools.sharedPgPoolRegistry;
}

export function getSharedPool(connectionString: string, env: Record<string, string | undefined> = process.env): Pool {
	return getRegistry().get(connectionString, env['PG_POOL_MAX']);
}

export function getOptionalPool(
	envVarName: string,
	env: Record<string, string | undefined> = process.env,
): Pool | null {
	const connectionString = env[envVarName]?.trim();
	if (!connectionString) {
		return null;
	}
	return getSharedPool(connectionString, env);
}

export async function closeAllSharedPools(): Promise<void> {
	if (!globalForPools.sharedPgPoolRegistry) {
		return;
	}
	await globalForPools.sharedPgPoolRegistry.closeAll();
}
