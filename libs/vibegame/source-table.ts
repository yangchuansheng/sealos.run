import { z } from 'zod';
import { parseSocialLinks, textOf } from '../showcase/sync-plan.ts';
import { VIBEGAME_CATEGORIES, type VibegameCategory, type VibegameControl, type VibegameHighlight } from './types.ts';

export const VIBEGAME_FIELDS = {
	review: '审核状态',
	listed: '上架',
	name: '游戏名称',
	subtitle: '游戏副标题',
	summary: '一句话简介',
	about: '详细介绍',
	highlights: '玩法亮点',
	cover: '封面图',
	video: '实机视频',
	url: '游戏在线链接',
	author: '创作者昵称',
	authorRole: '创作者身份',
	category: '游戏分类',
	tags: '标签',
	aiTools: 'AI 工具',
	controlsHint: '操作说明',
	controls: '操作按键',
	platforms: '平台提示',
	creatorNote: '创作者的话',
	awardBadge: '官方徽章',
	socialLinks: '社媒链接',
	sortWeight: '排序权重',
} as const;

export type VibegameFeishuConfig = { appId: string; appSecret: string; baseToken: string; tableId: string };
export type FeishuRecord = { record_id: string; fields: Record<string, unknown> };
export type VibegameAttachment = { token: string; name: string; size?: number };
export type VibegameSourceRow = {
	id: string;
	name: string;
	subtitle: string;
	summary: string;
	url: string;
	author: string;
	authorRole: string;
	category: VibegameCategory;
	tags: string[];
	aiTools: string[];
	controlsHint: string;
	controls: VibegameControl[];
	aboutParagraphs: string[];
	highlights: VibegameHighlight[];
	creatorNote: string;
	platforms: string[];
	awardBadge: string;
	socialLinks: string[];
	sortWeight: number;
	cover: VibegameAttachment;
	gallery: VibegameAttachment[];
	video?: VibegameAttachment;
};
export type ParsedVibegameRecord =
	| { id: string; listed: false }
	| { id: string; listed: true; row: VibegameSourceRow }
	| { id: string; listed: true; name: string; problem: string };

export type SourceTableErrorReason = 'missing_columns' | 'invalid_response' | 'revision_changed' | 'incomplete_page';

export class SourceTableError extends Error {
	readonly reason: SourceTableErrorReason;

	constructor(reason: SourceTableErrorReason, message: string) {
		super(message);
		this.name = 'SourceTableError';
		this.reason = reason;
	}
}

const API = 'https://open.feishu.cn/open-apis';
const TIMEOUT_MS = 20_000;
const fieldPage = z.object({
	fields: z.array(z.object({ id: z.string().min(1), name: z.string().min(1) })),
	total: z.number().int().nonnegative(),
});
const recordPage = z.object({
	fields: z.array(z.string()),
	field_id_list: z.array(z.string()),
	record_id_list: z.array(z.string().min(1)),
	data: z.array(z.array(z.unknown())),
	has_more: z.boolean(),
	rev: z.number().int(),
});
const publicNames = new Set<string>(Object.values(VIBEGAME_FIELDS));
const requiredNames = [
	VIBEGAME_FIELDS.review,
	VIBEGAME_FIELDS.listed,
	VIBEGAME_FIELDS.name,
	VIBEGAME_FIELDS.summary,
	VIBEGAME_FIELDS.cover,
	VIBEGAME_FIELDS.url,
	VIBEGAME_FIELDS.author,
];

type GetPage = (resource: 'fields' | 'records', query: URLSearchParams) => Promise<unknown>;
const pageQuery = (offset: number) => new URLSearchParams({ offset: String(offset), limit: '200' });

export async function callVibegameApi(path: string, init: RequestInit): Promise<Record<string, unknown>> {
	const response = await fetch(`${API}${path}`, {
		...init,
		cache: 'no-store',
		redirect: 'error',
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	const body: unknown = await response.json();
	if (!response.ok || !body || typeof body !== 'object' || !('code' in body) || body.code !== 0) {
		const code = body && typeof body === 'object' && 'code' in body ? body.code : 'unknown';
		throw new Error(`飞书请求失败（HTTP ${response.status}，code ${code}）`);
	}
	return body as Record<string, unknown>;
}

export async function getVibegameTenantToken(config: VibegameFeishuConfig): Promise<string> {
	const body = await callVibegameApi('/auth/v3/tenant_access_token/internal', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ app_id: config.appId, app_secret: config.appSecret }),
	});
	const token = body['tenant_access_token'];
	if (typeof token !== 'string' || !token) throw new Error('飞书未返回应用令牌');
	return token;
}

export async function readVibegameRecords(config: VibegameFeishuConfig): Promise<FeishuRecord[]> {
	const token = await getVibegameTenantToken(config);
	const table = `/base/v3/bases/${encodeURIComponent(config.baseToken)}/tables/${encodeURIComponent(config.tableId)}`;
	return readSourceTable(async (resource, query) => {
		const body = await callVibegameApi(`${table}/${resource}?${query}`, {
			headers: { authorization: `Bearer ${token}` },
		});
		return body['data'];
	});
}

async function publicColumns(get: GetPage): Promise<Map<string, string>> {
	const columns = new Map<string, string>();
	const names = new Set<string>();
	let total: number | undefined;
	for (;;) {
		const page = parseSchema(fieldPage, await get('fields', pageQuery(columns.size)));
		if (total !== undefined && total !== page.total) {
			throw new SourceTableError('invalid_response', '飞书字段在分页读取时发生变化');
		}
		total = page.total;
		for (const { id, name } of page.fields) {
			const redacted = name === '无权限访问字段';
			if (columns.has(id) || (!redacted && names.has(name))) {
				throw new SourceTableError('invalid_response', '飞书返回的字段重复');
			}
			columns.set(id, name);
			if (!redacted) names.add(name);
		}
		if (columns.size === total) break;
		if (columns.size > total || !page.fields.length) {
			throw new SourceTableError('incomplete_page', '飞书字段分页不完整');
		}
	}
	const missing = requiredNames.filter((name) => !names.has(name));
	if (missing.length) throw new SourceTableError('missing_columns', `飞书缺少必需列 ${missing.join('、')}`);
	return new Map([...columns].filter(([, name]) => publicNames.has(name)));
}

async function readSourceTable(get: GetPage): Promise<FeishuRecord[]> {
	const columns = await publicColumns(get);
	const records = new Map<string, FeishuRecord>();
	let revision: number | undefined;
	for (;;) {
		const query = pageQuery(records.size);
		for (const id of columns.keys()) query.append('field_id', id);
		const page = parseSchema(recordPage, await get('records', query));
		const ids = page.field_id_list;
		if (
			ids.length !== columns.size ||
			new Set(ids).size !== columns.size ||
			page.fields.length !== ids.length ||
			ids.some((id, index) => columns.get(id) !== page.fields[index])
		) {
			throw new SourceTableError('invalid_response', '飞书返回的列与请求不一致');
		}
		if (revision !== undefined && revision !== page.rev) {
			throw new SourceTableError('revision_changed', '飞书表格在分页读取时发生变化');
		}
		revision = page.rev;
		if (page.record_id_list.length !== page.data.length || (page.has_more && !page.data.length)) {
			throw new SourceTableError('incomplete_page', '飞书记录分页不完整');
		}
		for (const [index, cells] of page.data.entries()) {
			const id = page.record_id_list[index];
			if (!id || records.has(id) || cells.length !== ids.length) {
				throw new SourceTableError('invalid_response', '飞书返回重复记录或不完整的行');
			}
			records.set(id, {
				record_id: id,
				fields: Object.fromEntries(page.fields.map((name, cellIndex) => [name, cells[cellIndex]])),
			});
		}
		if (!page.has_more) return Array.from(records.values());
	}
}

function parseSchema<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
	const result = schema.safeParse(value);
	if (!result.success) throw new SourceTableError('invalid_response', '飞书返回格式无效');
	return result.data;
}

export function parseVibegameRecord({ record_id: id, fields }: FeishuRecord): ParsedVibegameRecord {
	if (fields[VIBEGAME_FIELDS.listed] !== true || safeText(fields[VIBEGAME_FIELDS.review]) !== '审核通过') {
		return { id, listed: false };
	}

	const name = safeText(fields[VIBEGAME_FIELDS.name]);
	const summary = safeText(fields[VIBEGAME_FIELDS.summary]);
	const author = safeText(fields[VIBEGAME_FIELDS.author]);
	const url = parseHttpsUrl(safeText(fields[VIBEGAME_FIELDS.url]));
	const images = parseAttachments(fields[VIBEGAME_FIELDS.cover]);
	const cover = images[0];
	const missing = [
		!name && VIBEGAME_FIELDS.name,
		!summary && VIBEGAME_FIELDS.summary,
		!author && VIBEGAME_FIELDS.author,
		!url && VIBEGAME_FIELDS.url,
		images.length === 0 && VIBEGAME_FIELDS.cover,
	].filter(Boolean);
	if (!url || !cover || missing.length > 0) {
		return { id, listed: true, name, problem: `缺少或无效：${missing.join('、')}` };
	}

	const weightText = safeText(fields[VIBEGAME_FIELDS.sortWeight]);
	const sortWeight = weightText === '' ? 0 : Number(weightText);
	if (!Number.isInteger(sortWeight) || sortWeight < -2147483648 || sortWeight > 2147483647) {
		return {
			id,
			listed: true,
			name,
			problem: `${VIBEGAME_FIELDS.sortWeight}须为 -2147483648 至 2147483647 的整数`,
		};
	}

	const video = parseAttachments(fields[VIBEGAME_FIELDS.video])[0];
	return {
		id,
		listed: true,
		row: {
			id,
			name,
			subtitle: safeText(fields[VIBEGAME_FIELDS.subtitle]),
			summary,
			url,
			author,
			authorRole: safeText(fields[VIBEGAME_FIELDS.authorRole]),
			category: normalizeCategory(safeText(fields[VIBEGAME_FIELDS.category])),
			tags: stringListOf(fields[VIBEGAME_FIELDS.tags]),
			aiTools: stringListOf(fields[VIBEGAME_FIELDS.aiTools]),
			controlsHint: safeText(fields[VIBEGAME_FIELDS.controlsHint]),
			controls: parseKeyValueLines(safeText(fields[VIBEGAME_FIELDS.controls])).map(({ title, detail }) => ({
				keys: title,
				action: detail,
			})),
			aboutParagraphs: parseAboutParagraphs(safeText(fields[VIBEGAME_FIELDS.about])),
			highlights: parseKeyValueLines(safeText(fields[VIBEGAME_FIELDS.highlights])),
			creatorNote: safeText(fields[VIBEGAME_FIELDS.creatorNote]),
			platforms: stringListOf(fields[VIBEGAME_FIELDS.platforms]),
			awardBadge: safeText(fields[VIBEGAME_FIELDS.awardBadge]),
			socialLinks: parseSocialLinks(safeText(fields[VIBEGAME_FIELDS.socialLinks])),
			sortWeight,
			cover,
			gallery: images.slice(1),
			video,
		},
	};
}

function safeText(value: unknown): string {
	try {
		return textOf(value);
	} catch {
		return '';
	}
}

function parseHttpsUrl(text: string): string | null {
	const target = /^\[[^\]]*\]\((\S+)\)$/.exec(text)?.[1] ?? text;
	try {
		const url = new URL(target);
		if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) return null;
		return url.href;
	} catch {
		return null;
	}
}

function parseAttachments(value: unknown): VibegameAttachment[] {
	if (!Array.isArray(value)) return [];
	const files = new Map<string, VibegameAttachment>();
	for (const file of value) {
		if (!file || typeof file !== 'object') continue;
		const entry = file as Record<string, unknown>;
		if (typeof entry['file_token'] !== 'string' || !entry['file_token']) continue;
		const token = entry['file_token'];
		const rawName = entry['file_name'] ?? entry['name'];
		const name = typeof rawName === 'string' ? rawName : '';
		const size = typeof entry['size'] === 'number' && Number.isFinite(entry['size']) ? entry['size'] : undefined;
		files.set(token, { token, name, size });
	}
	return Array.from(files.values());
}

function stringListOf(value: unknown): string[] {
	const values = Array.isArray(value) ? value : [value];
	const strings = values.flatMap((entry) => {
		if (typeof entry === 'string') return entry.split(/[,，、;；\n]+/);
		if (!entry || typeof entry !== 'object') return [];
		const option = entry as Record<string, unknown>;
		for (const key of ['name', 'text', 'value', 'label']) {
			if (typeof option[key] === 'string') return option[key].split(/[,，、;；\n]+/);
		}
		return [];
	});
	return [...new Set(strings.map((item) => item.trim()).filter(Boolean))];
}

function parseKeyValueLines(text: string): VibegameHighlight[] {
	return text
		.split(/\r?\n/)
		.map((line) => {
			const delimiter = line.search(/[｜|]/);
			if (delimiter === -1) return { title: line.trim(), detail: '' };
			return { title: line.slice(0, delimiter).trim(), detail: line.slice(delimiter + 1).trim() };
		})
		.filter((line) => line.title);
}

function parseAboutParagraphs(text: string): string[] {
	return text
		.split(/\r?\n[ \t]*\r?\n/)
		.map((paragraph) => paragraph.trim())
		.filter(Boolean);
}

function normalizeCategory(value: string): VibegameCategory {
	return VIBEGAME_CATEGORIES.includes(value as VibegameCategory) ? (value as VibegameCategory) : '其他';
}
