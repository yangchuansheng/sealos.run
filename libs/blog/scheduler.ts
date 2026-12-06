import 'server-only';
import { drainBlogSync, runBlogViewsFlush } from './sync';

const RECONCILE_INITIAL_BASE_MS = 2 * 60 * 1000;
const RECONCILE_INTERVAL_MS = 15 * 60 * 1000;
const VIEWS_INTERVAL_MS = 10 * 60 * 1000;
const JITTER_MS = 60 * 1000;

type BlogSchedulerGlobal = typeof globalThis & {
	blogReconcileSchedulerStarted?: boolean;
	blogViewsSchedulerStarted?: boolean;
};

const globalForBlog = globalThis as BlogSchedulerGlobal;

function jittered(baseMs: number, spreadMs: number): number {
	return baseMs + Math.round((Math.random() * 2 - 1) * spreadMs);
}

function scheduleNextReconcile(delayMs: number): void {
	const timer = setTimeout(() => {
		void runScheduledReconcile();
	}, delayMs);
	timer.unref();
}

async function runScheduledReconcile(): Promise<void> {
	try {
		const outcome = await drainBlogSync({ scheduled: true });
		if (outcome.status === 'blocked') {
			console.warn(`[blog] scheduled reconcile blocked: ${outcome.reason}`);
		} else if (outcome.status === 'failed') {
			console.error(`[blog] scheduled reconcile failed: ${outcome.reason}`);
		} else if (outcome.status === 'unconfigured') {
			console.warn(`[blog] scheduled reconcile unconfigured; missing: ${outcome.missing.join(', ')}`);
		}
	} catch (error) {
		console.error('[blog] scheduled reconcile unexpected error', error);
	} finally {
		scheduleNextReconcile(jittered(RECONCILE_INTERVAL_MS, JITTER_MS));
	}
}

function scheduleNextViewsFlush(delayMs: number): void {
	const timer = setTimeout(() => {
		void runScheduledViewsFlush();
	}, delayMs);
	timer.unref();
}

async function runScheduledViewsFlush(): Promise<void> {
	try {
		const outcome = await runBlogViewsFlush({ scheduled: true });
		if (outcome.status === 'failed') {
			console.error(`[blog] scheduled views flush failed: ${outcome.reason}`);
		} else if (outcome.status === 'unconfigured') {
			console.warn(`[blog] scheduled views flush unconfigured; missing: ${outcome.missing.join(', ')}`);
		}
	} catch (error) {
		console.error('[blog] scheduled views flush unexpected error', error);
	} finally {
		scheduleNextViewsFlush(jittered(VIEWS_INTERVAL_MS, JITTER_MS));
	}
}

export function startBlogSchedulers(): void {
	if (process.env['BLOG_SYNC_ENABLED'] === '1' && !globalForBlog.blogReconcileSchedulerStarted) {
		globalForBlog.blogReconcileSchedulerStarted = true;
		const initialDelay = RECONCILE_INITIAL_BASE_MS + Math.round(Math.random() * JITTER_MS);
		scheduleNextReconcile(initialDelay);
	}
	if (process.env['BLOG_VIEWS_SYNC_ENABLED'] === '1' && !globalForBlog.blogViewsSchedulerStarted) {
		globalForBlog.blogViewsSchedulerStarted = true;
		scheduleNextViewsFlush(jittered(VIEWS_INTERVAL_MS, JITTER_MS));
	}
}
