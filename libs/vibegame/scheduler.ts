import { shouldThrottleScheduledSync, synchronizeVibegame, VIBEGAME_THROTTLE_WINDOW_MS } from './sync.ts';

export { shouldThrottleScheduledSync, VIBEGAME_THROTTLE_WINDOW_MS };

export const VIBEGAME_SCHEDULE_INTERVAL_MS = 5 * 60 * 1000;
export const VIBEGAME_MAX_JITTER_MS = 30_000;

export function computeNextDelayMs(baseMs: number, maxJitterMs: number, random: () => number = Math.random): number {
	const clamped = Math.min(1, Math.max(0, random()));
	return baseMs + Math.round(clamped * maxJitterMs);
}

type SchedulerGlobal = typeof globalThis & { vibegameSyncSchedulerStarted?: boolean };
const globalForScheduler = globalThis as SchedulerGlobal;

function scheduleNext(): void {
	const timer = setTimeout(
		() => {
			void runScheduledSync();
		},
		computeNextDelayMs(VIBEGAME_SCHEDULE_INTERVAL_MS, VIBEGAME_MAX_JITTER_MS),
	);
	timer.unref();
}

async function runScheduledSync(): Promise<void> {
	try {
		const result = await synchronizeVibegame({ force: false, scheduled: true });
		switch (result.status) {
			case 'ok':
				break;
			case 'busy':
			case 'skipped':
				break;
			case 'blocked':
				console.warn(`[vibegame] scheduled sync blocked: ${result.reason}`);
				break;
			case 'failed':
				console.error(`[vibegame] scheduled sync failed: ${result.reason}`);
				break;
			case 'unconfigured':
				console.warn(`[vibegame] scheduled sync is unconfigured; missing: ${result.missing?.join(', ')}`);
				break;
		}
		if ('alertFailed' in result && result.alertFailed) {
			console.warn(`[vibegame] scheduled sync alert delivery failed during ${result.status}`);
		}
	} catch (error) {
		console.error('[vibegame] scheduled sync failed unexpectedly', error);
	} finally {
		scheduleNext();
	}
}

export function startVibegameScheduler(): void {
	if (globalForScheduler.vibegameSyncSchedulerStarted) return;
	globalForScheduler.vibegameSyncSchedulerStarted = true;
	scheduleNext();
}
