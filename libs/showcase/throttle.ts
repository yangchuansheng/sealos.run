export const SHOWCASE_SCHEDULE_INTERVAL_MS = 5 * 60 * 1000;
export const SHOWCASE_THROTTLE_WINDOW_MS = 270_000;
export const SHOWCASE_MAX_JITTER_MS = 30_000;

export function shouldThrottleScheduledSync(
	lastSyncedAt: Date | null,
	nowMs: number,
	minIntervalMs: number = SHOWCASE_THROTTLE_WINDOW_MS,
): boolean {
	if (!lastSyncedAt) {
		return false;
	}
	return nowMs - lastSyncedAt.getTime() < minIntervalMs;
}

export function computeNextDelayMs(baseMs: number, maxJitterMs: number, random: () => number = Math.random): number {
	const clamped = Math.min(1, Math.max(0, random()));
	return baseMs + Math.round(clamped * maxJitterMs);
}
