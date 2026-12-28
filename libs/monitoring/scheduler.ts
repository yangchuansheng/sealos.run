import 'server-only';
import { SITE_URL } from '../seo/site';
import { type AssetHealthState, createInitialAssetHealthState, runAssetHealthCheck } from './asset-health';
import {
	createInitialStorageMonitorState,
	probeBlogCatalogStorage,
	runStorageMonitorCheck,
	type StorageMonitorState,
} from './blog-storage-monitor';
import { readFeishuAlertConfig, sendFeishuTextAlert } from './feishu-alert';

const STORAGE_CHECK_INTERVAL_MS = 60_000;
const STORAGE_INITIAL_DELAY_MS = 30_000;
const ASSET_CHECK_INTERVAL_MS = 3_600_000;
const ASSET_INITIAL_DELAY_MS = 5 * 60_000;

type MonitoringGlobal = typeof globalThis & {
	monitoringSchedulerStarted?: boolean;
};

const globalForMonitoring = globalThis as MonitoringGlobal;

let storageMonitorState: StorageMonitorState = createInitialStorageMonitorState();
let assetHealthState: AssetHealthState = createInitialAssetHealthState();
let missingAlertEnvWarned = false;

function resolveAlertNotify(): ((text: string) => Promise<void>) | undefined {
	const alertConfig = readFeishuAlertConfig();
	if (alertConfig) {
		missingAlertEnvWarned = false;
		return (text) => sendFeishuTextAlert(alertConfig, text);
	}
	if (!missingAlertEnvWarned) {
		missingAlertEnvWarned = true;
		const missing = ['FEISHU_APP_ID', 'FEISHU_APP_SECRET', 'BLOG_ALERT_CHAT_ID'].filter(
			(key) => !process.env[key]?.trim(),
		);
		console.warn(`[monitoring] Feishu alert disabled: missing env vars ${missing.join(', ')} (names only logged)`);
	}
	return undefined;
}

function scheduleNextStorageCheck(delayMs: number): void {
	const timer = setTimeout(() => {
		void runScheduledStorageCheck();
	}, delayMs);
	timer.unref();
}

async function runScheduledStorageCheck(): Promise<void> {
	try {
		const nextState: StorageMonitorState = await runStorageMonitorCheck({
			state: storageMonitorState,
			nowMs: Date.now(),
			probe: () => probeBlogCatalogStorage(),
			notify: resolveAlertNotify(),
		});
		storageMonitorState = nextState;
	} catch (error) {
		console.error('[monitoring] storage check unexpected error', error);
	} finally {
		scheduleNextStorageCheck(STORAGE_CHECK_INTERVAL_MS);
	}
}

function scheduleNextAssetCheck(delayMs: number): void {
	const timer = setTimeout(() => {
		void runScheduledAssetCheck();
	}, delayMs);
	timer.unref();
}

async function runScheduledAssetCheck(): Promise<void> {
	try {
		const outcome = await runAssetHealthCheck({
			baseUrl: SITE_URL,
			state: assetHealthState,
			notify: resolveAlertNotify(),
		});
		assetHealthState = outcome.state;
	} catch (error) {
		console.error('[monitoring] asset check unexpected error', error);
	} finally {
		scheduleNextAssetCheck(ASSET_CHECK_INTERVAL_MS);
	}
}

export function startMonitoringScheduler(): void {
	if (globalForMonitoring.monitoringSchedulerStarted) {
		return;
	}
	globalForMonitoring.monitoringSchedulerStarted = true;
	scheduleNextStorageCheck(STORAGE_INITIAL_DELAY_MS);
	scheduleNextAssetCheck(ASSET_INITIAL_DELAY_MS);
}
