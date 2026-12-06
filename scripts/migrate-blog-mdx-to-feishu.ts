import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { buildWikiReviewUrl } from '../libs/blog/draft-helpers.ts';
import { FeishuBlogClient, readBlogFeishuConfig } from '../libs/blog/feishu-client.ts';
import { compileMarkdownToDocx } from '../libs/blog/markdown-to-docx.ts';
import { extractBitableText } from '../libs/blog/reconcile.ts';
import {
	BLOG_SLUG_PATTERN,
	type BlogFaqItem,
	blogFaqListSchema,
	DEFAULT_BLOG_AUTHOR,
	resolveKnownBlogCategory,
} from '../libs/blog/schema.ts';

export type LegacyBlogPost = {
	slug: string;
	sourceFile: string;
	title: string;
	description: string;
	date: string;
	author: string;
	category: string;
	categorySlug: string;
	tags: string[];
	readingTime?: number;
	views: number;
	featured: boolean;
	thumbnailPath?: string;
	faqs: BlogFaqItem[];
	body: string;
};

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

function normalizeDateYmd(value: unknown, filePath: string): string {
	if (value instanceof Date && !Number.isNaN(value.getTime())) {
		return value.toISOString().slice(0, 10);
	}
	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
			return trimmed;
		}
		const parsed = new Date(trimmed);
		if (!Number.isNaN(parsed.getTime())) {
			return parsed.toISOString().slice(0, 10);
		}
	}
	throw new Error(`无效的发布日期（${filePath}）：${String(value)}`);
}

function asRecord(value: unknown, filePath: string): Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw new Error(`Frontmatter 必须为 YAML 对象（${filePath}）`);
	}
	return value as Record<string, unknown>;
}

export function loadLegacyZhBlogPosts(contentDir: string): LegacyBlogPost[] {
	const entries = fs
		.readdirSync(contentDir)
		.filter((name) => name.endsWith('.zh.mdx'))
		.sort((a, b) => a.localeCompare(b));

	const posts: LegacyBlogPost[] = [];
	const seenSlugs = new Set<string>();

	for (const fileName of entries) {
		const filePath = path.join(contentDir, fileName);
		const slug = fileName.slice(0, -'.zh.mdx'.length);
		if (!BLOG_SLUG_PATTERN.test(slug)) {
			throw new Error(`文件名推导出的 Slug 非法（${filePath}）：${slug}`);
		}
		if (seenSlugs.has(slug)) {
			throw new Error(`检测到重复 Slug：${slug}`);
		}
		seenSlugs.add(slug);

		const raw = fs.readFileSync(filePath, 'utf8');
		const match = raw.match(FRONTMATTER_PATTERN);
		if (!match) {
			throw new Error(`缺少合法的 YAML Frontmatter（${filePath}）`);
		}

		const frontmatter = asRecord(yaml.load(match[1] ?? ''), filePath);
		const body = (match[2] ?? '').trim();
		if (!body) {
			throw new Error(`正文内容为空（${filePath}）`);
		}

		const title = typeof frontmatter['title'] === 'string' ? frontmatter['title'].trim() : '';
		if (!title || title.length > 120) {
			throw new Error(`标题缺失或超长（${filePath}）`);
		}

		const description = typeof frontmatter['description'] === 'string' ? frontmatter['description'].trim() : '';
		if (!description || description.length > 300) {
			throw new Error(`摘要缺失或超长（${filePath}）`);
		}

		const categoryRaw = typeof frontmatter['category'] === 'string' ? frontmatter['category'].trim() : '';
		const resolvedCategory = resolveKnownBlogCategory(categoryRaw);
		if (!resolvedCategory) {
			throw new Error(`未知分类「${categoryRaw}」（${filePath}）`);
		}

		const date = normalizeDateYmd(frontmatter['date'], filePath);
		const author =
			typeof frontmatter['author'] === 'string' && frontmatter['author'].trim()
				? frontmatter['author'].trim()
				: DEFAULT_BLOG_AUTHOR;
		const tags = Array.isArray(frontmatter['tags'])
			? frontmatter['tags']
					.filter((tag): tag is string => typeof tag === 'string')
					.map((tag) => tag.trim())
					.filter(Boolean)
			: [];

		const rawReadingTime = frontmatter['readingTime'];
		const readingTime =
			typeof rawReadingTime === 'number' && Number.isFinite(rawReadingTime) && rawReadingTime >= 1
				? Math.round(rawReadingTime)
				: undefined;

		const rawViews = frontmatter['views'];
		const views =
			typeof rawViews === 'number' && Number.isFinite(rawViews) && rawViews >= 0 ? Math.floor(rawViews) : 0;

		const featured = frontmatter['featured'] === true;

		let faqs: BlogFaqItem[] = [];
		if (frontmatter['faqs'] !== undefined) {
			const parsedFaqs = blogFaqListSchema.safeParse(frontmatter['faqs']);
			if (!parsedFaqs.success) {
				throw new Error(`FAQ 格式非法（${filePath}）：${parsedFaqs.error.message}`);
			}
			faqs = parsedFaqs.data;
		}

		const rawThumb = typeof frontmatter['thumbnail'] === 'string' ? frontmatter['thumbnail'].trim() : '';
		const thumbnailPath = rawThumb || undefined;

		posts.push({
			slug,
			sourceFile: filePath,
			title,
			description,
			date,
			author,
			category: resolvedCategory.canonicalName,
			categorySlug: resolvedCategory.slug,
			tags,
			...(readingTime !== undefined ? { readingTime } : {}),
			views,
			featured,
			...(thumbnailPath ? { thumbnailPath } : {}),
			faqs,
			body,
		});
	}

	return posts;
}

function guessImageMime(filePath: string): string {
	const ext = path.extname(filePath).toLowerCase();
	if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
	if (ext === '.webp') return 'image/webp';
	return 'image/png';
}

function resolveLocalThumbnailFile(thumbnailPath: string, sourceFile: string): string | null {
	if (/^https?:\/\//i.test(thumbnailPath)) return null;
	if (thumbnailPath.startsWith('/')) {
		const fromPublic = path.resolve('public', thumbnailPath.slice(1));
		return fs.existsSync(fromPublic) ? fromPublic : null;
	}
	const relative = path.resolve(path.dirname(sourceFile), thumbnailPath);
	return fs.existsSync(relative) ? relative : null;
}

async function runCli(): Promise<void> {
	const args = process.argv.slice(2);
	const apply = args.includes('--apply');
	const dirArg = args.find((arg) => arg.startsWith('--dir='));
	const contentDir = path.resolve(dirArg ? dirArg.slice('--dir='.length) : 'content/blog');

	const posts = loadLegacyZhBlogPosts(contentDir);
	const compiledBySlug = new Map(posts.map((post) => [post.slug, compileMarkdownToDocx(post.body)]));

	if (!apply) {
		console.log(`[dry-run] Validated and compiled ${posts.length} Chinese blog posts from ${contentDir}:`);
		for (const post of posts) {
			const compiled = compiledBySlug.get(post.slug);
			const topBlocks = compiled?.childrenId.length ?? 0;
			const totalBlocks = compiled?.descendants.length ?? 0;
			console.log(
				`  OK  ${post.slug} | ${post.date} | ${post.category} | views=${post.views} | faqs=${post.faqs.length} | blocks=${topBlocks}/${totalBlocks}`,
			);
		}
		console.log('[dry-run] Pass --apply to import these posts into Feishu Wiki + Bitable (status=待审核).');
		return;
	}

	const feishuConfig = readBlogFeishuConfig();
	if ('missing' in feishuConfig) {
		throw new Error(`缺少必需的飞书环境变量：${feishuConfig.missing.join(', ')}`);
	}
	const feishu = new FeishuBlogClient(feishuConfig);
	const existingRecords = await feishu.listAllBitableRecords();
	const existingSlugs = new Set(existingRecords.map((rec) => extractBitableText(rec.fields['Slug'])).filter(Boolean));

	let imported = 0;
	let skipped = 0;

	for (const post of posts) {
		if (existingSlugs.has(post.slug)) {
			console.log(`  SKIP (already exists) ${post.slug}`);
			skipped += 1;
			continue;
		}
		const compiled = compiledBySlug.get(post.slug);
		if (!compiled) {
			throw new Error(`Missing compiled payload for ${post.slug}`);
		}
		if (compiled.imagePlaceholders.length > 0) {
			throw new Error(`暂不支持迁移脚本自动上传正文占位图（${post.slug}）`);
		}

		const categoryNodeToken = await feishu.ensureCategoryWikiNode(post.category);
		const { nodeToken, docId } = await feishu.createWikiDocx(categoryNodeToken, post.title);
		await feishu.appendDocxDescendants(docId, compiled.childrenId, compiled.descendants);

		let coverToken: string | undefined;
		if (post.thumbnailPath) {
			const coverFile = resolveLocalThumbnailFile(post.thumbnailPath, post.sourceFile);
			if (coverFile) {
				const buffer = fs.readFileSync(coverFile);
				coverToken = await feishu.uploadBitableCover(
					path.basename(coverFile),
					buffer,
					guessImageMime(coverFile),
				);
			}
		}

		const reviewUrl = buildWikiReviewUrl(nodeToken);
		const fields: Record<string, unknown> = {
			标题: post.title,
			Slug: post.slug,
			分类: post.category,
			标签: post.tags,
			摘要: post.description,
			作者: post.author,
			发布日期: Date.parse(`${post.date}T00:00:00+08:00`),
			发布状态: '待审核',
			正文文档: { text: post.title, link: reviewUrl },
			Wiki节点Token: nodeToken,
			推荐置顶: post.featured,
			浏览量: post.views,
			提交人: 'migration-script',
		};
		if (post.readingTime !== undefined) {
			fields['阅读时长'] = post.readingTime;
		}
		if (post.faqs.length > 0) {
			fields['FAQ'] = JSON.stringify(post.faqs);
		}
		if (coverToken) {
			fields['封面'] = [{ file_token: coverToken }];
		}

		const recordId = await feishu.createBitableRecord(fields, 3);
		console.log(`  IMPORTED ${post.slug} -> recordId=${recordId} docId=${docId} reviewUrl=${reviewUrl}`);
		imported += 1;
	}

	console.log(`[apply] Done: imported=${imported}, skipped=${skipped}, total=${posts.length}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	runCli().catch((error) => {
		console.error('[migrate-blog] failed:', error instanceof Error ? error.message : error);
		process.exitCode = 1;
	});
}
