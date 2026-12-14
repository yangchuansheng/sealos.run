import { sendVibegameAlert } from './alerts.ts';
import { publishVibegameCatalog } from './catalog.ts';
import { loadVibegameConfig, type VibegameConfig, VibegameConfigError } from './config.ts';
import { getVibegamePool } from './db.ts';
import { probeEmbeddability } from './embed-probe.ts';
import { storeVibegameMedia } from './media.ts';
import { synchronizeVibegamePublication, type VibegamePublicationResult } from './publication.ts';
import { readVibegameRecords } from './source-table.ts';
import { readLastSyncedAt, recordLastSyncedAt } from './store.ts';

const LOCK_ID = 7_301_534;
export const VIBEGAME_THROTTLE_WINDOW_MS = 270_000;

export type VibegameSyncResult =
	| VibegamePublicationResult
	| { status: 'busy' | 'skipped' }
	| { status: 'unconfigured'; missing: string[] };

type SyncClient = {
	query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
	release: (destroy?: boolean) => void;
};
type SyncPool = { connect: () => Promise<SyncClient> };

export type VibegameSyncDeps = {
	enabled: () => boolean;
	getPool: () => SyncPool | null;
	loadConfig: () => VibegameConfig;
	now?: () => number;
};

export function shouldThrottleScheduledSync(
	lastSyncedAt: Date | null,
	nowMs: number,
	minIntervalMs: number = VIBEGAME_THROTTLE_WINDOW_MS,
): boolean {
	if (!lastSyncedAt) return false;
	return nowMs - lastSyncedAt.getTime() < minIntervalMs;
}

const defaultDeps: VibegameSyncDeps = {
	enabled: () => process.env['VIBEGAME_SYNC_ENABLED'] === '1',
	getPool: () => getVibegamePool() as unknown as SyncPool | null,
	loadConfig: () => loadVibegameConfig(),
	now: () => Date.now(),
};

export async function runVibegameSync(
	{ force, scheduled = false }: { force: boolean; scheduled?: boolean },
	deps: VibegameSyncDeps = defaultDeps,
): Promise<VibegameSyncResult> {
	if (!deps.enabled()) return { status: 'unconfigured', missing: ['VIBEGAME_SYNC_ENABLED'] };
	const pool = deps.getPool();
	if (!pool) return { status: 'unconfigured', missing: ['VIBEGAME_DATABASE_URL or SHOWCASE_DATABASE_URL'] };

	let config: VibegameConfig;
	try {
		config = deps.loadConfig();
	} catch (error) {
		if (error instanceof VibegameConfigError) return { status: 'unconfigured', missing: error.missing };
		throw error;
	}

	let db: SyncClient | undefined;
	let locked = false;
	let destroy = false;
	try {
		db = await pool.connect();
		const lock = await db.query('select pg_try_advisory_lock($1) as locked', [LOCK_ID]);
		if (!lock.rows[0]?.['locked']) return { status: 'busy' };
		locked = true;

		if (scheduled) {
			const lastSyncedAt = await readLastSyncedAt(db);
			if (shouldThrottleScheduledSync(lastSyncedAt, deps.now?.() ?? Date.now())) return { status: 'skipped' };
		}

		const result = await synchronizeVibegamePublication(
			db,
			{
				readRecords: () => readVibegameRecords(config.feishu),
				storeMedia: (id, media, existing) => storeVibegameMedia(config, id, media, existing),
				probe: (url) => probeEmbeddability(url),
				publish: (games) => publishVibegameCatalog(config, games),
				notify: config.alertChatId ? (message) => sendVibegameAlert(config, message) : undefined,
			},
			{ force },
		);
		await recordLastSyncedAt(db);
		return result;
	} catch (error) {
		destroy = true;
		console.error('[vibegame] sync connection failed', error);
		return { status: 'failed', reason: 'Vibe Game 同步连接失败' };
	} finally {
		if (db) {
			if (locked) {
				try {
					await db.query('select pg_advisory_unlock($1)', [LOCK_ID]);
				} catch (error) {
					console.error('[vibegame] failed to release sync lock', error);
				}
			}
			db.release(destroy);
		}
	}
}

export async function synchronizeVibegame(options: {
	force: boolean;
	scheduled?: boolean;
}): Promise<VibegameSyncResult> {
	return runVibegameSync(options);
}
