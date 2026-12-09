import { z } from 'zod';

/** Dedicated advisory lock ID for blog sync + views flush (distinct from showcase 7_301_533). */
export const BLOG_SYNC_LOCK_ID = 7_301_601;

export const BLOG_CATALOG_KEY = 'blog/catalog.json';
export const BLOG_POST_KEY = (slug: string) => `blog/posts/${encodeURIComponent(slug)}.json`;

export const BLOG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BLOG_DATE_YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Strict calendar validation for blog dates. Years are restricted to 1000-9999 so the accepted
 * value survives the full round trip: Intl-based Beijing formatting (`year: 'numeric'`) emits
 * UNPADDED years below 1000, which the catalog reader's 4-digit schema would reject and poison
 * the whole catalog.json.
 */
export function isValidCalendarDateYmd(value: string): boolean {
	const match = BLOG_DATE_YMD_PATTERN.exec(value);
	if (!match) return false;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	if (year < 1000) return false;
	if (month < 1 || month > 12 || day < 1 || day > 31) return false;
	// setUTCFullYear avoids Date.UTC's legacy 2-digit-year remapping (years 0-99 → 1900+).
	const utc = new Date(0);
	utc.setUTCFullYear(year, month - 1, day);
	return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export const blogDateYmdSchema = z.string().refine(isValidCalendarDateYmd, '必须为合法的 YYYY-MM-DD 公历日期');

export const BLOG_STATUSES = ['草稿', '待审核', '待发布', '已发布', '已下线', '发布失败'] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export const BLOG_DRAFT_ALLOWED_STATUSES = ['草稿', '待审核'] as const;
export type BlogDraftStatus = (typeof BLOG_DRAFT_ALLOWED_STATUSES)[number];

export const BLOG_CALLOUT_TYPES = ['info', 'warning', 'danger', 'success'] as const;
export type BlogCalloutType = (typeof BLOG_CALLOUT_TYPES)[number];

export const DEFAULT_BLOG_AUTHOR = 'Sealos 工程团队';

export const BLOG_CATEGORIES = [
	{ slug: 'ai-agent', canonicalName: 'AI 实战', aliases: ['ai-agent', 'ai-实战', 'ai-agent-实战'] },
	{ slug: 'kubernetes', canonicalName: 'Kubernetes 教程', aliases: ['kubernetes', 'kubernetes-教程'] },
	{ slug: 'docker', canonicalName: 'Docker 容器技术', aliases: ['docker', 'docker-容器技术'] },
	{ slug: 'devops', canonicalName: 'DevOps 实践', aliases: ['devops', 'devops-实践'] },
	{ slug: 'microservices', canonicalName: '微服务架构', aliases: ['microservices', '微服务架构'] },
	{ slug: 'databases', canonicalName: '数据库管理', aliases: ['databases', '数据库管理'] },
	{ slug: 'monitoring', canonicalName: '监控告警', aliases: ['monitoring', '监控告警'] },
	{ slug: 'security', canonicalName: '安全加固', aliases: ['security', '安全加固'] },
	{ slug: 'performance', canonicalName: '性能优化', aliases: ['performance', '性能优化'] },
	{ slug: 'troubleshooting', canonicalName: '故障排查', aliases: ['troubleshooting', '故障排查'] },
] as const satisfies ReadonlyArray<{
	slug: string;
	canonicalName: string;
	aliases: readonly string[];
}>;

function normalizeCategoryKey(input: string): string {
	return input
		.trim()
		.toLowerCase()
		.replace(/\s+/g, '-')
		.replace(/[^\w\-一-龥]+/g, '')
		.replace(/--+/g, '-')
		.replace(/^-+/, '')
		.replace(/-+$/, '');
}

const CATEGORY_LOOKUP = new Map<string, { slug: string; canonicalName: string }>(
	BLOG_CATEGORIES.flatMap((category) => {
		const target = { slug: category.slug, canonicalName: category.canonicalName };
		const keys = new Set([
			normalizeCategoryKey(category.slug),
			normalizeCategoryKey(category.canonicalName),
			...category.aliases.map((alias) => normalizeCategoryKey(alias)),
		]);
		return Array.from(keys, (key) => [key, target] as const);
	}),
);

export function resolveKnownBlogCategory(input: string): { slug: string; canonicalName: string } | null {
	const key = normalizeCategoryKey(input);
	if (!key) return null;
	return CATEGORY_LOOKUP.get(key) ?? null;
}

export const blogFaqItemSchema = z.object({
	question: z.string().trim().min(1),
	answer: z.string().trim().min(1),
});
export const blogFaqListSchema = z.array(blogFaqItemSchema);
export type BlogFaqItem = z.infer<typeof blogFaqItemSchema>;

export const blogInlineSpanSchema = z.object({
	text: z.string(),
	bold: z.boolean().optional(),
	italic: z.boolean().optional(),
	strikethrough: z.boolean().optional(),
	code: z.boolean().optional(),
	href: z.string().min(1).optional(),
	external: z.boolean().optional(),
});
export type BlogInlineSpan = z.infer<typeof blogInlineSpanSchema>;

export type BlogListItem = {
	spans: BlogInlineSpan[];
	children?: BlogBodyNode[];
};

export type BlogTableRow = {
	cells: BlogBodyNode[][];
};

export type BlogBodyNode =
	| { type: 'heading'; level: 2 | 3 | 4 | 5 | 6; id: string; spans: BlogInlineSpan[] }
	| { type: 'paragraph'; spans: BlogInlineSpan[] }
	| { type: 'list'; ordered: boolean; items: BlogListItem[] }
	| { type: 'code'; language: string; code: string }
	| { type: 'quote'; children: BlogBodyNode[] }
	| { type: 'callout'; calloutType: BlogCalloutType; title?: string; children: BlogBodyNode[] }
	| { type: 'divider' }
	| { type: 'image'; url: string; width: number; height: number; alt: string }
	| { type: 'table'; hasHeaderRow: boolean; rows: BlogTableRow[] };

export const blogBodyNodeSchema: z.ZodType<BlogBodyNode> = z.lazy(() =>
	z.discriminatedUnion('type', [
		z.object({
			type: z.literal('heading'),
			level: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
			id: z.string().min(1),
			spans: z.array(blogInlineSpanSchema),
		}),
		z.object({
			type: z.literal('paragraph'),
			spans: z.array(blogInlineSpanSchema),
		}),
		z.object({
			type: z.literal('list'),
			ordered: z.boolean(),
			items: z.array(
				z.object({
					spans: z.array(blogInlineSpanSchema),
					children: z.array(blogBodyNodeSchema).optional(),
				}),
			),
		}),
		z.object({
			type: z.literal('code'),
			language: z.string(),
			code: z.string(),
		}),
		z.object({
			type: z.literal('quote'),
			children: z.array(blogBodyNodeSchema),
		}),
		z.object({
			type: z.literal('callout'),
			calloutType: z.enum(BLOG_CALLOUT_TYPES),
			title: z.string().optional(),
			children: z.array(blogBodyNodeSchema),
		}),
		z.object({
			type: z.literal('divider'),
		}),
		z.object({
			type: z.literal('image'),
			url: z.string().url(),
			width: z.number().int().positive(),
			height: z.number().int().positive(),
			alt: z.string(),
		}),
		z.object({
			type: z.literal('table'),
			hasHeaderRow: z.boolean(),
			rows: z.array(
				z.object({
					cells: z.array(z.array(blogBodyNodeSchema)),
				}),
			),
		}),
	]),
);

export const blogCatalogItemSchema = z.object({
	recordId: z.string().min(1),
	slug: z.string().regex(BLOG_SLUG_PATTERN),
	title: z.string().min(1).max(120),
	description: z.string().min(1).max(300),
	date: blogDateYmdSchema,
	author: z.string().min(1),
	category: z.string().min(1),
	categorySlug: z.string().min(1),
	tags: z.array(z.string()),
	readingTime: z.number().int().positive(),
	views: z.number().int().nonnegative(),
	thumbnail: z.string().url().optional(),
	featured: z.boolean(),
	url: z.string().startsWith('/blog/'),
});
export type BlogCatalogItem = z.infer<typeof blogCatalogItemSchema>;

export const blogCatalogSchema = z.object({
	version: z.literal(1),
	generatedAt: z.string().min(1),
	posts: z.array(blogCatalogItemSchema),
});
export type BlogCatalog = z.infer<typeof blogCatalogSchema>;

export const blogPostSnapshotSchema = z.object({
	version: z.literal(1),
	slug: z.string().regex(BLOG_SLUG_PATTERN),
	recordId: z.string().min(1),
	docId: z.string().min(1),
	docRevisionId: z.number().int().nonnegative().optional(),
	syncedAt: z.string().min(1),
	title: z.string().min(1).max(120),
	description: z.string().min(1).max(300),
	date: blogDateYmdSchema,
	author: z.string().min(1),
	category: z.string().min(1),
	categorySlug: z.string().min(1),
	tags: z.array(z.string()),
	readingTime: z.number().int().positive(),
	views: z.number().int().nonnegative(),
	thumbnail: z.string().url().optional(),
	featured: z.boolean(),
	faqs: blogFaqListSchema,
	assets: z.record(z.string(), z.string()),
	blocks: z.array(blogBodyNodeSchema),
});
export type BlogPostSnapshot = z.infer<typeof blogPostSnapshotSchema>;

export const blogDraftPayloadSchema = z.object({
	title: z.string().trim().min(1).max(120),
	slug: z.string().trim().regex(BLOG_SLUG_PATTERN),
	category: z.string().trim().min(1),
	tags: z.array(z.string().trim().min(1)).optional().default([]),
	description: z.string().trim().min(1).max(300),
	author: z.string().trim().min(1).optional().default(DEFAULT_BLOG_AUTHOR),
	date: blogDateYmdSchema.optional(),
	status: z.enum(BLOG_DRAFT_ALLOWED_STATUSES).optional().default('草稿'),
	featured: z.boolean().optional().default(false),
	faqs: blogFaqListSchema.optional().default([]),
	markdown: z.string().trim().min(1),
});
export type BlogDraftPayload = z.infer<typeof blogDraftPayloadSchema>;
