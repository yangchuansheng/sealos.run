import assert from 'node:assert/strict';
import test from 'node:test';
import {
	createInitialStorageMonitorState,
	probeBlogCatalogStorage,
	runStorageMonitorCheck,
	STORAGE_ALERT_COOLDOWN_MS,
	STORAGE_ALERT_THRESHOLD_MS,
	type StorageMonitorState,
	type StorageProbeResult,
} from './blog-storage-monitor.ts';

type NotifyBehavior = Array<'ok' | 'fail'>;

function createNotifySpy(): { attempts: number; messages: string[]; behavior: NotifyBehavior } & ((
	text: string,
) => Promise<void>) {
	const spy = { messages: [] as string[], behavior: [] as NotifyBehavior, attempts: 0 };
	const notify = async (text: string): Promise<void> => {
		spy.attempts += 1;
		const mode = spy.behavior[spy.attempts - 1] ?? 'ok';
		if (mode === 'fail') {
			throw new Error('feishu unreachable');
		}
		spy.messages.push(text);
	};
	Object.defineProperty(notify, 'attempts', { get: () => spy.attempts });
	Object.defineProperty(notify, 'messages', { get: () => spy.messages });
	Object.defineProperty(notify, 'behavior', {
		set: (list: NotifyBehavior) => {
			spy.behavior = list;
		},
	});
	return notify as { attempts: number; messages: string[]; behavior: NotifyBehavior } & ((
		text: string,
	) => Promise<void>);
}

function createLoggerSpy() {
	const warns: string[] = [];
	const errors: string[] = [];
	return {
		warn: (message: string) => {
			warns.push(message);
		},
		error: (message: string) => {
			errors.push(message);
		},
		warns,
		errors,
	};
}

const failProbe =
	(reason = 'HTTP 500') =>
	async (): Promise<StorageProbeResult> => ({ ok: false, reason });
const okProbe = async (): Promise<StorageProbeResult> => ({ ok: true });
const MINUTE = 60_000;

test('storage alert threshold and cooldown constants are wired for a 5-minute outage and 60-minute cooldown', () => {
	assert.equal(STORAGE_ALERT_THRESHOLD_MS, 5 * MINUTE);
	assert.equal(STORAGE_ALERT_COOLDOWN_MS, 60 * MINUTE);
	assert.deepEqual(createInitialStorageMonitorState(), {
		unavailableSinceMs: null,
		lastReason: null,
		lastAlertAtMs: null,
		alerted: false,
	});
});

test('runStorageMonitorCheck alerts once at the threshold, stays quiet in cooldown, re-alerts after cooldown', async () => {
	const notify = createNotifySpy();
	const logger = createLoggerSpy();
	let state = createInitialStorageMonitorState();

	state = await runStorageMonitorCheck({ state, nowMs: 0, probe: failProbe(), notify, logger });
	assert.equal(notify.attempts, 0);
	assert.equal(state.alerted, false);
	assert.equal(state.unavailableSinceMs, 0);

	state = await runStorageMonitorCheck({ state, nowMs: 4 * MINUTE, probe: failProbe(), notify, logger });
	assert.equal(notify.attempts, 0, 'no alert before the threshold');

	state = await runStorageMonitorCheck({ state, nowMs: 5 * MINUTE, probe: failProbe(), notify, logger });
	assert.equal(notify.attempts, 1);
	assert.match(notify.messages[0] ?? '', /^\[博客对象存储告警\]/);
	assert.match(notify.messages[0] ?? '', /持续约 5 分钟/);
	assert.match(notify.messages[0] ?? '', /HTTP 500/);
	assert.match(notify.messages[0] ?? '', /未启用快照回退/);
	assert.equal(state.alerted, true);
	assert.equal(state.lastAlertAtMs, 5 * MINUTE);
	assert.equal(logger.errors.length, 0);

	for (const minute of [10, 30, 59]) {
		state = await runStorageMonitorCheck({ state, nowMs: minute * MINUTE, probe: failProbe(), notify, logger });
	}
	assert.equal(notify.attempts, 1, 'cooldown suppresses repeated alerts');

	state = await runStorageMonitorCheck({ state, nowMs: 65 * MINUTE, probe: failProbe(), notify, logger });
	assert.equal(notify.attempts, 2, 'second alert after the 60-minute cooldown');
	assert.equal(state.lastAlertAtMs, 65 * MINUTE);
	assert.equal(state.alerted, true);
});

test('runStorageMonitorCheck sends a recovery notice after an alert and resets silently after jitter', async () => {
	const notify = createNotifySpy();
	const logger = createLoggerSpy();
	const alertState: StorageMonitorState = {
		unavailableSinceMs: 0,
		lastReason: 'HTTP 503',
		lastAlertAtMs: 65 * MINUTE,
		alerted: true,
	};

	const recovered = await runStorageMonitorCheck({
		state: alertState,
		nowMs: 66 * MINUTE,
		probe: okProbe,
		notify,
		logger,
	});
	assert.equal(notify.attempts, 1);
	assert.match(notify.messages[0] ?? '', /^\[博客对象存储恢复\]/);
	assert.match(notify.messages[0] ?? '', /66 分钟/);
	assert.match(notify.messages[0] ?? '', /catalog\.json/);
	assert.deepEqual(recovered, createInitialStorageMonitorState());

	const jitterNotify = createNotifySpy();
	const jitterLogger = createLoggerSpy();
	let state = await runStorageMonitorCheck({
		state: createInitialStorageMonitorState(),
		nowMs: 0,
		probe: failProbe(),
		notify: jitterNotify,
		logger: jitterLogger,
	});
	state = await runStorageMonitorCheck({
		state,
		nowMs: 1 * MINUTE,
		probe: okProbe,
		notify: jitterNotify,
		logger: jitterLogger,
	});
	assert.equal(jitterNotify.attempts, 0, 'short blips never page anyone');
	assert.deepEqual(state, createInitialStorageMonitorState());
	assert.equal(jitterLogger.warns.length, 1, 'blip recovery is logged');
	assert.match(jitterLogger.warns[0] ?? '', /60/);
});

test('runStorageMonitorCheck retries a failed delivery on the next cycle and keeps recovery pending', async () => {
	const notify = createNotifySpy();
	notify.behavior = ['fail', 'ok'];
	const logger = createLoggerSpy();
	let state = await runStorageMonitorCheck({
		state: createInitialStorageMonitorState(),
		nowMs: 0,
		probe: failProbe(),
		notify,
		logger,
	});
	state = await runStorageMonitorCheck({ state, nowMs: 5 * MINUTE, probe: failProbe(), notify, logger });
	assert.equal(notify.attempts, 1);
	assert.equal(state.lastAlertAtMs, null, 'failed delivery must not record an alert time');
	assert.equal(state.alerted, false);
	assert.equal(logger.errors.length, 1);

	state = await runStorageMonitorCheck({ state, nowMs: 6 * MINUTE, probe: failProbe(), notify, logger });
	assert.equal(notify.attempts, 2, 'delivery retried next minute');
	assert.equal(state.lastAlertAtMs, 6 * MINUTE);
	assert.equal(state.alerted, true);

	const recoverNotify = createNotifySpy();
	recoverNotify.behavior = ['fail'];
	const frozen = Object.freeze({
		unavailableSinceMs: 0,
		lastReason: 'HTTP 500',
		lastAlertAtMs: 6 * MINUTE,
		alerted: true,
	});
	const pending = await runStorageMonitorCheck({
		state: frozen,
		nowMs: 7 * MINUTE,
		probe: okProbe,
		notify: recoverNotify,
		logger,
	});
	assert.equal(recoverNotify.attempts, 1);
	assert.equal(pending.alerted, true, 'failed recovery notice keeps the alerted flag');
	assert.equal(pending.lastAlertAtMs, 6 * MINUTE);
});

test('runStorageMonitorCheck alerts via logger only when notify is absent', async () => {
	const logger = createLoggerSpy();
	let state = await runStorageMonitorCheck({
		state: createInitialStorageMonitorState(),
		nowMs: 0,
		probe: failProbe(),
		logger,
	});
	state = await runStorageMonitorCheck({ state, nowMs: 5 * MINUTE, probe: failProbe(), logger });
	assert.equal(logger.warns.length, 1, 'the alert goes through logger.warn when no notify is wired');
	assert.match(logger.warns[0] ?? '', /^\[博客对象存储告警\]/);
	assert.equal(state.alerted, true);
	assert.equal(
		state.lastAlertAtMs,
		5 * MINUTE,
		'log-only alerts also record cooldown timestamp to avoid per-minute log spam',
	);
	const repeat = await runStorageMonitorCheck({ state, nowMs: 6 * MINUTE, probe: failProbe(), logger });
	void repeat;
	assert.equal(logger.warns.length, 1, 'log-only alert is not re-emitted every minute inside cooldown');
});

test('runStorageMonitorCheck never mutates the caller-provided state object', async () => {
	const notify = createNotifySpy();
	const logger = createLoggerSpy();
	const state = Object.freeze(createInitialStorageMonitorState());

	const next = await runStorageMonitorCheck({ state, nowMs: 5 * MINUTE, probe: failProbe(), notify, logger });

	assert.deepEqual(state, { unavailableSinceMs: null, lastReason: null, lastAlertAtMs: null, alerted: false });
	assert.equal(next.unavailableSinceMs, 5 * MINUTE);
	assert.equal(next.lastReason, 'HTTP 500');
});

test('probeBlogCatalogStorage probes blog/catalog.json under the configured base url', async () => {
	const requested: string[] = [];
	const fetchImpl = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
		requested.push(String(url));
		assert.equal(init?.method, 'GET');
		return new Response(JSON.stringify({ version: 1, generatedAt: '2026-12-28T00:00:00.000Z', posts: [] }), {
			status: 200,
			headers: { 'content-type': 'application/json' },
		});
	};

	const ok = await probeBlogCatalogStorage({ baseUrl: 'https://s3.example.com/bucket/', fetchImpl });
	assert.deepEqual(requested, ['https://s3.example.com/bucket/blog/catalog.json']);
	assert.deepEqual(ok, { ok: true });

	const requested503: string[] = [];
	const fetch503 = async (url: string | URL | Request): Promise<Response> => {
		requested503.push(String(url));
		return new Response('down', { status: 503 });
	};
	const unavailable = await probeBlogCatalogStorage({
		baseUrl: 'https://s3.example.com/bucket',
		fetchImpl: fetch503,
	});
	assert.deepEqual(unavailable, { ok: false, reason: 'HTTP 503' });

	const fetchBoom = async (): Promise<Response> => {
		throw new Error('socket hang up');
	};
	const errored = await probeBlogCatalogStorage({ baseUrl: 'https://s3.example.com/bucket', fetchImpl: fetchBoom });
	assert.equal(errored.ok, false);
	assert.equal(errored.ok ? '' : errored.reason, 'Error');

	const notConfigured = await probeBlogCatalogStorage({ baseUrl: '  ', fetchImpl });
	assert.deepEqual(notConfigured, { ok: false, reason: 'BLOG_S3_PUBLIC_BASE_URL is not configured' });
	assert.deepEqual(requested, ['https://s3.example.com/bucket/blog/catalog.json']);
});

test('probeBlogCatalogStorage rejects 200 responses with empty, non-JSON, or schema-invalid catalog bodies', async () => {
	const badBodies = [
		'',
		'<html><body>502 upstream</body></html>',
		'{}',
		'{"version":2,"generatedAt":"x","posts":[]}',
	];
	for (const body of badBodies) {
		const f = (async () => new Response(body, { status: 200 })) as unknown as typeof fetch;
		const res = await probeBlogCatalogStorage({ baseUrl: 'https://s3.example.com/bucket', fetchImpl: f });
		assert.equal(res.ok, false, `body ${body.slice(0, 30)} must not be considered healthy`);
	}
	const validFetch = (async () =>
		new Response(JSON.stringify({ version: 1, generatedAt: '2026-12-28T00:00:00.000Z', posts: [] }), {
			status: 200,
		})) as unknown as typeof fetch;
	assert.deepEqual(
		await probeBlogCatalogStorage({ baseUrl: 'https://s3.example.com/bucket', fetchImpl: validFetch }),
		{ ok: true },
	);
});
