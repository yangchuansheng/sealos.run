import sharp from 'sharp';
import {
	checkRateLimit,
	DEFAULT_OPPORTUNISTIC_PURGE_RATE,
	hashRateLimitKey,
	purgeExpiredRateLimits,
	type Queryable,
} from '../db/rate-limit.ts';
import { MAX_MEDIA_BYTES, type RawBitableRecord } from './feishu-client.ts';
import { type CompiledDocxPayload, compileMarkdownToDocx } from './markdown-to-docx.ts';
import {
	extractBitableDateYmd,
	extractBitableLink,
	extractBitableNumber,
	extractBitableTags,
	extractBitableText,
	extractWikiNodeTokenFromUrl,
} from './reconcile.ts';
import {
	type BlogDraftPayload,
	blogDraftPayloadSchema,
	isValidCalendarDateYmd,
	resolveKnownBlogCategory,
} from './schema.ts';
import { incrementViewDelta } from './sync-store.ts';

export const FEISHU_WIKI_ORIGIN = 'https://fael3z0zfze.feishu.cn';
export const MAX_DRAFT_REQUEST_BYTES = 100 * 1024 * 1024;
export const MAX_DRAFT_PAYLOAD_BYTES = 1 * 1024 * 1024;
export const MAX_DRAFT_IMAGE_COUNT = 12;
/**
 * Per-image cap derived from the shared request budget (body images + cover must all fit), so the
 * advertised per-file allowance can never be collectively rejected by the aggregate cap.
 */
export const MAX_DRAFT_IMAGE_BYTES = Math.min(
	MAX_MEDIA_BYTES,
	Math.floor(MAX_DRAFT_REQUEST_BYTES / (MAX_DRAFT_IMAGE_COUNT + 1)),
);

const FORBIDDEN_DRAFT_STATUSES = new Set(['待发布', '已发布', '已下线']);
const EDITABLE_DRAFT_RECORD_STATUSES = new Set(['草稿', '待审核', '发布失败']);
const COVER_ALLOWED_FORMATS = new Set(['png', 'jpeg', 'webp']);

export const BLOG_VIEWS_RATE_LIMITS = {
	perIp: { scope: 'blog_views_ip', limit: 30, windowSeconds: 60 },
	dedup: { scope: 'blog_views_dedup', limit: 1, windowSeconds: 300 },
} as const;

export type ValidatedUploadImage = {
	fileName: string;
	buffer: Buffer;
	mimeType: string;
};

export type ParsedDraftForm = {
	payload: BlogDraftPayload;
	category: { slug: string; canonicalName: string };
	compiled: CompiledDocxPayload;
	images: Map<string, ValidatedUploadImage>;
	cover?: ValidatedUploadImage;
};

export type BlogInsightItem = {
	recordId: string;
	title: string;
	slug: string;
	category: string;
	categorySlug: string | null;
	tags: string[];
	status: string;
	date: string | null;
	views: number;
	url: string | null;
	author: string | null;
	submittedBy: string | null;
};

export function buildWikiReviewUrl(nodeToken: string): string {
	return `${FEISHU_WIKI_ORIGIN}/wiki/${encodeURIComponent(nodeToken)}`;
}

export function isEditableDraftRecordStatus(status: string): boolean {
	return EDITABLE_DRAFT_RECORD_STATUSES.has(status.trim());
}

function mimeAndExtForFormat(format: string | undefined): { mimeType: string; ext: string } {
	if (format === 'jpeg') return { mimeType: 'image/jpeg', ext: 'jpg' };
	if (format === 'webp') return { mimeType: 'image/webp', ext: 'webp' };
	if (format === 'gif') return { mimeType: 'image/gif', ext: 'gif' };
	return { mimeType: 'image/png', ext: 'png' };
}

async function validateImageFile(
	file: FormDataEntryValue | null,
	label: string,
	isCover: boolean,
): Promise<{ ok: true; image: ValidatedUploadImage } | { ok: false; message: string }> {
	if (!(file instanceof File)) {
		return { ok: false, message: `缺少图片文件字段「${label}」` };
	}
	if (file.size <= 0) {
		return { ok: false, message: `图片「${label}」为空文件` };
	}
	if (file.size > MAX_DRAFT_IMAGE_BYTES) {
		return {
			ok: false,
			message: `图片「${label}」超过单张 ${Math.floor(MAX_DRAFT_IMAGE_BYTES / (1024 * 1024))} MB 上限（单篇草稿最多 ${MAX_DRAFT_IMAGE_COUNT} 张、总计 ${Math.floor(MAX_DRAFT_REQUEST_BYTES / (1024 * 1024))} MB）`,
		};
	}
	const lowerType = (file.type || '').toLowerCase();
	const lowerName = (file.name || '').toLowerCase();
	if (lowerType.includes('svg') || lowerName.endsWith('.svg')) {
		return {
			ok: false,
			message: isCover ? '封面图不支持 SVG，请使用 PNG/JPEG/WebP 位图' : `正文图片「${label}」不支持 SVG`,
		};
	}

	const buffer = Buffer.from(await file.arrayBuffer());
	if (buffer.byteLength <= 0 || buffer.byteLength > MAX_DRAFT_IMAGE_BYTES) {
		return {
			ok: false,
			message: `图片「${label}」大小不合法（须为 1B–${Math.floor(MAX_DRAFT_IMAGE_BYTES / (1024 * 1024))}MB）`,
		};
	}

	let metadata: sharp.Metadata;
	try {
		metadata = await sharp(buffer).metadata();
	} catch {
		return { ok: false, message: `图片「${label}」无法解析为合法位图` };
	}

	if (!metadata.format || metadata.format === 'svg') {
		return {
			ok: false,
			message: isCover ? '封面图不支持 SVG，请使用 PNG/JPEG/WebP 位图' : `正文图片「${label}」不支持 SVG`,
		};
	}
	if (isCover && !COVER_ALLOWED_FORMATS.has(metadata.format)) {
		return { ok: false, message: `封面图仅支持 PNG/JPEG/WebP（当前格式：${metadata.format}）` };
	}
	if (!metadata.width || !metadata.height) {
		return { ok: false, message: `无法读取图片「${label}」的宽高尺寸` };
	}

	const { mimeType, ext } = mimeAndExtForFormat(metadata.format);
	const safeName = file.name?.trim() || `${label}.${ext}`;
	return {
		ok: true,
		image: {
			fileName: safeName,
			buffer,
			mimeType,
		},
	};
}

export async function readBoundedMultipartFormData(
	request: Request,
	maxBytes = MAX_DRAFT_REQUEST_BYTES,
): Promise<{ ok: true; formData: FormData } | { ok: false; status: 400 | 413; error: string; message: string }> {
	const contentType = request.headers.get('content-type') ?? '';
	if (!contentType.toLowerCase().includes('multipart/form-data')) {
		return { ok: false, status: 400, error: 'invalid_form_data', message: '请使用 multipart/form-data 提交草稿' };
	}

	const declaredLength = Number(request.headers.get('content-length') ?? '');
	if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
		await request.body?.cancel().catch(() => {});
		return {
			ok: false,
			status: 413,
			error: 'payload_too_large',
			message: `草稿请求体超过 ${Math.round(maxBytes / (1024 * 1024))} MB 上限`,
		};
	}

	let bodyBuffer: Buffer;
	if (!request.body) {
		bodyBuffer = Buffer.alloc(0);
	} else {
		const reader = request.body.getReader();
		const chunks: Uint8Array[] = [];
		let total = 0;
		try {
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				if (!value) continue;
				total += value.byteLength;
				if (total > maxBytes) {
					await reader.cancel().catch(() => {});
					return {
						ok: false,
						status: 413,
						error: 'payload_too_large',
						message: `草稿请求体超过 ${Math.round(maxBytes / (1024 * 1024))} MB 上限`,
					};
				}
				chunks.push(value);
			}
		} catch {
			return { ok: false, status: 400, error: 'invalid_form_data', message: '读取 multipart 请求体失败' };
		} finally {
			reader.releaseLock();
		}
		bodyBuffer = Buffer.concat(chunks, total);
	}

	try {
		const formData = await new Response(new Uint8Array(bodyBuffer), {
			headers: { 'content-type': contentType },
		}).formData();
		return { ok: true, formData };
	} catch {
		return {
			ok: false,
			status: 400,
			error: 'invalid_form_data',
			message: '请使用合法的 multipart/form-data 提交草稿',
		};
	}
}

export async function parseAndValidateDraftForm(
	formData: FormData,
): Promise<
	{ ok: true; data: ParsedDraftForm } | { ok: false; status: 400 | 403 | 413; error: string; message: string }
> {
	const rawPayload = formData.get('payload');
	if (typeof rawPayload !== 'string' || !rawPayload.trim()) {
		return { ok: false, status: 400, error: 'invalid_payload', message: '缺少表单字段 payload（JSON 字符串）' };
	}
	if (Buffer.byteLength(rawPayload, 'utf8') > MAX_DRAFT_PAYLOAD_BYTES) {
		return { ok: false, status: 413, error: 'payload_too_large', message: 'payload JSON 超过 1 MB 上限' };
	}

	let rawJson: unknown;
	try {
		rawJson = JSON.parse(rawPayload);
	} catch {
		return { ok: false, status: 400, error: 'invalid_json', message: 'payload 不是合法的 JSON 字符串' };
	}

	if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
		return { ok: false, status: 400, error: 'invalid_payload', message: 'payload 必须为 JSON 对象' };
	}

	const rawStatus = (rawJson as Record<string, unknown>)['status'];
	if (typeof rawStatus === 'string' && FORBIDDEN_DRAFT_STATUSES.has(rawStatus.trim())) {
		return {
			ok: false,
			status: 403,
			error: 'forbidden_status',
			message: `草稿接口禁止写入「${rawStatus.trim()}」状态，仅允许提交「草稿」或「待审核」`,
		};
	}

	const parsed = blogDraftPayloadSchema.safeParse(rawJson);
	if (!parsed.success) {
		return {
			ok: false,
			status: 400,
			error: 'invalid_payload',
			message: parsed.error.issues
				.map((issue) => `${issue.path.join('.') || 'payload'}: ${issue.message}`)
				.join('；'),
		};
	}

	const category = resolveKnownBlogCategory(parsed.data.category);
	if (!category) {
		return {
			ok: false,
			status: 400,
			error: 'invalid_category',
			message: `「category」不在允许的 10 个官网分类中：${parsed.data.category}`,
		};
	}

	let compiled: CompiledDocxPayload;
	try {
		compiled = compileMarkdownToDocx(parsed.data.markdown);
	} catch (error) {
		return {
			ok: false,
			status: 400,
			error: 'invalid_markdown',
			message: error instanceof Error ? error.message : 'Markdown 正文编译失败',
		};
	}

	if (compiled.childrenId.length === 0) {
		return { ok: false, status: 400, error: 'invalid_markdown', message: 'Markdown 正文内容不能为空' };
	}

	const images = new Map<string, ValidatedUploadImage>();
	const uniqueKeys = Array.from(new Set(compiled.imagePlaceholders.map((p) => p.imageKey)));
	if (uniqueKeys.length > MAX_DRAFT_IMAGE_COUNT) {
		return {
			ok: false,
			status: 400,
			error: 'too_many_images',
			message: `单篇草稿正文图片不得超过 ${MAX_DRAFT_IMAGE_COUNT} 张（当前 ${uniqueKeys.length} 张）`,
		};
	}
	let totalImageBytes = 0;
	for (const key of uniqueKeys) {
		const validated = await validateImageFile(formData.get(key), key, false);
		if (!validated.ok) {
			return { ok: false, status: 400, error: 'invalid_image', message: validated.message };
		}
		totalImageBytes += validated.image.buffer.byteLength;
		if (totalImageBytes > MAX_DRAFT_REQUEST_BYTES) {
			return {
				ok: false,
				status: 413,
				error: 'payload_too_large',
				message: `草稿图片总大小超过 ${Math.round(MAX_DRAFT_REQUEST_BYTES / (1024 * 1024))} MB 上限`,
			};
		}
		images.set(key, validated.image);
	}

	let cover: ValidatedUploadImage | undefined;
	const coverEntry = formData.get('cover');
	if (coverEntry !== null) {
		const validatedCover = await validateImageFile(coverEntry, 'cover', true);
		if (!validatedCover.ok) {
			return { ok: false, status: 400, error: 'invalid_cover', message: validatedCover.message };
		}
		if (totalImageBytes + validatedCover.image.buffer.byteLength > MAX_DRAFT_REQUEST_BYTES) {
			return {
				ok: false,
				status: 413,
				error: 'payload_too_large',
				message: `草稿图片总大小超过 ${Math.round(MAX_DRAFT_REQUEST_BYTES / (1024 * 1024))} MB 上限`,
			};
		}
		cover = validatedCover.image;
	}

	return {
		ok: true,
		data: {
			payload: parsed.data,
			category,
			compiled,
			images,
			...(cover ? { cover } : {}),
		},
	};
}

export function buildDraftBitableFields(params: {
	payload: BlogDraftPayload;
	categoryName: string;
	owner: string;
	nodeToken?: string;
	reviewUrl?: string;
	coverToken?: string;
	includeDefaultDate: boolean;
	clearSyncNote?: boolean;
	nowMs?: number;
}): Record<string, unknown> {
	const fields: Record<string, unknown> = {
		标题: params.payload.title,
		Slug: params.payload.slug,
		分类: params.categoryName,
		标签: params.payload.tags,
		摘要: params.payload.description,
		作者: params.payload.author,
		发布状态: params.payload.status,
		推荐置顶: params.payload.featured,
		FAQ: params.payload.faqs.length > 0 ? JSON.stringify(params.payload.faqs) : '',
		提交人: params.owner,
	};

	if (params.payload.date) {
		if (!isValidCalendarDateYmd(params.payload.date)) {
			throw new Error(`发布日期不合法：${params.payload.date}`);
		}
		fields['发布日期'] = Date.parse(`${params.payload.date}T00:00:00+08:00`);
	} else if (params.includeDefaultDate) {
		fields['发布日期'] = params.nowMs ?? Date.now();
	}

	if (params.nodeToken) {
		fields['Wiki节点Token'] = params.nodeToken;
	}
	if (params.reviewUrl) {
		fields['正文文档'] = { text: params.payload.title, link: params.reviewUrl };
	}
	if (params.coverToken) {
		fields['封面'] = [{ file_token: params.coverToken }];
	}
	if (params.clearSyncNote) {
		fields['同步状态说明'] = '';
	}

	return fields;
}

export function buildBlogInsights(
	records: readonly RawBitableRecord[],
	opts: { status?: string; category?: string; sort?: 'views_desc' | 'date_desc' },
): BlogInsightItem[] {
	const statusFilter = opts.status?.trim() || null;
	const categoryFilterRaw = opts.category?.trim() || null;
	const resolvedFilterCategory = categoryFilterRaw ? resolveKnownBlogCategory(categoryFilterRaw) : null;
	const sort = opts.sort ?? 'date_desc';

	const items: BlogInsightItem[] = [];
	for (const rec of records) {
		const rawCategory = extractBitableText(rec.fields['分类']);
		const resolvedCategory = resolveKnownBlogCategory(rawCategory);
		const status = extractBitableText(rec.fields['发布状态']);

		if (statusFilter && status !== statusFilter) continue;
		if (categoryFilterRaw) {
			if (resolvedFilterCategory) {
				if (resolvedCategory?.slug !== resolvedFilterCategory.slug) continue;
			} else if (rawCategory !== categoryFilterRaw) {
				continue;
			}
		}

		items.push({
			recordId: rec.record_id,
			title: extractBitableText(rec.fields['标题']),
			slug: extractBitableText(rec.fields['Slug']),
			category: resolvedCategory?.canonicalName ?? rawCategory,
			categorySlug: resolvedCategory?.slug ?? null,
			tags: extractBitableTags(rec.fields['标签']),
			status,
			date: extractBitableDateYmd(rec.fields['发布日期']),
			views: Math.max(0, Math.floor(extractBitableNumber(rec.fields['浏览量']) ?? 0)),
			url: extractBitableLink(rec.fields['官网链接']) || null,
			author: extractBitableText(rec.fields['作者']) || null,
			submittedBy: extractBitableText(rec.fields['提交人']) || null,
		});
	}

	items.sort((a, b) => {
		if (sort === 'views_desc') {
			return b.views - a.views || (b.date ?? '').localeCompare(a.date ?? '') || a.slug.localeCompare(b.slug);
		}
		return (b.date ?? '').localeCompare(a.date ?? '') || b.views - a.views || a.slug.localeCompare(b.slug);
	});

	return items;
}

async function maybePurgeExpiredRateLimits(
	db: Queryable,
	random: () => number,
	purgeProbability: number,
): Promise<void> {
	if (random() >= purgeProbability) return;
	try {
		await purgeExpiredRateLimits(db);
	} catch (error) {
		console.warn('[blog] opportunistic rate-limit cleanup failed', error);
	}
}

export async function recordBlogView(deps: {
	db: Queryable;
	rateLimitSecret: string;
	ip: string;
	slug: string;
	isPublishedSlug: (slug: string) => Promise<boolean>;
	random?: () => number;
	purgeProbability?: number;
}): Promise<{ status: 204 | 404 | 429 | 503; counted?: boolean; error?: string }> {
	const random = deps.random ?? Math.random;
	const purgeProbability = deps.purgeProbability ?? DEFAULT_OPPORTUNISTIC_PURGE_RATE;

	const ipHash = hashRateLimitKey(deps.rateLimitSecret, BLOG_VIEWS_RATE_LIMITS.perIp.scope, deps.ip);
	let ipLimit: { allowed: boolean; count: number };
	try {
		ipLimit = await checkRateLimit(deps.db, {
			...BLOG_VIEWS_RATE_LIMITS.perIp,
			keyHash: ipHash,
		});
	} catch (error) {
		console.error('[blog] views IP rate-limit check failed', error);
		return { status: 503, error: 'unavailable' };
	}

	if (!ipLimit.allowed) {
		await maybePurgeExpiredRateLimits(deps.db, random, purgeProbability);
		return { status: 429, error: 'rate_limited' };
	}

	let published: boolean;
	try {
		published = await deps.isPublishedSlug(deps.slug);
	} catch (error) {
		console.error('[blog] views catalog lookup failed', error);
		return { status: 503, error: 'unavailable' };
	}
	if (!published) {
		return { status: 404, error: 'not_found' };
	}

	const dedupHash = hashRateLimitKey(
		deps.rateLimitSecret,
		BLOG_VIEWS_RATE_LIMITS.dedup.scope,
		`${deps.ip}:${deps.slug}`,
	);
	let dedup: { allowed: boolean; count: number };
	try {
		dedup = await checkRateLimit(deps.db, {
			...BLOG_VIEWS_RATE_LIMITS.dedup,
			keyHash: dedupHash,
		});
	} catch (error) {
		console.error('[blog] views dedup check failed', error);
		return { status: 503, error: 'unavailable' };
	}

	if (!dedup.allowed) {
		await maybePurgeExpiredRateLimits(deps.db, random, purgeProbability);
		return { status: 204, counted: false };
	}

	try {
		await incrementViewDelta(deps.db, deps.slug);
	} catch (error) {
		console.error('[blog] views delta increment failed', error);
		return { status: 503, error: 'unavailable' };
	}

	await maybePurgeExpiredRateLimits(deps.db, random, purgeProbability);
	return { status: 204, counted: true };
}

export type ReplaceDraftResult =
	| { ok: true; nodeToken: string; docId: string; reviewUrl: string }
	| {
			ok: false;
			status: 404 | 409;
			error: string;
			message: string;
			currentStatus?: string;
			existingRecordId?: string;
	  };

export async function replaceDraftDocxSafely(deps: {
	tryLock: () => Promise<boolean>;
	unlock: () => Promise<void>;
	getRecord: () => Promise<RawBitableRecord | null>;
	listAllRecords: () => Promise<RawBitableRecord[]>;
	getWikiNodeDocId: (nodeToken: string) => Promise<string>;
	listDocxTopLevelChildIds: (docId: string) => Promise<string[]>;
	appendDocxDescendants: (
		docId: string,
		childrenId: string[],
		descendants: Record<string, unknown>[],
	) => Promise<Record<string, string>>;
	uploadDocxImageAndBind: (
		docId: string,
		blockId: string,
		fileName: string,
		buffer: Buffer,
		mimeType: string,
	) => Promise<string>;
	deleteDocxChildrenRange: (docId: string, startIndex: number, endIndex: number) => Promise<void>;
	uploadCover: () => Promise<string | undefined>;
	updateRecord: (fields: Record<string, unknown>) => Promise<void>;
	recordId: string;
	slug: string;
	compiled: CompiledDocxPayload;
	images: ReadonlyMap<string, ValidatedUploadImage>;
	buildFields: (params: {
		nodeToken: string;
		reviewUrl: string;
		coverToken?: string;
		clearSyncNote: boolean;
	}) => Record<string, unknown>;
}): Promise<ReplaceDraftResult> {
	const locked = await deps.tryLock();
	if (!locked) {
		return {
			ok: false,
			status: 409,
			error: 'draft_save_in_progress',
			message: '该草稿正在另一处保存，请稍后重试',
		};
	}

	try {
		const existing = await deps.getRecord();
		if (!existing) {
			return { ok: false, status: 404, error: 'not_found', message: `未找到记录 ${deps.recordId}` };
		}

		const currentStatus = extractBitableText(existing.fields['发布状态']);
		if (!isEditableDraftRecordStatus(currentStatus)) {
			return {
				ok: false,
				status: 409,
				error: 'conflict',
				currentStatus,
				message: `文章当前状态为「${currentStatus || '未知'}」，禁止通过草稿接口覆盖（仅允许更新草稿、待审核或发布失败记录）`,
			};
		}

		const existingSlug = extractBitableText(existing.fields['Slug']);
		if (existingSlug !== deps.slug) {
			const allRecords = await deps.listAllRecords();
			const duplicate = allRecords.find(
				(rec) => rec.record_id !== deps.recordId && extractBitableText(rec.fields['Slug']) === deps.slug,
			);
			if (duplicate) {
				return {
					ok: false,
					status: 409,
					error: 'duplicate_slug',
					existingRecordId: duplicate.record_id,
					message: `Slug「${deps.slug}」已被其他记录（${duplicate.record_id}）占用`,
				};
			}
		}

		let nodeToken = extractBitableText(existing.fields['Wiki节点Token']);
		if (!nodeToken) {
			const docLink = extractBitableLink(existing.fields['正文文档']);
			nodeToken = docLink ? (extractWikiNodeTokenFromUrl(docLink) ?? '') : '';
		}
		if (!nodeToken) {
			return {
				ok: false,
				status: 409,
				error: 'missing_wiki_node',
				message: '该记录缺少关联的飞书知识库文档节点，无法覆盖正文',
			};
		}

		const docId = await deps.getWikiNodeDocId(nodeToken);
		// Upload cover before mutating Wiki blocks so cover upload failures never touch the doc.
		const coverToken = await deps.uploadCover();

		// Anchor the replacement on top-level block IDs: index-based deletion is only performed
		// after verifying the recorded prefix is still intact, and rollback deletes by ID so
		// concurrent human edits in the old prefix can never shift what gets removed.
		const oldChildIds = await deps.listDocxTopLevelChildIds(docId);
		let appendedIds: string[] = [];
		let appendCompleted = false;
		const rollbackAppendedBlocks = async (): Promise<boolean> => {
			try {
				const children = await deps.listDocxTopLevelChildIds(docId);
				const indexes = appendedIds.map((id) => children.indexOf(id)).filter((i) => i >= 0);
				if (!appendCompleted && children.length > oldChildIds.length) {
					// Append died mid-flight: appended roots occupy tail positions after the old prefix.
					for (let idx = children.length - 1; idx >= oldChildIds.length; idx--) {
						indexes.push(idx);
					}
				}
				const unique = Array.from(new Set(indexes)).sort((a, b) => b - a);
				for (const idx of unique) {
					await deps.deleteDocxChildrenRange(docId, idx, idx + 1);
				}
				return true;
			} catch (rollbackError) {
				console.error('[blog] failed to rollback appended draft blocks', rollbackError);
				return false;
			}
		};

		try {
			const idMap = await deps.appendDocxDescendants(docId, deps.compiled.childrenId, deps.compiled.descendants);
			appendCompleted = true;
			appendedIds = deps.compiled.childrenId
				.map((tempId) => idMap[tempId])
				.filter((id): id is string => typeof id === 'string' && id.length > 0);
			for (const placeholder of deps.compiled.imagePlaceholders) {
				const realBlockId = idMap[placeholder.blockId];
				if (!realBlockId) {
					throw new Error(`飞书文档未返回图片块 ${placeholder.blockId} 的真实 block_id`);
				}
				const image = deps.images.get(placeholder.imageKey);
				if (!image) {
					throw new Error(`缺少正文图片「${placeholder.imageKey}」`);
				}
				await deps.uploadDocxImageAndBind(docId, realBlockId, image.fileName, image.buffer, image.mimeType);
			}

			// Re-check status before mutating further in case an editor changed it mid-upload.
			const latest = await deps.getRecord();
			if (!latest) {
				const rolledBack = await rollbackAppendedBlocks();
				return {
					ok: false,
					status: 404,
					error: 'not_found',
					message: `未找到记录 ${deps.recordId}${rolledBack ? '' : '（追加内容回滚失败，请人工检查文档残留）'}`,
				};
			}
			const latestStatus = extractBitableText(latest.fields['发布状态']);
			if (!isEditableDraftRecordStatus(latestStatus)) {
				const rolledBack = await rollbackAppendedBlocks();
				return {
					ok: false,
					status: 409,
					error: 'conflict',
					currentStatus: latestStatus,
					message: `文章当前状态已变更为「${latestStatus || '未知'}」，已取消覆盖以保护线上发布流程${rolledBack ? '' : '（追加内容回滚失败，请人工检查文档残留）'}`,
				};
			}

			// Verify no human edit touched the doc during the upload window before any index-based delete.
			const childrenNow = await deps.listDocxTopLevelChildIds(docId);
			const untouched =
				childrenNow.length === oldChildIds.length + appendedIds.length &&
				oldChildIds.every((id, i) => childrenNow[i] === id);
			if (!untouched) {
				const rolledBack = await rollbackAppendedBlocks();
				return {
					ok: false,
					status: 409,
					error: 'doc_modified',
					message: `文档在保存期间被人工修改，已中止覆盖（${rolledBack ? '追加内容已回滚' : '追加内容回滚失败，请人工检查文档残留'}），请刷新后重试`,
				};
			}

			if (oldChildIds.length > 0) {
				await deps.deleteDocxChildrenRange(docId, 0, oldChildIds.length);
			}
			// Old prefix is gone: from here a failure leaves new-only content, and a client retry
			// re-converges (the retry appends a fresh copy and deletes the previous one as its prefix).
			appendedIds = [];

			const reviewUrl = buildWikiReviewUrl(nodeToken);
			const fields = deps.buildFields({
				nodeToken,
				reviewUrl,
				coverToken,
				clearSyncNote: latestStatus === '发布失败',
			});
			await deps.updateRecord(fields);

			return { ok: true, nodeToken, docId, reviewUrl };
		} catch (error) {
			const rolledBack = await rollbackAppendedBlocks();
			if (!rolledBack && error instanceof Error) {
				error.message = `${error.message}；另外回滚追加内容失败，文档可能残留重复内容，请人工检查`;
			}
			throw error;
		}
	} finally {
		try {
			await deps.unlock();
		} catch (unlockError) {
			// Never let an unlock failure mask the operation's outcome; the route drops the pooled
			// connection so PostgreSQL releases the session lock anyway.
			console.error('[blog] failed to release draft save lock', unlockError);
		}
	}
}
