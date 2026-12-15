import 'server-only';
import { revalidatePath } from 'next/cache';
import type { PoolClient } from 'pg';
import { getOptionalPool } from '@/libs/db/pool';
import { purgeExpiredRateLimits } from '@/libs/db/rate-limit';
import { notifySearchEnginesOnBlogPublish } from '@/libs/seo/search-push';
import { invalidateBlogCache } from './catalog';
import { FeishuBlogClient, readBlogFeishuConfig } from './feishu-client';
import { type DrainResult, reconcileBlog, runDrainLoop } from './reconcile';
import { BLOG_SYNC_LOCK_ID } from './schema';
import {
	blogImageExists,
	ensureBlogImageUploaded,
	publishBlogCatalog,
	publishBlogPostSnapshot,
	readBlogStorageConfig,
	readExistingCatalog,
	readExistingPostSnapshot,
} from './storage';
import {
	cleanupZeroViewDeltas,
	clearPendingSync,
	readSyncState,
	recordBlogAlert,
	recordReconcileCompleted,
	recordViewsFlushCompleted,
	snapshotViewDeltas,
	subtractFlushedViewDeltas,
} from './sync-store';
import { BLOG_VIEWS_THROTTLE_MS, flushBlogViews } from './views-flush';

export type BlogSyncOutcome = DrainResult | { status: 'unconfigured'; missing: string[] };

export type ViewsFlushOutcome =
	| { status: 'ok'; flushed: number; failed: number }
	| { status: 'busy' }
	| { status: 'skipped' }
	| { status: 'unconfigured'; missing: string[] }
	| { status: 'failed'; reason: string };

function revalidateBlogPaths(publishedSlugs: ReadonlyArray<string>, hasOffline: boolean): void {
	revalidatePath('/zh');
	revalidatePath('/');
	revalidatePath('/zh/blog');
	revalidatePath('/blog');
	revalidatePath('/[locale]/(landing)/blog/page/[page]', 'page');
	revalidatePath('/[locale]/(landing)/blog/category/[category]', 'page');
	revalidatePath('/[locale]/(landing)/blog/category/[category]/page/[page]', 'page');
	for (const slug of publishedSlugs) {
		const cleanSlug = slug.trim().replace(/^\/+|\/+$/g, '');
		if (!cleanSlug) continue;
		revalidatePath(`/zh/blog/${cleanSlug}`);
		revalidatePath(`/blog/${cleanSlug}`);
	}
	if (hasOffline) {
		revalidatePath('/[locale]/(landing)/blog/[slug]', 'page');
	}
}

export async function drainBlogSync(opts: {
	scheduled: boolean;
	force?: boolean;
	refreshPublished?: boolean;
	revalidate?: boolean;
	onPublished?: (slugs: string[]) => void;
}): Promise<BlogSyncOutcome> {
	const pool = getOptionalPool('BLOG_DATABASE_URL');
	const feishuConfig = readBlogFeishuConfig();
	const storageConfig = readBlogStorageConfig();
	const missing: string[] = [];
	if (!pool) missing.push('BLOG_DATABASE_URL');
	if ('missing' in feishuConfig) missing.push(...feishuConfig.missing);
	if ('missing' in storageConfig) missing.push(...storageConfig.missing);
	if (missing.length > 0 || !pool || 'missing' in feishuConfig || 'missing' in storageConfig) {
		return { status: 'unconfigured', missing };
	}

	const feishu = new FeishuBlogClient(feishuConfig);
	const chatId = process.env['BLOG_ALERT_CHAT_ID']?.trim();
	let db: PoolClient | undefined;
	let destroy = false;

	let outcome: BlogSyncOutcome;
	try {
		db = await pool.connect();
		const conn = db;
		outcome = await runDrainLoop({
			scheduled: opts.scheduled,
			tryLock: async () => {
				const res = await conn.query('select pg_try_advisory_lock($1) as locked', [BLOG_SYNC_LOCK_ID]);
				return Boolean(res.rows[0]?.locked);
			},
			unlock: async () => {
				await conn.query('select pg_advisory_unlock($1)', [BLOG_SYNC_LOCK_ID]);
			},
			readSyncState: () => readSyncState(conn),
			clearPendingSync: () => clearPendingSync(conn),
			recordReconcileCompleted: () => recordReconcileCompleted(conn),
			executePass: () =>
				reconcileBlog(
					{
						readRecords: () => feishu.listAllBitableRecords(),
						readExistingCatalog: () => readExistingCatalog(storageConfig),
						readExistingPostSnapshot: (slug) => readExistingPostSnapshot(storageConfig, slug),
						resolveDocId: (nodeToken) => feishu.getWikiNodeDocId(nodeToken),
						getDocRevision: (docId) => feishu.getDocRevision(docId),
						listDocxBlocks: (docId) => feishu.listAllDocxBlocks(docId),
						downloadMedia: (token) => feishu.downloadMedia(token),
						uploadImage: (params) => ensureBlogImageUploaded(storageConfig, params),
						headImage: (url) => blogImageExists(storageConfig, url),
						tryRecordLock: async (recordId) => {
							const res = await conn.query('select pg_try_advisory_lock(hashtext($1)) as locked', [
								recordId,
							]);
							return Boolean(res.rows[0]?.locked);
						},
						unlockRecordLock: async (recordId) => {
							await conn.query('select pg_advisory_unlock(hashtext($1))', [recordId]);
						},
						publishPostSnapshot: async (snapshot) => {
							await publishBlogPostSnapshot(storageConfig, snapshot);
						},
						publishCatalog: async (catalog) => {
							await publishBlogCatalog(storageConfig, catalog);
							invalidateBlogCache();
						},
						batchUpdateRecords: (records) => feishu.batchUpdateBitableRecords(records, 2),
						readAlertKey: async () => (await readSyncState(conn)).alertKey,
						recordAlertKey: (key) => recordBlogAlert(conn, key),
						notify: chatId ? (message) => feishu.sendGroupAlert(chatId, message) : undefined,
					},
					{ force: Boolean(opts.force), refreshPublished: Boolean(opts.refreshPublished) },
				),
		});
	} catch (error) {
		destroy = true;
		console.error('[blog] sync failed unexpectedly', error);
		return {
			status: 'failed',
			passes: 0,
			reason: error instanceof Error ? error.message : '博客同步数据库异常',
			publishedSlugs: [],
			offlineCount: 0,
		};
	} finally {
		db?.release(destroy);
	}

	const publishedSlugs = 'publishedSlugs' in outcome ? outcome.publishedSlugs : [];
	const offlineCount = 'offlineCount' in outcome ? outcome.offlineCount : 0;

	if (publishedSlugs.length > 0 || offlineCount > 0) {
		opts.onPublished?.(publishedSlugs);
		if (opts.revalidate) {
			revalidateBlogPaths(publishedSlugs, offlineCount > 0);
		}
	}

	if (publishedSlugs.length > 0) {
		await notifySearchEnginesOnBlogPublish(publishedSlugs).catch((pushError) => {
			console.warn('[blog] search engine push error after publish', pushError);
		});
	}

	return outcome;
}

export async function runBlogViewsFlush(opts: { scheduled: boolean }): Promise<ViewsFlushOutcome> {
	const pool = getOptionalPool('BLOG_DATABASE_URL');
	const feishuConfig = readBlogFeishuConfig();
	const missing: string[] = [];
	if (!pool) missing.push('BLOG_DATABASE_URL');
	if ('missing' in feishuConfig) missing.push(...feishuConfig.missing);
	if (missing.length > 0 || !pool || 'missing' in feishuConfig) {
		return { status: 'unconfigured', missing };
	}

	const feishu = new FeishuBlogClient(feishuConfig);
	let db: PoolClient | undefined;
	let destroy = false;
	let triggerSyncAfterUnlock = false;

	try {
		db = await pool.connect();
		const lock = await db.query('select pg_try_advisory_lock($1) as locked', [BLOG_SYNC_LOCK_ID]);
		if (!lock.rows[0]?.locked) return { status: 'busy' };

		try {
			const state = await readSyncState(db);
			if (
				opts.scheduled &&
				state.lastViewsFlushAt !== null &&
				Date.now() - state.lastViewsFlushAt.getTime() < BLOG_VIEWS_THROTTLE_MS
			) {
				return { status: 'skipped' };
			}
			const result = await flushBlogViews({
				snapshotDeltas: () => snapshotViewDeltas(db!),
				readRecords: () => feishu.listAllBitableRecords(),
				batchUpdateRecords: (records) => feishu.batchUpdateBitableRecords(records, 2),
				subtractDeltas: (items) => subtractFlushedViewDeltas(db!, items),
			});
			if (result.failed > 0) {
				console.warn(
					`[blog] views flush left ${result.failed} pending delta(s) unmatched in Bitable; they will retry on the next flush`,
				);
			}
			await recordViewsFlushCompleted(db);
			try {
				await cleanupZeroViewDeltas(db);
				await purgeExpiredRateLimits(db);
			} catch (cleanupError) {
				console.warn('[blog] views flush housekeeping failed', cleanupError);
			}
			triggerSyncAfterUnlock = (await readSyncState(db)).pendingSync;
			return { status: 'ok', ...result };
		} finally {
			await db.query('select pg_advisory_unlock($1)', [BLOG_SYNC_LOCK_ID]);
		}
	} catch (error) {
		destroy = true;
		console.error('[blog] views flush failed', error);
		return { status: 'failed', reason: error instanceof Error ? error.message : '浏览量刷回失败' };
	} finally {
		db?.release(destroy);
		if (triggerSyncAfterUnlock) {
			void drainBlogSync({ scheduled: false }).catch((error) => {
				console.error('[blog] views-flush handoff sync failed', error);
			});
		}
	}
}
