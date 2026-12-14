import 'server-only';
import type { Pool } from 'pg';
import { getSharedPool } from '../db/pool.ts';
import { resolveVibegameDatabaseUrl } from './config.ts';

/** Vibe Game uses the showcase pool when both features point at the same DSN. */
export function getVibegamePool(): Pool | null {
	try {
		return getSharedPool(resolveVibegameDatabaseUrl());
	} catch {
		return null;
	}
}
