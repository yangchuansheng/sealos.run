import 'server-only';
import type { Pool } from 'pg';
import { getOptionalPool } from '@/libs/db/pool';

/**
 * Connection pool for showcase votes, sync, and rate limiting, or null when
 * SHOWCASE_DATABASE_URL is not configured. Shares a single Pool per identical DSN.
 */
export function getShowcasePool(): Pool | null {
	return getOptionalPool('SHOWCASE_DATABASE_URL');
}
