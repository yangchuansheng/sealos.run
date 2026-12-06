import { z } from 'zod';

const FEISHU_ORIGIN = 'https://open.feishu.cn';
const API_TIMEOUT_MS = 15_000;
const MEDIA_TIMEOUT_MS = 30_000;
const TOKEN_REFRESH_LEAD_MS = 5 * 60 * 1000;
const BITABLE_CONFLICT_CODES = new Set([1254291, 1254607]);
const FEISHU_RATE_LIMIT_CODES = new Set([99991400]);
const TRANSIENT_RETRY_ATTEMPTS = 3;
const TRANSIENT_RETRY_BASE_MS = 500;
const DESCENDANT_BATCH_LIMIT = 1000;
const BITABLE_BATCH_LIMIT = 1000;
const DESCENDANT_PACE_MS = 500;

export const MAX_MEDIA_BYTES = 20 * 1024 * 1024;

export type BlogFeishuConfig = {
	appId: string;
	appSecret: string;
	wikiSpaceId: string;
	archiveNodeToken: string;
	baseToken: string;
	tableId: string;
};

export type RawBitableRecord = {
	record_id: string;
	fields: Record<string, unknown>;
};

export type RawDocxBlock = {
	block_id: string;
	parent_id?: string;
	block_type: number;
	children?: string[];
	[key: string]: unknown;
};

export type FeishuClientDeps = {
	fetch?: typeof fetch;
	sleep?: (ms: number) => Promise<void>;
	now?: () => number;
	random?: () => number;
};

const FEISHU_ENV_KEYS = [
	'BLOG_FEISHU_APP_ID',
	'BLOG_FEISHU_APP_SECRET',
	'BLOG_FEISHU_WIKI_SPACE_ID',
	'BLOG_FEISHU_ARCHIVE_NODE_TOKEN',
	'BLOG_FEISHU_BASE_TOKEN',
	'BLOG_FEISHU_TABLE_ID',
] as const;

export function readBlogFeishuConfig(
	env: Record<string, string | undefined> = process.env,
): BlogFeishuConfig | { missing: string[] } {
	const missing = FEISHU_ENV_KEYS.filter((key) => !env[key]?.trim());
	if (missing.length > 0) {
		return { missing: [...missing] };
	}
	return {
		appId: env['BLOG_FEISHU_APP_ID']!.trim(),
		appSecret: env['BLOG_FEISHU_APP_SECRET']!.trim(),
		wikiSpaceId: env['BLOG_FEISHU_WIKI_SPACE_ID']!.trim(),
		archiveNodeToken: env['BLOG_FEISHU_ARCHIVE_NODE_TOKEN']!.trim(),
		baseToken: env['BLOG_FEISHU_BASE_TOKEN']!.trim(),
		tableId: env['BLOG_FEISHU_TABLE_ID']!.trim(),
	};
}

class FeishuApiError extends Error {
	readonly code: number;
	readonly status: number;

	constructor(message: string, code: number, status: number) {
		super(message);
		this.name = 'FeishuApiError';
		this.code = code;
		this.status = status;
	}
}

class MediaSizeLimitError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'MediaSizeLimitError';
	}
}

/** Network-level failure AFTER headers arrived (body read timeout/abort/reset); retryable on idempotent calls. */
class FeishuTransportError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'FeishuTransportError';
	}
}

function isTransientFeishuError(error: unknown, allow5xxAndTransport: boolean): boolean {
	if (error instanceof MediaSizeLimitError) return false;
	if (error instanceof FeishuTransportError) return allow5xxAndTransport;
	if (error instanceof FeishuApiError) {
		if (error.status === 429 || FEISHU_RATE_LIMIT_CODES.has(error.code)) {
			return true;
		}
		return allow5xxAndTransport && error.status >= 500 && error.status < 600;
	}
	return allow5xxAndTransport && error instanceof Error;
}

const tokenResponseSchema = z.object({
	code: z.number(),
	msg: z.string().optional(),
	tenant_access_token: z.string().optional(),
	expire: z.number().optional(),
});

const feishuEnvelopeSchema = z.object({
	code: z.number(),
	msg: z.string().optional(),
	data: z.unknown().optional(),
});

function defaultSleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function collectSubtreeIds(
	rootId: string,
	byId: ReadonlyMap<string, Record<string, unknown>>,
): Record<string, unknown>[] {
	const out: Record<string, unknown>[] = [];
	const queue = [rootId];
	while (queue.length > 0) {
		const id = queue.shift()!;
		const block = byId.get(id);
		if (!block) continue;
		out.push(block);
		const children = block['children'];
		if (Array.isArray(children)) {
			for (const childId of children) {
				if (typeof childId === 'string') {
					queue.push(childId);
				}
			}
		}
	}
	return out;
}

export class FeishuBlogClient {
	private readonly config: BlogFeishuConfig;
	private readonly fetchImpl: typeof fetch;
	private readonly sleep: (ms: number) => Promise<void>;
	private readonly now: () => number;
	private readonly random: () => number;
	private cachedToken: { value: string; refreshAt: number } | null = null;
	private tokenPromise: Promise<string> | null = null;

	constructor(config: BlogFeishuConfig, deps: FeishuClientDeps = {}) {
		this.config = config;
		this.fetchImpl = deps.fetch ?? fetch;
		this.sleep = deps.sleep ?? defaultSleep;
		this.now = deps.now ?? Date.now;
		this.random = deps.random ?? Math.random;
	}

	private async withTransientRetry<T>(fn: () => Promise<T>, allow5xxAndTransport: boolean): Promise<T> {
		for (let attempt = 1; attempt <= TRANSIENT_RETRY_ATTEMPTS; attempt++) {
			try {
				return await fn();
			} catch (error) {
				if (attempt >= TRANSIENT_RETRY_ATTEMPTS || !isTransientFeishuError(error, allow5xxAndTransport)) {
					throw error;
				}
				const delayMs = TRANSIENT_RETRY_BASE_MS * 2 ** (attempt - 1) + Math.round(this.random() * 500);
				await this.sleep(delayMs);
			}
		}
		throw new Error('unreachable');
	}

	async getTenantToken(): Promise<string> {
		if (this.cachedToken && this.now() < this.cachedToken.refreshAt) {
			return this.cachedToken.value;
		}
		// Coalesce concurrent refreshes so parallel callers share one token POST instead of racing.
		if (this.tokenPromise) {
			return this.tokenPromise;
		}
		this.tokenPromise = this.fetchTenantToken();
		try {
			return await this.tokenPromise;
		} finally {
			this.tokenPromise = null;
		}
	}

	private fetchTenantToken(): Promise<string> {
		return this.withTransientRetry(async () => {
			const response = await this.fetchImpl(`${FEISHU_ORIGIN}/open-apis/auth/v3/tenant_access_token/internal`, {
				method: 'POST',
				headers: { 'content-type': 'application/json; charset=utf-8' },
				body: JSON.stringify({ app_id: this.config.appId, app_secret: this.config.appSecret }),
				cache: 'no-store',
				redirect: 'error',
				signal: AbortSignal.timeout(API_TIMEOUT_MS),
			});
			const parsed = tokenResponseSchema.safeParse(await response.json().catch(() => null));
			if (!response.ok || !parsed.success || parsed.data.code !== 0 || !parsed.data.tenant_access_token) {
				const code = parsed.success ? parsed.data.code : -1;
				const msg = parsed.success ? (parsed.data.msg ?? 'unknown') : `HTTP ${response.status}`;
				throw new FeishuApiError(
					`获取飞书 tenant_access_token 失败（code=${code}: ${msg}）`,
					code,
					response.status,
				);
			}
			const expireSec = parsed.data.expire ?? 7200;
			const ttlMs = Math.max(60_000, expireSec * 1000 - TOKEN_REFRESH_LEAD_MS);
			this.cachedToken = {
				value: parsed.data.tenant_access_token,
				refreshAt: this.now() + ttlMs,
			};
			return this.cachedToken.value;
		}, true);
	}

	private async requestJson<T>(
		path: string,
		init: {
			method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
			body?: unknown;
			timeoutMs?: number;
			idempotent?: boolean;
		},
	): Promise<T> {
		const allow5xxAndTransport =
			init.idempotent ?? (init.method === 'GET' || init.method === 'PUT' || init.method === 'PATCH');
		// Fetch the token OUTSIDE the retry closure so a retrying request reuses the cached token
		// instead of re-entering getTenantToken's own retry chain (which amplified 1 failure into
		// up to 9 token POSTs against a degraded token endpoint).
		const token = await this.getTenantToken();
		return this.withTransientRetry(async () => {
			const headers: Record<string, string> = {
				authorization: `Bearer ${token}`,
			};
			let body: string | undefined;
			if (init.body !== undefined) {
				headers['content-type'] = 'application/json; charset=utf-8';
				body = JSON.stringify(init.body);
			}
			const response = await this.fetchImpl(`${FEISHU_ORIGIN}${path}`, {
				method: init.method,
				headers,
				body,
				cache: 'no-store',
				redirect: 'error',
				signal: AbortSignal.timeout(init.timeoutMs ?? API_TIMEOUT_MS),
			});
			let raw: unknown;
			try {
				raw = await response.json();
			} catch (error) {
				// Body read failed after 200 headers (timeout/abort/reset) — retryable on idempotent
				// calls instead of being misclassified as a permanent FeishuApiError(HTTP 200).
				throw new FeishuTransportError(
					`飞书接口响应读取失败（${path}, HTTP ${response.status}）：${error instanceof Error ? error.message : String(error)}`,
				);
			}
			const parsed = feishuEnvelopeSchema.safeParse(raw);
			if (!parsed.success) {
				throw new FeishuApiError(`飞书接口响应格式非法（HTTP ${response.status}）`, -1, response.status);
			}
			if (!response.ok || parsed.data.code !== 0) {
				throw new FeishuApiError(
					`飞书接口调用失败（${path}, code=${parsed.data.code}: ${parsed.data.msg ?? response.statusText}）`,
					parsed.data.code,
					response.status,
				);
			}
			return parsed.data.data as T;
		}, allow5xxAndTransport);
	}

	private async withBitableConflictRetry<T>(fn: () => Promise<T>, maxRetries: number): Promise<T> {
		const attempts = Math.max(1, maxRetries);
		for (let attempt = 1; attempt <= attempts; attempt++) {
			try {
				return await fn();
			} catch (error) {
				const isConflict = error instanceof FeishuApiError && BITABLE_CONFLICT_CODES.has(error.code);
				if (!isConflict || attempt >= attempts) {
					throw error;
				}
				const delayMs = 1000 + Math.round(this.random() * 2000);
				await this.sleep(delayMs);
			}
		}
		throw new Error('unreachable');
	}

	async listAllBitableRecords(): Promise<RawBitableRecord[]> {
		const records: RawBitableRecord[] = [];
		let pageToken: string | undefined;
		let lastTotal: number | undefined;
		for (;;) {
			const query = new URLSearchParams({ page_size: '500' });
			if (pageToken) query.set('page_token', pageToken);
			const data = await this.requestJson<{
				items?: RawBitableRecord[];
				has_more?: boolean;
				page_token?: string;
				total?: number;
			}>(
				`/open-apis/bitable/v1/apps/${encodeURIComponent(this.config.baseToken)}/tables/${encodeURIComponent(this.config.tableId)}/records/search?${query.toString()}`,
				{ method: 'POST', body: {}, idempotent: true },
			);
			if (Array.isArray(data?.items)) {
				records.push(...data.items);
			}
			if (typeof data?.total === 'number' && Number.isFinite(data.total)) {
				lastTotal = data.total;
			}
			if (data?.has_more) {
				if (!data.page_token || data.page_token === pageToken) {
					throw new Error('飞书多维表格分页返回 has_more=true 但缺少有效 page_token，已中止以防误下线');
				}
				pageToken = data.page_token;
				continue;
			}
			break;
		}
		if (lastTotal !== undefined && records.length < lastTotal) {
			throw new Error(
				`飞书多维表格返回记录不完整（已获取 ${records.length} 条，total=${lastTotal}），已中止以防误下线`,
			);
		}
		return records;
	}

	async getBitableRecord(recordId: string): Promise<RawBitableRecord | null> {
		try {
			const data = await this.requestJson<{ record?: RawBitableRecord }>(
				`/open-apis/bitable/v1/apps/${encodeURIComponent(this.config.baseToken)}/tables/${encodeURIComponent(this.config.tableId)}/records/${encodeURIComponent(recordId)}`,
				{ method: 'GET' },
			);
			return data?.record ?? null;
		} catch (error) {
			if (error instanceof FeishuApiError && (error.status === 404 || error.code === 1254043)) {
				return null;
			}
			throw error;
		}
	}

	async createBitableRecord(fields: Record<string, unknown>, maxRetries = 3): Promise<string> {
		return this.withBitableConflictRetry(async () => {
			const data = await this.requestJson<{ record?: { record_id?: string } }>(
				`/open-apis/bitable/v1/apps/${encodeURIComponent(this.config.baseToken)}/tables/${encodeURIComponent(this.config.tableId)}/records`,
				{ method: 'POST', body: { fields } },
			);
			const id = data?.record?.record_id;
			if (!id) throw new Error('飞书多维表格新增记录未返回 record_id');
			return id;
		}, maxRetries);
	}

	async updateBitableRecord(recordId: string, fields: Record<string, unknown>, maxRetries = 3): Promise<void> {
		await this.withBitableConflictRetry(async () => {
			await this.requestJson(
				`/open-apis/bitable/v1/apps/${encodeURIComponent(this.config.baseToken)}/tables/${encodeURIComponent(this.config.tableId)}/records/${encodeURIComponent(recordId)}`,
				{ method: 'PUT', body: { fields } },
			);
		}, maxRetries);
	}

	async batchUpdateBitableRecords(
		records: Array<{ record_id: string; fields: Record<string, unknown> }>,
		maxRetries = 2,
	): Promise<void> {
		for (let offset = 0; offset < records.length; offset += BITABLE_BATCH_LIMIT) {
			const chunk = records.slice(offset, offset + BITABLE_BATCH_LIMIT);
			await this.withBitableConflictRetry(async () => {
				await this.requestJson(
					`/open-apis/bitable/v1/apps/${encodeURIComponent(this.config.baseToken)}/tables/${encodeURIComponent(this.config.tableId)}/records/batch_update`,
					{ method: 'POST', body: { records: chunk }, idempotent: true },
				);
			}, maxRetries);
		}
	}

	async ensureCategoryWikiNode(categoryName: string): Promise<string> {
		let pageToken: string | undefined;
		for (;;) {
			const query = new URLSearchParams({
				parent_node_token: this.config.archiveNodeToken,
				page_size: '50',
			});
			if (pageToken) query.set('page_token', pageToken);
			const data = await this.requestJson<{
				items?: Array<{ node_token?: string; title?: string }>;
				has_more?: boolean;
				page_token?: string;
			}>(`/open-apis/wiki/v2/spaces/${encodeURIComponent(this.config.wikiSpaceId)}/nodes?${query.toString()}`, {
				method: 'GET',
			});
			const found = data?.items?.find((item) => item.title?.trim() === categoryName.trim() && item.node_token);
			if (found?.node_token) {
				return found.node_token;
			}
			if (data?.has_more) {
				if (!data.page_token || data.page_token === pageToken) {
					throw new Error('飞书知识库目录分页返回 has_more=true 但缺少有效 page_token');
				}
				pageToken = data.page_token;
				continue;
			}
			break;
		}
		const created = await this.createWikiDocx(this.config.archiveNodeToken, categoryName);
		return created.nodeToken;
	}

	async createWikiDocx(parentNodeToken: string, title: string): Promise<{ nodeToken: string; docId: string }> {
		const data = await this.requestJson<{ node?: { node_token?: string; obj_token?: string } }>(
			`/open-apis/wiki/v2/spaces/${encodeURIComponent(this.config.wikiSpaceId)}/nodes`,
			{
				method: 'POST',
				body: {
					obj_type: 'docx',
					parent_node_token: parentNodeToken,
					node_type: 'origin',
					title,
				},
			},
		);
		const nodeToken = data?.node?.node_token;
		const docId = data?.node?.obj_token;
		if (!nodeToken || !docId) {
			throw new Error('飞书知识库创建文档未返回 node_token 或 obj_token');
		}
		return { nodeToken, docId };
	}

	async getWikiNodeDocId(nodeToken: string): Promise<string> {
		const query = new URLSearchParams({ token: nodeToken, obj_type: 'wiki' });
		const data = await this.requestJson<{ node?: { obj_token?: string; obj_type?: string } }>(
			`/open-apis/wiki/v2/spaces/get_node?${query.toString()}`,
			{ method: 'GET' },
		);
		if (!data?.node?.obj_token || data.node.obj_type !== 'docx') {
			throw new Error(`知识库节点 ${nodeToken} 不是有效的飞书云文档（docx）`);
		}
		return data.node.obj_token;
	}

	async getDocRevision(docId: string): Promise<number | undefined> {
		const data = await this.requestJson<{ document?: { revision_id?: number } }>(
			`/open-apis/docx/v1/documents/${encodeURIComponent(docId)}`,
			{ method: 'GET' },
		);
		const rev = data?.document?.revision_id;
		return typeof rev === 'number' && Number.isInteger(rev) ? rev : undefined;
	}

	async listAllDocxBlocks(docId: string): Promise<RawDocxBlock[]> {
		const blocks: RawDocxBlock[] = [];
		let pageToken: string | undefined;
		for (;;) {
			const query = new URLSearchParams({ page_size: '500' });
			if (pageToken) query.set('page_token', pageToken);
			const data = await this.requestJson<{
				items?: RawDocxBlock[];
				has_more?: boolean;
				page_token?: string;
			}>(`/open-apis/docx/v1/documents/${encodeURIComponent(docId)}/blocks?${query.toString()}`, {
				method: 'GET',
			});
			if (Array.isArray(data?.items)) {
				blocks.push(...data.items);
			}
			if (data?.has_more) {
				if (!data.page_token || data.page_token === pageToken) {
					throw new Error(`飞书文档块分页返回 has_more=true 但缺少有效 page_token（docId=${docId}）`);
				}
				pageToken = data.page_token;
				continue;
			}
			break;
		}
		return blocks;
	}

	/** Ordered top-level block IDs of the document page, used to anchor safe prefix/tail deletion. */
	async listDocxTopLevelChildIds(docId: string): Promise<string[]> {
		const blocks = await this.listAllDocxBlocks(docId);
		const root = blocks.find((block) => block.block_type === 1 || block.block_id === docId);
		return Array.isArray(root?.children) ? root.children.filter((id): id is string => typeof id === 'string') : [];
	}

	async deleteDocxChildrenRange(docId: string, startIndex: number, endIndex: number): Promise<void> {
		if (endIndex <= startIndex) return;
		await this.requestJson(
			`/open-apis/docx/v1/documents/${encodeURIComponent(docId)}/blocks/${encodeURIComponent(docId)}/children/batch_delete`,
			{
				method: 'DELETE',
				body: { start_index: startIndex, end_index: endIndex },
			},
		);
	}

	async appendDocxDescendants(
		docId: string,
		childrenId: string[],
		descendants: Record<string, unknown>[],
	): Promise<Record<string, string>> {
		const byId = new Map<string, Record<string, unknown>>();
		for (const block of descendants) {
			const id = block['block_id'];
			if (typeof id === 'string') byId.set(id, block);
		}
		const batches: Array<{ childrenId: string[]; descendants: Record<string, unknown>[] }> = [];
		let currentChildren: string[] = [];
		let currentDescendants: Record<string, unknown>[] = [];
		for (const rootId of childrenId) {
			const subtree = collectSubtreeIds(rootId, byId);
			if (subtree.length > DESCENDANT_BATCH_LIMIT) {
				throw new Error(`单个文档块子树超过飞书单次写入上限（${DESCENDANT_BATCH_LIMIT} 块）`);
			}
			if (currentDescendants.length > 0 && currentDescendants.length + subtree.length > DESCENDANT_BATCH_LIMIT) {
				batches.push({ childrenId: currentChildren, descendants: currentDescendants });
				currentChildren = [];
				currentDescendants = [];
			}
			currentChildren.push(rootId);
			currentDescendants.push(...subtree);
		}
		if (currentChildren.length > 0) {
			batches.push({ childrenId: currentChildren, descendants: currentDescendants });
		}

		const idMap: Record<string, string> = {};
		for (let i = 0; i < batches.length; i++) {
			if (i > 0) {
				await this.sleep(DESCENDANT_PACE_MS);
			}
			const batch = batches[i]!;
			const data = await this.requestJson<{
				block_id_relations?: Array<{ temporary_block_id?: string; block_id?: string }>;
			}>(
				`/open-apis/docx/v1/documents/${encodeURIComponent(docId)}/blocks/${encodeURIComponent(docId)}/descendant`,
				{
					method: 'POST',
					body: {
						children_id: batch.childrenId,
						descendants: batch.descendants,
						index: -1,
					},
				},
			);
			for (const rel of data?.block_id_relations ?? []) {
				if (rel.temporary_block_id && rel.block_id) {
					idMap[rel.temporary_block_id] = rel.block_id;
				}
			}
		}
		return idMap;
	}

	private async uploadMedia(params: {
		fileName: string;
		parentType: 'docx_image' | 'bitable_image';
		parentNode: string;
		buffer: Buffer;
		mimeType: string;
	}): Promise<string> {
		if (params.buffer.byteLength > MAX_MEDIA_BYTES) {
			throw new Error(`图片 ${params.fileName} 超过飞书 20 MB 单文件上传上限`);
		}
		const token = await this.getTenantToken();
		const form = new FormData();
		form.set('file_name', params.fileName);
		form.set('parent_type', params.parentType);
		form.set('parent_node', params.parentNode);
		form.set('size', String(params.buffer.byteLength));
		form.set('file', new Blob([new Uint8Array(params.buffer)], { type: params.mimeType }), params.fileName);

		const response = await this.fetchImpl(`${FEISHU_ORIGIN}/open-apis/drive/v1/medias/upload_all`, {
			method: 'POST',
			headers: { authorization: `Bearer ${token}` },
			body: form,
			cache: 'no-store',
			redirect: 'error',
			signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
		});
		const parsed = feishuEnvelopeSchema.safeParse(await response.json().catch(() => null));
		if (!response.ok || !parsed.success || parsed.data.code !== 0) {
			const code = parsed.success ? parsed.data.code : -1;
			const msg = parsed.success ? (parsed.data.msg ?? 'unknown') : `HTTP ${response.status}`;
			throw new FeishuApiError(`飞书素材上传失败（code=${code}: ${msg}）`, code, response.status);
		}
		const fileToken = (parsed.data.data as { file_token?: string } | undefined)?.file_token;
		if (!fileToken) throw new Error('飞书素材上传成功但未返回 file_token');
		return fileToken;
	}

	async uploadDocxImageAndBind(
		docId: string,
		imageBlockId: string,
		fileName: string,
		buffer: Buffer,
		mimeType: string,
	): Promise<string> {
		const fileToken = await this.uploadMedia({
			fileName,
			parentType: 'docx_image',
			parentNode: imageBlockId,
			buffer,
			mimeType,
		});
		await this.requestJson(`/open-apis/docx/v1/documents/${encodeURIComponent(docId)}/blocks/batch_update`, {
			method: 'PATCH',
			body: {
				requests: [
					{
						block_id: imageBlockId,
						replace_image: { token: fileToken },
					},
				],
			},
		});
		return fileToken;
	}

	async uploadBitableCover(fileName: string, buffer: Buffer, mimeType: string): Promise<string> {
		return this.uploadMedia({
			fileName,
			parentType: 'bitable_image',
			parentNode: this.config.baseToken,
			buffer,
			mimeType,
		});
	}

	async downloadMedia(fileToken: string): Promise<{ buffer: Buffer; contentType: string }> {
		return this.withTransientRetry(async () => {
			const token = await this.getTenantToken();
			const response = await this.fetchImpl(
				`${FEISHU_ORIGIN}/open-apis/drive/v1/medias/${encodeURIComponent(fileToken)}/download`,
				{
					method: 'GET',
					headers: { authorization: `Bearer ${token}` },
					cache: 'no-store',
					redirect: 'error',
					signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
				},
			);
			if (!response.ok) {
				throw new FeishuApiError(
					`飞书素材下载失败（token=${fileToken}, HTTP ${response.status}）`,
					-1,
					response.status,
				);
			}
			const declaredLength = Number(response.headers.get('content-length') ?? '0');
			if (Number.isFinite(declaredLength) && declaredLength > MAX_MEDIA_BYTES) {
				await response.body?.cancel();
				throw new MediaSizeLimitError(`飞书图片超过 20 MB 上限（token=${fileToken}）`);
			}
			const contentType = response.headers.get('content-type') ?? 'application/octet-stream';
			if (!response.body) {
				const buf = Buffer.from(await response.arrayBuffer());
				if (buf.byteLength > MAX_MEDIA_BYTES) {
					throw new MediaSizeLimitError(`飞书图片超过 20 MB 上限（token=${fileToken}）`);
				}
				return { buffer: buf, contentType };
			}
			const reader = response.body.getReader();
			const chunks: Uint8Array[] = [];
			let total = 0;
			try {
				for (;;) {
					const { done, value } = await reader.read();
					if (done) break;
					if (!value) continue;
					total += value.byteLength;
					if (total > MAX_MEDIA_BYTES) {
						await reader.cancel();
						throw new MediaSizeLimitError(`飞书图片超过 20 MB 上限（token=${fileToken}）`);
					}
					chunks.push(value);
				}
			} finally {
				reader.releaseLock();
			}
			return { buffer: Buffer.concat(chunks, total), contentType };
		}, true);
	}

	async sendGroupAlert(chatId: string, text: string): Promise<void> {
		await this.requestJson('/open-apis/im/v1/messages?receive_id_type=chat_id', {
			method: 'POST',
			body: {
				receive_id: chatId,
				msg_type: 'text',
				content: JSON.stringify({ text }),
			},
		});
	}
}
