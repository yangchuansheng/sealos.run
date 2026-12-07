import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SPOKE_ARTICLES } from './deepseek-harness.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith('@/')) {
			const basePath = path.join(repoRoot, specifier.slice(2));
			for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`, path.join(basePath, 'index.ts')]) {
				if (existsSync(candidate)) {
					return nextResolve(pathToFileURL(candidate).href, context);
				}
			}
		}
		if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
			const basePath = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
			for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`, path.join(basePath, 'index.ts')]) {
				if (existsSync(candidate)) {
					return nextResolve(pathToFileURL(candidate).href, context);
				}
			}
		}
		return nextResolve(specifier, context);
	},
});

test('buildLlmsTxt supports 0-arg compatibility and enriches output with live blog posts and accurate template count', async () => {
	const { buildLlmsTxt } = await import('./llms.ts');

	const staticText = buildLlmsTxt();
	assert.ok(staticText.includes('https://sealos.cn/blog'));
	assert.ok(staticText.includes('https://sealos.cn/blog/rss.xml'));
	assert.equal(staticText.includes('1000+'), false, 'llms.txt should not claim unverified 1000+ template count');
	assert.equal(staticText.includes('数百款'), false, 'llms.txt must not silently fall back to an unverified count');
	assert.ok(staticText.includes('收录开源应用模板'));

	const spoke = SPOKE_ARTICLES[0];
	assert.ok(spoke, 'SPOKE_ARTICLES should contain at least one article');
	const dynamicText = buildLlmsTxt({
		appStoreCount: 326,
		recentPosts: [
			{
				title: spoke.seoTitle,
				url: spoke.url,
				description: 'Duplicate of spoke',
				date: '2026-12-07',
			},
			...Array.from({ length: 30 }, (_, index) => ({
				title: `实战指南 #${index + 1}`,
				url: `/blog/guide-${index + 1}`,
				description: `摘要 ${index + 1}`,
				date: '2026-12-06',
			})),
		],
	});

	assert.ok(dynamicText.includes('收录 326 款开源应用模板'));
	assert.ok(dynamicText.includes('## 最新技术博客与实战文章'));
	assert.ok(dynamicText.includes('https://sealos.cn/blog/guide-1'));
	assert.ok(dynamicText.includes('https://sealos.cn/blog/guide-25'));
	assert.equal(dynamicText.includes('https://sealos.cn/blog/guide-26'), false, 'should cap recent blog list at 25');
	assert.equal(
		dynamicText.split(`https://sealos.cn${spoke.url}`).length - 1,
		1,
		'spoke article should not be duplicated in recent posts section',
	);

	const sanitizedText = buildLlmsTxt({
		appStoreCount: 346,
		recentPosts: [
			{
				title: '部署 [OpenClaw]\n## 注入标题',
				url: '/blog/markdown-escape-test',
				description: '第一行\n- 伪造列表项',
				date: '2026-12-07\n',
			},
		],
	});
	assert.ok(
		sanitizedText.includes(
			'- [部署 \\[OpenClaw\\] ## 注入标题](https://sealos.cn/blog/markdown-escape-test)（2026-12-07）: 第一行 - 伪造列表项',
		),
		'CMS title/description/date must be escaped and collapsed onto one Markdown list line',
	);
	assert.equal(sanitizedText.includes('\n## 注入标题'), false, 'CMS newline must not inject a new heading');
	assert.equal(sanitizedText.includes('\n- 伪造列表项'), false, 'CMS newline must not inject a new list item');
});
