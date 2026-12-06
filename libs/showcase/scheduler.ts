import 'server-only';
import { runSync } from './sync';
import { computeNextDelayMs, SHOWCASE_MAX_JITTER_MS, SHOWCASE_SCHEDULE_INTERVAL_MS } from './throttle';

type SchedulerGlobal = typeof globalThis & { showcaseSyncSchedulerStarted?: boolean };

const globalForScheduler = globalThis as SchedulerGlobal;

function scheduleNext(): void {
	const delayMs = computeNextDelayMs(SHOWCASE_SCHEDULE_INTERVAL_MS, SHOWCASE_MAX_JITTER_MS);
	const timer = setTimeout(() => {
		void runScheduledSync();
	}, delayMs);
	timer.unref();
}

async function runScheduledSync(): Promise<void> {
	try {
		const result = await runSync({ force: false, scheduled: true });
		switch (result.status) {
			case 'ok':
				break;
			case 'busy':
				break;
			case 'skipped':
				break;
			case 'blocked':
				console.warn(`[showcase] scheduled sync blocked: ${result.reason}`);
				break;
			case 'failed':
				console.error(`[showcase] scheduled sync failed: ${result.reason}`);
				break;
			case 'unconfigured':
				console.warn(`[showcase] scheduled sync is unconfigured; missing: ${result.missing.join(', ')}`);
				break;
		}
		if ('alertFailed' in result && result.alertFailed) {
			console.warn(`[showcase] scheduled sync alert delivery failed during ${result.status}`);
		}
	} catch (error) {
		console.error('[showcase] scheduled sync failed unexpectedly', error);
	} finally {
		scheduleNext();
	}
}

export function startShowcaseScheduler(): void {
	if (globalForScheduler.showcaseSyncSchedulerStarted) return;
	globalForScheduler.showcaseSyncSchedulerStarted = true;
	scheduleNext();
}
