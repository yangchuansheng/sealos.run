import { SITE_URL } from '../seo/site.ts';
import { extractDocxImageTokens, parseDocxBlocksToNodes, type StoredImageMeta } from './docx-to-nodes.ts';
import type { RawBitableRecord, RawDocxBlock } from './feishu-client.ts';
import {
	BLOG_SLUG_PATTERN,
	type BlogBodyNode,
	type BlogCatalog,
	type BlogCatalogItem,
	type BlogFaqItem,
	type BlogPostSnapshot,
	blogFaqListSchema,
	DEFAULT_BLOG_AUTHOR,
	isValidCalendarDateYmd,
	resolveKnownBlogCategory,
} from './schema.ts';
import type { BlogSyncState } from './sync-store.ts';

export const BLOG_RECONCILE_THROTTLE_MS = 14 * 60 * 1000;
export const BLOG_DRAIN_MAX_PASSES = 5;
const IMAGE_CONCURRENCY = 2;

export type ReconcileDeps = {
	readRecords: () => Promise<RawBitableRecord[]>;
	readExistingCatalog: () => Promise<BlogCatalog | null>;
	readExistingPostSnapshot: (slug: string) => Promise<BlogPostSnapshot | null>;
	resolveDocId: (wikiNodeToken: string) => Promise<string>;
	getDocRevision: (docId: string) => Promise<number | undefined>;
	listDocxBlocks: (docId: string) => Promise<RawDocxBlock[]>;
	downloadMedia: (fileToken: string) => Promise<{ buffer: Buffer; contentType: string }>;
	uploadImage: (params: {
		fileToken: string;
		buffer: Buffer;
		contentType: string;
		isCover?: boolean;
	}) => Promise<StoredImageMeta>;
	/** HEAD-check a cached image URL so out-of-band S3 deletions trigger a re-upload instead of republishing dead URLs. */
	headImage?: (url: string) => Promise<boolean>;
	/** Advisory lock keyed per record so a draft PUT saving the same doc suspends this pass for that record only. */
	tryRecordLock?: (recordId: string) => Promise<boolean>;
	unlockRecordLock?: (recordId: string) => Promise<void>;
	publishPostSnapshot: (snapshot: BlogPostSnapshot) => Promise<void>;
	publishCatalog: (catalog: BlogCatalog) => Promise<void>;
	batchUpdateRecords: (records: Array<{ record_id: string; fields: Record<string, unknown> }>) => Promise<void>;
	readAlertKey: () => Promise<string>;
	recordAlertKey: (key: string) => Promise<void>;
	notify?: (message: string) => Promise<void>;
	now?: () => Date;
};

export type ReconcileResult =
	| { status: 'ok'; publishedSlugs: string[]; failedCount: number; offlineCount: number; idle?: boolean }
	| { status: 'blocked'; reason: string }
	| { status: 'failed'; reason: string };

/** A draft PUT is mid-replacement on this record's doc; the record stays pending for a later pass. */
export class DraftSaveInProgressError extends Error {
	constructor() {
		super('草稿文档正在被人工保存，本轮跳过该记录');
		this.name = 'DraftSaveInProgressError';
	}
}

export function extractBitableText(value: unknown): string {
	if (typeof value === 'string') return value.trim();
	if (typeof value === 'number' && Number.isFinite(value)) return String(value);
	if (Array.isArray(value)) {
		return value
			.map((item) => {
				if (typeof item === 'string') return item;
				if (item && typeof item === 'object' && 'text' in item) {
					return String((item as { text?: unknown }).text ?? '');
				}
				return '';
			})
			.join('')
			.trim();
	}
	if (value && typeof value === 'object') {
		const obj = value as { text?: unknown; link?: unknown };
		if (typeof obj.text === 'string' && obj.text.trim()) return obj.text.trim();
		if (typeof obj.link === 'string' && obj.link.trim()) return obj.link.trim();
	}
	return '';
}

export function extractBitableLink(value: unknown): string {
	if (typeof value === 'string') return value.trim();
	if (value && typeof value === 'object' && 'link' in value) {
		const link = (value as { link?: unknown }).link;
		if (typeof link === 'string') return link.trim();
	}
	return extractBitableText(value);
}

export function extractWikiNodeTokenFromUrl(urlStr: string): string | null {
	try {
		const url = new URL(urlStr);
		const match = url.pathname.match(/\/wiki\/([A-Za-z0-9]+)/);
		return match?.[1] ?? null;
	} catch {
		return null;
	}
}

export function extractBitableTags(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => extractBitableText(item)).filter(Boolean);
}

export function extractBitableNumber(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && value.trim()) {
		const parsed = Number(value.trim());
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

function formatBeijingYmd(date: Date): string {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Asia/Shanghai',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	}).formatToParts(date);
	const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
	const m = parts.find((p) => p.type === 'month')?.value ?? '01';
	const d = parts.find((p) => p.type === 'day')?.value ?? '01';
	return `${y}-${m}-${d}`;
}

function normalizedBeijingYmd(ms: number): string | null {
	const date = new Date(ms);
	if (!Number.isFinite(date.getTime())) return null;
	const ymd = formatBeijingYmd(date);
	// Re-validate so unpadded years (e.g. 100–999 → "999-12-31") can never enter catalog.json,
	// where the strict reader would reject the whole file and leave /blog broken with no self-repair.
	return isValidCalendarDateYmd(ymd) ? ymd : null;
}

export function extractBitableDateYmd(value: unknown): string | null {
	if (typeof value === 'number' && Number.isFinite(value)) {
		return normalizedBeijingYmd(value);
	}
	const text = extractBitableText(value);
	if (isValidCalendarDateYmd(text)) return text;
	if (/^\d{10,13}$/.test(text)) {
		const ms = text.length === 10 ? Number(text) * 1000 : Number(text);
		return normalizedBeijingYmd(ms);
	}
	return null;
}

function extractFirstAttachmentToken(value: unknown): string | null {
	if (!Array.isArray(value) || value.length === 0) return null;
	const first = value[0];
	if (first && typeof first === 'object' && 'file_token' in first) {
		const token = (first as { file_token?: unknown }).file_token;
		if (typeof token === 'string' && token.trim()) return token.trim();
	}
	return null;
}

function collectSnapshotImageMeta(blocks: readonly BlogBodyNode[]): Map<string, StoredImageMeta> {
	const byUrl = new Map<string, StoredImageMeta>();
	const visit = (nodes: readonly BlogBodyNode[]) => {
		for (const node of nodes) {
			if (node.type === 'image') {
				byUrl.set(node.url, { url: node.url, width: node.width, height: node.height });
			} else if (node.type === 'quote' || node.type === 'callout') {
				visit(node.children);
			} else if (node.type === 'list') {
				for (const item of node.items) {
					if (item.children) visit(item.children);
				}
			} else if (node.type === 'table') {
				for (const row of node.rows) {
					for (const cell of row.cells) {
						visit(cell);
					}
				}
			}
		}
	};
	visit(blocks);
	return byUrl;
}

function estimateReadingTime(plainText: string): number {
	const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
	let words = 0;
	for (const seg of segmenter.segment(plainText)) {
		if (seg.isWordLike) words += 1;
	}
	return Math.max(1, Math.ceil(words / 200));
}

async function runWithConcurrency<T, R>(
	items: readonly T[],
	limit: number,
	worker: (item: T) => Promise<R>,
): Promise<R[]> {
	const results = new Array<R>(items.length);
	let nextIdx = 0;
	const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (nextIdx < items.length) {
			const idx = nextIdx++;
			results[idx] = await worker(items[idx]!);
		}
	});
	await Promise.all(runners);
	return results;
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

async function deliverAlert(deps: ReconcileDeps, key: string, message: string): Promise<void> {
	if (!deps.notify) return;
	try {
		if ((await deps.readAlertKey()) !== key) {
			await deps.notify(message);
			await deps.recordAlertKey(key);
		}
	} catch (error) {
		console.warn('[blog] failed to deliver sync alert', error);
	}
}

export async function reconcileBlog(
	deps: ReconcileDeps,
	opts: { force: boolean; refreshPublished?: boolean },
): Promise<ReconcileResult> {
	const now = deps.now ?? (() => new Date());
	let records: RawBitableRecord[];
	let existingCatalog: BlogCatalog | null;
	try {
		[records, existingCatalog] = await Promise.all([deps.readRecords(), deps.readExistingCatalog()]);
	} catch (error) {
		const reason = `读取飞书或对象存储失败：${errorMessage(error)}`;
		await deliverAlert(deps, `failed:${reason}`, `博客同步失败：${reason}`);
		return { status: 'failed', reason };
	}

	const existingPosts = existingCatalog?.posts ?? [];
	const existingByRecordId = new Map<string, BlogCatalogItem>(existingPosts.map((post) => [post.recordId, post]));
	const recordsById = new Map<string, RawBitableRecord>(records.map((rec) => [rec.record_id, rec]));

	// Only explicit '已下线' or rows deleted from Bitable remove an existing live article.
	// Posts in '发布失败' / '草稿' / '待审核' keep their previously published live catalog entry intact.
	const offlineRecordIds = existingPosts
		.filter((post) => {
			const rec = recordsById.get(post.recordId);
			if (!rec) return true;
			return extractBitableText(rec.fields['发布状态']) === '已下线';
		})
		.map((post) => post.recordId);
	const offlineRecordIdSet = new Set(offlineRecordIds);

	const activeSlugOwners = new Map<string, Set<string>>();
	const trackSlugOwner = (slug: string, recordId: string) => {
		if (!slug) return;
		const owners = activeSlugOwners.get(slug) ?? new Set<string>();
		owners.add(recordId);
		activeSlugOwners.set(slug, owners);
	};
	for (const rec of records) {
		const status = extractBitableText(rec.fields['发布状态']);
		if (status === '待发布' || status === '已发布') {
			trackSlugOwner(extractBitableText(rec.fields['Slug']), rec.record_id);
		}
	}
	for (const post of existingPosts) {
		if (!offlineRecordIdSet.has(post.recordId)) {
			trackSlugOwner(post.slug, post.recordId);
		}
	}
	const activeSlugCounts = new Map<string, number>(
		Array.from(activeSlugOwners.entries(), ([slug, owners]) => [slug, owners.size]),
	);

	const existingFailedCount = records.filter(
		(rec) => extractBitableText(rec.fields['发布状态']) === '发布失败',
	).length;

	const needsSyncRecords = records.filter((rec) => {
		const status = extractBitableText(rec.fields['发布状态']);
		if (status === '待发布') return true;
		if (status === '已发布' && (opts.refreshPublished || !existingByRecordId.has(rec.record_id))) return true;
		return false;
	});

	if (needsSyncRecords.length === 0 && offlineRecordIds.length === 0) {
		if (existingFailedCount === 0) {
			await deliverAlert(deps, 'ok', '博客同步已恢复正常');
		} else {
			// Failures still linger: reset the dedup key so an identical recurring failure re-alerts
			// instead of being silently swallowed by deliverAlert's key-equality check.
			await deps.recordAlertKey('ok');
		}
		return { status: 'ok', publishedSlugs: [], failedCount: 0, offlineCount: 0, idle: true };
	}

	const nextCatalogByRecordId = new Map<string, BlogCatalogItem>();
	// Preserve every live catalog entry that is not explicitly taken offline (refreshing latest views from Bitable).
	for (const existing of existingPosts) {
		if (offlineRecordIdSet.has(existing.recordId)) continue;
		const rec = recordsById.get(existing.recordId);
		const latestViews = Math.max(
			0,
			Math.floor((rec ? extractBitableNumber(rec.fields['浏览量']) : null) ?? existing.views),
		);
		nextCatalogByRecordId.set(existing.recordId, { ...existing, views: latestViews });
	}

	const stagedPublishes: Array<{
		recordId: string;
		label: string;
		slug: string;
		snapshot: BlogPostSnapshot;
		catalogItem: BlogCatalogItem;
		successUpdate: { record_id: string; fields: Record<string, unknown> };
		priorLive?: BlogCatalogItem;
	}> = [];
	const publishedSlugs: string[] = [];
	const failures: Array<{ recordId: string; label: string; reason: string }> = [];
	const feishuSuccessUpdates: Array<{ record_id: string; fields: Record<string, unknown> }> = [];
	const feishuFailureUpdates: Array<{ record_id: string; fields: Record<string, unknown> }> = [];

	const syncedIso = now().toISOString();

	for (const rec of needsSyncRecords) {
		const recordId = rec.record_id;
		const title = extractBitableText(rec.fields['标题']);
		const slug = extractBitableText(rec.fields['Slug']);
		const label = title || slug || recordId;
		const priorLive = existingByRecordId.get(recordId);

		try {
			if (!title || title.length > 120) {
				throw new Error('「标题」必填且不得超过 120 字');
			}
			if (!slug || !BLOG_SLUG_PATTERN.test(slug)) {
				throw new Error(`「Slug」格式非法（仅允许小写字母、数字和连字符）：${slug || '(空)'}`);
			}
			if ((activeSlugCounts.get(slug) ?? 0) > 1) {
				throw new Error(`「Slug」(${slug}) 在多维表格中存在重复记录，请保持全表唯一`);
			}
			if (priorLive && priorLive.slug !== slug) {
				throw new Error(
					`已发布文章禁止直接修改 Slug（原：${priorLive.slug} → 新：${slug}），请由研发在 next.config.ts 配置静态 301 后下线旧文再新建`,
				);
			}
			const categoryRaw = extractBitableText(rec.fields['分类']);
			const resolvedCategory = resolveKnownBlogCategory(categoryRaw);
			if (!resolvedCategory) {
				throw new Error(`「分类」不在允许的 10 个分类列表中：${categoryRaw || '(空)'}`);
			}
			const description = extractBitableText(rec.fields['摘要']);
			if (!description || description.length > 300) {
				throw new Error('「摘要」必填且不得超过 300 字');
			}
			const date = extractBitableDateYmd(rec.fields['发布日期']);
			if (!date) {
				throw new Error('「发布日期」必填且须为有效日期');
			}
			const docUrl = extractBitableLink(rec.fields['正文文档']);
			let wikiNodeToken = extractBitableText(rec.fields['Wiki节点Token']);
			if (!wikiNodeToken && docUrl) {
				wikiNodeToken = extractWikiNodeTokenFromUrl(docUrl) ?? '';
			}
			if (!wikiNodeToken) {
				throw new Error('缺少「Wiki节点Token」且无法从「正文文档」链接解析');
			}

			let faqs: BlogFaqItem[] = [];
			const rawFaq = extractBitableText(rec.fields['FAQ']);
			if (rawFaq) {
				let parsedJson: unknown;
				try {
					parsedJson = JSON.parse(rawFaq);
				} catch {
					throw new Error('「FAQ」字段不是合法的 JSON 数组');
				}
				const parsedFaqs = blogFaqListSchema.safeParse(parsedJson);
				if (!parsedFaqs.success) {
					throw new Error('「FAQ」字段须为 [{"question":"...","answer":"..."}] 非空数组');
				}
				faqs = parsedFaqs.data;
			}

			// Hold the per-record draft lock across the doc read window so a concurrent draft PUT
			// (which holds the same lock for its whole replacement) can never be read mid-mutation.
			if (deps.tryRecordLock && !(await deps.tryRecordLock(recordId))) {
				throw new DraftSaveInProgressError();
			}
			let docId: string;
			let docRevisionId: number | undefined;
			let blocks: RawDocxBlock[];
			let existingSnapshot: BlogPostSnapshot | null;
			try {
				docId = await deps.resolveDocId(wikiNodeToken);
				[docRevisionId, blocks, existingSnapshot] = await Promise.all([
					deps.getDocRevision(docId),
					deps.listDocxBlocks(docId),
					deps.readExistingPostSnapshot(slug),
				]);
			} finally {
				await deps.unlockRecordLock?.(recordId);
			}

			const imageTokens = extractDocxImageTokens(blocks);
			const assets: Record<string, string> = {};
			const imagesByToken = new Map<string, StoredImageMeta>();
			const existingImagesByUrl = existingSnapshot ? collectSnapshotImageMeta(existingSnapshot.blocks) : null;

			const isCachedImageLive = async (url: string): Promise<boolean> => {
				if (!deps.headImage) return true;
				try {
					return await deps.headImage(url);
				} catch (error) {
					console.warn('[blog] cached image HEAD check failed; will re-upload', error);
					return false;
				}
			};

			await runWithConcurrency(imageTokens, IMAGE_CONCURRENCY, async (token) => {
				const existingUrl = existingSnapshot?.assets[token];
				const existingMeta = existingUrl ? existingImagesByUrl?.get(existingUrl) : undefined;
				if (existingMeta && (await isCachedImageLive(existingMeta.url))) {
					imagesByToken.set(token, existingMeta);
					assets[token] = existingMeta.url;
					return;
				}
				const { buffer, contentType } = await deps.downloadMedia(token);
				const uploaded = await deps.uploadImage({ fileToken: token, buffer, contentType, isCover: false });
				imagesByToken.set(token, uploaded);
				assets[token] = uploaded.url;
			});

			let thumbnail: string | undefined;
			const coverToken = extractFirstAttachmentToken(rec.fields['封面']);
			if (coverToken) {
				const existingCoverUrl = existingSnapshot?.assets[coverToken];
				if (existingCoverUrl) {
					thumbnail = existingCoverUrl;
					assets[coverToken] = existingCoverUrl;
				} else {
					const { buffer, contentType } = await deps.downloadMedia(coverToken);
					const uploadedCover = await deps.uploadImage({
						fileToken: coverToken,
						buffer,
						contentType,
						isCover: true,
					});
					thumbnail = uploadedCover.url;
					assets[coverToken] = uploadedCover.url;
				}
			}

			const { nodes, plainText } = parseDocxBlocksToNodes(blocks, imagesByToken);
			if (nodes.length === 0) {
				throw new Error('正文文档内容为空，无法发布');
			}
			const configuredReadingTime = extractBitableNumber(rec.fields['阅读时长']);
			const readingTime =
				configuredReadingTime && configuredReadingTime >= 1
					? Math.round(configuredReadingTime)
					: estimateReadingTime(plainText);
			const author = extractBitableText(rec.fields['作者']) || DEFAULT_BLOG_AUTHOR;
			const tags = extractBitableTags(rec.fields['标签']);
			const views = Math.max(0, Math.floor(extractBitableNumber(rec.fields['浏览量']) ?? priorLive?.views ?? 0));
			const featured = rec.fields['推荐置顶'] === true;

			const snapshot: BlogPostSnapshot = {
				version: 1,
				slug,
				recordId,
				docId,
				...(docRevisionId !== undefined ? { docRevisionId } : {}),
				syncedAt: syncedIso,
				title,
				description,
				date,
				author,
				category: resolvedCategory.canonicalName,
				categorySlug: resolvedCategory.slug,
				tags,
				readingTime,
				views,
				...(thumbnail ? { thumbnail } : {}),
				featured,
				faqs,
				assets,
				blocks: nodes,
			};

			const catalogItem: BlogCatalogItem = {
				recordId,
				slug,
				title,
				description,
				date,
				author,
				category: resolvedCategory.canonicalName,
				categorySlug: resolvedCategory.slug,
				tags,
				readingTime,
				views,
				...(thumbnail ? { thumbnail } : {}),
				featured,
				url: `/blog/${slug}`,
			};
			nextCatalogByRecordId.set(recordId, catalogItem);

			const publicUrl = `${SITE_URL}/blog/${slug}`;
			stagedPublishes.push({
				recordId,
				label,
				slug,
				snapshot,
				catalogItem,
				successUpdate: {
					record_id: recordId,
					fields: {
						发布状态: '已发布',
						Wiki节点Token: wikiNodeToken,
						官网链接: { text: publicUrl, link: publicUrl },
						最后同步时间: syncedIso,
						同步状态说明: docRevisionId !== undefined ? `OK (rev=${docRevisionId})` : 'OK',
					},
				},
				priorLive,
			});
		} catch (error) {
			if (error instanceof DraftSaveInProgressError) {
				// A draft PUT is replacing this record's doc; skip without marking failure — the record
				// stays 待发布 and is retried by the next webhook or scheduled pass.
				continue;
			}
			const reason = errorMessage(error);
			failures.push({ recordId, label, reason });
			feishuFailureUpdates.push({
				record_id: recordId,
				fields: {
					发布状态: '发布失败',
					同步状态说明: reason.slice(0, 500),
				},
			});
			// Keep previously published version intact if this post was already live.
			if (priorLive) {
				nextCatalogByRecordId.set(recordId, priorLive);
			}
		}
	}

	const sortCatalogPosts = () =>
		Array.from(nextCatalogByRecordId.values()).sort((a, b) => {
			const dateDiff = b.date.localeCompare(a.date);
			return dateDiff !== 0 ? dateDiff : a.slug.localeCompare(b.slug);
		});

	const candidatePosts = sortCatalogPosts();

	// Global takedown guard (bypassable only with ?force=1):
	// runs BEFORE any snapshot or catalog write, and measures removed live posts rather than net count.
	if (!opts.force && existingPosts.length > 0) {
		const removedExistingCount = existingPosts.filter((post) => !nextCatalogByRecordId.has(post.recordId)).length;
		if (
			candidatePosts.length === 0 ||
			(existingPosts.length >= 5 && removedExistingCount / existingPosts.length >= 0.5)
		) {
			const reason = `防误删熔断触发：原有 ${existingPosts.length} 篇，本轮拟下线 ${removedExistingCount} 篇（变更后 ${candidatePosts.length} 篇，需人工核对后使用 ?force=1 放行）`;
			await deliverAlert(deps, `blocked:${reason}`, `博客同步已中止：${reason}`);
			return { status: 'blocked', reason };
		}
	}

	for (const staged of stagedPublishes) {
		try {
			await deps.publishPostSnapshot(staged.snapshot);
			publishedSlugs.push(staged.slug);
			feishuSuccessUpdates.push(staged.successUpdate);
		} catch (error) {
			const reason = errorMessage(error);
			failures.push({ recordId: staged.recordId, label: staged.label, reason });
			feishuFailureUpdates.push({
				record_id: staged.recordId,
				fields: {
					发布状态: '发布失败',
					同步状态说明: reason.slice(0, 500),
				},
			});
			if (staged.priorLive) {
				nextCatalogByRecordId.set(staged.recordId, staged.priorLive);
			} else {
				nextCatalogByRecordId.delete(staged.recordId);
			}
		}
	}

	const nextPosts = sortCatalogPosts();
	// When snapshot publishes failed, the failures alert + write-backs below must still run so the
	// storage error is surfaced as 发布失败 instead of being misreported as a takedown-block.
	if (!opts.force && failures.length === 0 && existingPosts.length > 0 && nextPosts.length === 0) {
		const reason = `防误删熔断触发：原有 ${existingPosts.length} 篇，本轮拟变为 0 篇（需人工核对后使用 ?force=1 放行）`;
		await deliverAlert(deps, `blocked:${reason}`, `博客同步已中止：${reason}`);
		return { status: 'blocked', reason };
	}

	const shouldPublishCatalog = publishedSlugs.length > 0 || offlineRecordIds.length > 0;
	if (shouldPublishCatalog) {
		try {
			await deps.publishCatalog({
				version: 1,
				generatedAt: syncedIso,
				posts: nextPosts,
			});
		} catch (error) {
			const reason = `写入 blog/catalog.json 失败：${errorMessage(error)}`;
			await deliverAlert(deps, `failed:${reason}`, `博客同步失败：${reason}`);
			return { status: 'failed', reason };
		}
	}

	const allRecordUpdates = [...feishuSuccessUpdates, ...feishuFailureUpdates];
	if (allRecordUpdates.length > 0) {
		try {
			await deps.batchUpdateRecords(allRecordUpdates);
		} catch (error) {
			const reason = `对象存储已更新，但回写飞书多维表格状态失败：${errorMessage(error)}`;
			await deliverAlert(deps, `failed:${reason}`, `博客同步部分失败：${reason}`);
			return { status: 'failed', reason };
		}
	}

	if (failures.length > 0) {
		const summary = failures.map((f) => `「${f.label}」${f.reason}`).join('；');
		await deliverAlert(deps, `failures:${summary}`, `博客同步拦截 ${failures.length} 篇：${summary}`);
	} else if (existingFailedCount === 0) {
		await deliverAlert(deps, 'ok', '博客同步已恢复正常');
	} else {
		// Failures still linger elsewhere: reset the dedup key so an identical recurring failure
		// re-alerts instead of being silently swallowed by deliverAlert's key-equality check.
		await deps.recordAlertKey('ok');
	}

	return {
		status: 'ok',
		publishedSlugs,
		failedCount: failures.length,
		offlineCount: offlineRecordIds.length,
	};
}

export type DrainLoopDeps = {
	scheduled: boolean;
	maxPasses?: number;
	throttleMs?: number;
	nowMs?: () => number;
	tryLock: () => Promise<boolean>;
	unlock: () => Promise<void>;
	readSyncState: () => Promise<BlogSyncState>;
	clearPendingSync: () => Promise<void>;
	executePass: () => Promise<ReconcileResult>;
	recordReconcileCompleted: () => Promise<void>;
};

export type DrainResult =
	| { status: 'busy'; passes: number }
	| { status: 'skipped'; passes: number }
	| { status: 'ok'; passes: number; publishedSlugs: string[]; failedCount: number; offlineCount: number }
	| { status: 'blocked'; passes: number; reason: string; publishedSlugs: string[]; offlineCount: number }
	| { status: 'failed'; passes: number; reason: string; publishedSlugs: string[]; offlineCount: number };

export async function runDrainLoop(deps: DrainLoopDeps): Promise<DrainResult> {
	const maxPasses = deps.maxPasses ?? BLOG_DRAIN_MAX_PASSES;
	const throttleMs = deps.throttleMs ?? BLOG_RECONCILE_THROTTLE_MS;
	const nowMs = deps.nowMs ?? Date.now;

	let passes = 0;
	const allPublishedSlugs: string[] = [];
	let totalFailed = 0;
	let totalOffline = 0;
	let lastTerminal: ReconcileResult | null = null;

	for (let pass = 0; pass < maxPasses; pass++) {
		const locked = await deps.tryLock();
		if (!locked) {
			if (passes === 0) return { status: 'busy', passes: 0 };
			break;
		}
		try {
			const state = await deps.readSyncState();
			if (
				deps.scheduled &&
				pass === 0 &&
				!state.pendingSync &&
				state.lastReconcileAt !== null &&
				nowMs() - state.lastReconcileAt.getTime() < throttleMs
			) {
				return { status: 'skipped', passes: 0 };
			}
			// Clear pending_sync strictly BEFORE reading Feishu so concurrent webhooks arriving mid-sync survive.
			await deps.clearPendingSync();
			const result = await deps.executePass();
			await deps.recordReconcileCompleted();
			passes += 1;
			lastTerminal = result;
			if (result.status === 'ok') {
				allPublishedSlugs.push(...result.publishedSlugs);
				totalFailed += result.failedCount;
				totalOffline += result.offlineCount;
			}
		} finally {
			await deps.unlock();
		}
		// Post-unlock re-check eliminates the TOCTOU gap where another Pod sets pending_sync right before unlock.
		const postUnlockState = await deps.readSyncState();
		if (!postUnlockState.pendingSync) {
			break;
		}
	}

	const uniquePublishedSlugs = [...new Set(allPublishedSlugs)];
	if (lastTerminal?.status === 'blocked') {
		return {
			status: 'blocked',
			passes,
			reason: lastTerminal.reason,
			publishedSlugs: uniquePublishedSlugs,
			offlineCount: totalOffline,
		};
	}
	if (lastTerminal?.status === 'failed') {
		return {
			status: 'failed',
			passes,
			reason: lastTerminal.reason,
			publishedSlugs: uniquePublishedSlugs,
			offlineCount: totalOffline,
		};
	}
	return {
		status: 'ok',
		passes,
		publishedSlugs: uniquePublishedSlugs,
		failedCount: totalFailed,
		offlineCount: totalOffline,
	};
}
