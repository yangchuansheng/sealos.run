import { blogCatalogSchema } from '../blog/schema.ts';

export const STORAGE_PROBE_TIMEOUT_MS = 5_000;
export const STORAGE_ALERT_THRESHOLD_MS = 5 * 60 * 1000;
export const STORAGE_ALERT_COOLDOWN_MS = 60 * 60 * 1000;

export type StorageProbeResult = { ok: true } | { ok: false; reason: string };

export type StorageMonitorState = {
	unavailableSinceMs: number | null;
	lastReason: string | null;
	lastAlertAtMs: number | null;
	alerted: boolean;
};

export function createInitialStorageMonitorState(): StorageMonitorState {
	return { unavailableSinceMs: null, lastReason: null, lastAlertAtMs: null, alerted: false };
}

export async function probeBlogCatalogStorage(
	options: { baseUrl?: string | null; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<StorageProbeResult> {
	const rawBase =
		options.baseUrl === undefined ? (process.env['BLOG_S3_PUBLIC_BASE_URL']?.trim() ?? null) : options.baseUrl;
	if (!rawBase?.trim()) {
		return { ok: false, reason: 'BLOG_S3_PUBLIC_BASE_URL is not configured' };
	}

	const url = `${rawBase.trim().replace(/\/+$/u, '')}/blog/catalog.json`;
	let response: Response;
	try {
		response = await (options.fetchImpl ?? fetch)(url, {
			method: 'GET',
			cache: 'no-store',
			redirect: 'error',
			signal: AbortSignal.timeout(options.timeoutMs ?? STORAGE_PROBE_TIMEOUT_MS),
		});
	} catch (error) {
		return { ok: false, reason: error instanceof Error ? error.name : 'fetch error' };
	}

	if (!response.ok) {
		await response.body?.cancel().catch(() => {});
		return { ok: false, reason: `HTTP ${response.status}` };
	}
	let rawJson: unknown;
	try {
		rawJson = await response.json();
	} catch {
		return { ok: false, reason: 'invalid catalog JSON' };
	}
	if (!blogCatalogSchema.safeParse(rawJson).success) {
		return { ok: false, reason: 'catalog schema invalid' };
	}
	return { ok: true };
}

export async function runStorageMonitorCheck(options: {
	state: StorageMonitorState;
	nowMs: number;
	probe: () => Promise<StorageProbeResult>;
	notify?: (text: string) => Promise<void>;
	thresholdMs?: number;
	cooldownMs?: number;
	logger?: Pick<Console, 'warn' | 'error'>;
}): Promise<StorageMonitorState> {
	const logger = options.logger ?? console;
	const thresholdMs = options.thresholdMs ?? STORAGE_ALERT_THRESHOLD_MS;
	const cooldownMs = options.cooldownMs ?? STORAGE_ALERT_COOLDOWN_MS;
	const state = options.state;
	const result = await options.probe();

	if (result.ok) {
		if (state.alerted) {
			if (options.notify) {
				const minutes = Math.round((options.nowMs - (state.unavailableSinceMs ?? options.nowMs)) / 60_000);
				try {
					await options.notify(
						`[博客对象存储恢复] 对象存储目录 catalog.json 读取已恢复正常，本次持续约 ${minutes} 分钟，请确认无残留故障。`,
					);
				} catch (error) {
					logger.error(
						`[blog-storage] recovery alert delivery failed: ${error instanceof Error ? error.message : String(error)}`,
					);
					return { ...state };
				}
			}
			return createInitialStorageMonitorState();
		}
		if (state.unavailableSinceMs !== null) {
			const seconds = Math.round((options.nowMs - state.unavailableSinceMs) / 1000);
			logger.warn(`[blog-storage] blip recovered after ${seconds}s without reaching the alert threshold`);
		}
		return createInitialStorageMonitorState();
	}

	const unavailableSinceMs = state.unavailableSinceMs ?? options.nowMs;
	const durationMs = options.nowMs - unavailableSinceMs;
	const minutes = Math.floor(durationMs / 60_000);
	const next: StorageMonitorState = {
		unavailableSinceMs,
		lastReason: result.reason,
		lastAlertAtMs: state.lastAlertAtMs,
		alerted: state.alerted,
	};

	if (durationMs < thresholdMs || (next.lastAlertAtMs !== null && options.nowMs - next.lastAlertAtMs < cooldownMs)) {
		return next;
	}

	const text = [
		`[博客对象存储告警] 对象存储目录 catalog.json 已持续约 ${Math.max(1, minutes)} 分钟不可读（原因：${result.reason}）。`,
		`开始时间：${new Date(unavailableSinceMs).toISOString()}。`,
		'/blog 与 /blog/* 可能返回 5xx；当前未启用快照回退，请尽快检查对象存储。',
	].join('\n');

	if (!options.notify) {
		logger.warn(text);
		return { ...next, lastAlertAtMs: options.nowMs, alerted: true };
	}
	try {
		await options.notify(text);
	} catch (error) {
		logger.error(`[blog-storage] alert delivery failed: ${error instanceof Error ? error.message : String(error)}`);
		return next;
	}
	return { ...next, lastAlertAtMs: options.nowMs, alerted: true };
}
