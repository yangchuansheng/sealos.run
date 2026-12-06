import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { parseDocxBlocksToNodes } from '../libs/blog/docx-to-nodes.ts';
import type { RawDocxBlock } from '../libs/blog/feishu-client.ts';
import { compileMarkdownToDocx } from '../libs/blog/markdown-to-docx.ts';
import { BLOG_SLUG_PATTERN, blogBodyNodeSchema, resolveKnownBlogCategory } from '../libs/blog/schema.ts';
import { SPOKE_ARTICLES } from '../libs/seo/deepseek-harness.ts';
import { loadLegacyZhBlogPosts } from './migrate-blog-mdx-to-feishu.ts';

test('loads all 11 Chinese MDX blog posts, preserves all 5 spoke slugs, views, FAQs, and round-trips cleanly through Docx compiler & parser', () => {
	const posts = loadLegacyZhBlogPosts(path.resolve('content/blog'));
	assert.equal(posts.length, 11);

	const slugs = new Set(posts.map((p) => p.slug));
	for (const spoke of SPOKE_ARTICLES) {
		assert.ok(slugs.has(spoke.slug), `Missing spoke article slug: ${spoke.slug}`);
	}

	let postsWithFaqs = 0;
	let postsWithViews = 0;

	for (const post of posts) {
		assert.match(post.slug, BLOG_SLUG_PATTERN);
		assert.ok(!post.slug.endsWith('.zh') && !post.slug.endsWith('.en'));
		assert.ok(resolveKnownBlogCategory(post.category), `Unknown category for ${post.slug}: ${post.category}`);
		assert.ok(post.title.length > 0 && post.title.length <= 120, `Invalid title for ${post.slug}`);
		assert.ok(
			post.description.length > 0 && post.description.length <= 300,
			`Invalid description for ${post.slug}`,
		);
		assert.match(post.date, /^\d{4}-\d{2}-\d{2}$/, `Invalid date for ${post.slug}: ${post.date}`);
		assert.equal(typeof post.views, 'number');
		if (post.views > 0) postsWithViews += 1;
		if (post.faqs.length > 0) postsWithFaqs += 1;

		const compiled = compileMarkdownToDocx(post.body);
		assert.ok(compiled.childrenId.length > 0, `Empty compiled Docx for ${post.slug}`);

		// Verify full round-trip: Markdown -> Feishu Docx blocks -> BlogBodyNode[] -> Zod schema
		const simulatedBlocks: RawDocxBlock[] = [
			{ block_id: 'page_root', block_type: 1, children: compiled.childrenId },
			...(compiled.descendants as unknown as RawDocxBlock[]),
		];
		const { nodes, plainText } = parseDocxBlocksToNodes(simulatedBlocks, new Map());
		assert.ok(nodes.length > 0, `Empty parsed nodes for ${post.slug}`);
		assert.ok(plainText.trim().length > 0, `Empty plainText for ${post.slug}`);
		for (const node of nodes) {
			const parsed = blogBodyNodeSchema.safeParse(node);
			assert.equal(
				parsed.success,
				true,
				`Schema validation failed on ${post.slug}: ${parsed.success ? '' : parsed.error.message}`,
			);
		}

		if (post.slug === 'kubernetes-cluster-management') {
			const diagList = nodes.find(
				(node) =>
					node.type === 'list' &&
					node.ordered &&
					node.items.some((item) => item.spans.some((s) => s.text.includes('Pod 无法启动'))),
			);
			assert.ok(diagList && diagList.type === 'list', 'expected ordered diagnostic list in k8s post');
			assert.equal(diagList.items.length, 3, 'k8s diagnostic ordered list must keep all 3 steps together');
			for (const item of diagList.items) {
				const codeChild = item.children?.find((child) => child.type === 'code');
				assert.ok(
					codeChild && codeChild.type === 'code',
					'each k8s diagnostic step must keep its nested code block',
				);
				assert.equal(
					codeChild.code.startsWith(' '),
					false,
					'nested code block must not retain list indentation',
				);
			}
		}
	}

	assert.equal(postsWithViews, 11, 'All 11 legacy posts should retain their non-zero views baseline');
	assert.ok(postsWithFaqs >= 5, 'All 5 DeepSeek Harness spoke articles should retain their FAQs');
});
