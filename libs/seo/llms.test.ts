import assert from 'node:assert/strict';
import test from 'node:test';
import { registerTsxTestHooks } from '../../scripts/register-tsx-hooks.ts';
import { SPOKE_ARTICLES } from './deepseek-harness.ts';

test('buildLlmsTxt full mode lists every post and every docs entry, while compact mode stays capped at 25 and advertises llms-full.txt', async (t) => {
	const tsxHooks = registerTsxTestHooks();
	t.after(() => tsxHooks.deregister());

	const { buildLlmsTxt } = await import('./llms.ts');

	const spoke = SPOKE_ARTICLES[0];
	assert.ok(spoke, 'SPOKE_ARTICLES should contain at least one article');

	const allPosts = [
		{
			title: spoke.seoTitle,
			url: spoke.url,
			description: 'Duplicate of curated spoke',
			date: '2026-12-20',
		},
		...Array.from({ length: 30 }, (_, index) => ({
			title: `全量文章 #${index + 1}`,
			url: `/blog/full-${index + 1}`,
			description: `全量摘要 ${index + 1}`,
			date: '2026-12-20',
		})),
	];
	const docs = [
		{
			title: '部署 [AstrBot] 指南\n## 注入标题',
			url: '/docs/ai/astrbot',
			description: '第一行\n- 伪造列表项',
		},
		{
			title: 'Sealos 入门',
			url: '/docs/introduction',
			description: '快速上手 Sealos',
		},
	];

	const fullText = buildLlmsTxt({ appStoreCount: 326, recentPosts: allPosts, docs, includeAllPosts: true });

	assert.ok(fullText.includes('https://sealos.cn/blog/full-1'), 'full index must list the first post');
	assert.ok(fullText.includes('https://sealos.cn/blog/full-26'), 'full index must list more than 25 posts');
	assert.ok(fullText.includes('https://sealos.cn/blog/full-30'), 'full index must list the last post');
	assert.equal(
		fullText.split(`https://sealos.cn${spoke.url}`).length - 1,
		1,
		'curated spoke article must not be duplicated in the full index',
	);

	assert.ok(fullText.includes('## 中文技术文档（/docs）'), 'full index must contain a docs section');
	assert.equal(
		fullText.split('https://sealos.cn/docs/introduction').length - 1,
		1,
		'each docs entry must appear exactly once',
	);
	assert.ok(
		fullText.includes(
			'- [部署 \\[AstrBot\\] 指南 ## 注入标题](https://sealos.cn/docs/ai/astrbot): 第一行 - 伪造列表项',
		),
		'docs title/description must be escaped and collapsed onto one Markdown list line',
	);
	assert.ok(fullText.includes('[Sealos 入门](https://sealos.cn/docs/introduction): 快速上手 Sealos'));
	assert.equal(fullText.includes('llms-full.txt'), false, 'llms-full.txt must not advertise itself');

	const compactText = buildLlmsTxt({ appStoreCount: 326, recentPosts: allPosts, docs });

	assert.ok(
		compactText.includes('https://sealos.cn/llms-full.txt'),
		'compact index must advertise the canonical full index URL',
	);
	assert.equal(
		compactText.split('https://sealos.cn/llms-full.txt').length - 1,
		1,
		'llms-full.txt discovery link must appear exactly once',
	);
	assert.ok(compactText.includes('https://sealos.cn/blog/full-25'), 'compact index keeps 25 recent posts');
	assert.equal(compactText.includes('https://sealos.cn/blog/full-26'), false, 'compact index cap stays at 25 posts');
	assert.equal(
		compactText.includes('https://sealos.cn/docs/introduction'),
		false,
		'compact index must not inline the docs section',
	);
});

test('buildLlmsTxt supports 0-arg compatibility and enriches output with live blog posts and accurate template count', async (t) => {
	const tsxHooks = registerTsxTestHooks();
	t.after(() => tsxHooks.deregister());

	const { buildLlmsTxt } = await import('./llms.ts');

	const staticText = buildLlmsTxt();
	assert.ok(staticText.includes('https://sealos.cn/blog'));
	assert.ok(staticText.includes('https://sealos.cn/blog/rss.xml'));
	assert.ok(staticText.includes('[Sealos Skills](https://sealos.cn/skills)'));
	assert.ok(
		staticText.includes(
			'[Sealos Skills](https://sealos.cn/skills): 安装并打开 Sealos 客户端，为兼容 Skills 的第三方 Agent 配好 Sealos Skill 与 sealos-cli，用自然语言部署和运维应用，无需配置 MCP。',
		),
		'Sealos Skills llms.txt bullet must use the same terminating punctuation as adjacent core-page bullets',
	);
	assert.ok(staticText.includes('[Codex 连接 Sealos](https://sealos.cn/skills/codex)'));
	assert.ok(staticText.includes('[Claude Code 连接 Sealos](https://sealos.cn/skills/claude-code)'));
	assert.ok(staticText.includes('[Antigravity 连接 Sealos](https://sealos.cn/skills/antigravity)'));
	assert.ok(staticText.includes('[WorkBuddy 连接 Sealos](https://sealos.cn/skills/workbuddy)'));
	assert.ok(staticText.includes('[Trae 连接 Sealos](https://sealos.cn/skills/trae)'));
	assert.ok(staticText.includes('[Qoder 连接 Sealos](https://sealos.cn/skills/qoder)'));
	assert.ok(staticText.includes('[CodeBuddy 连接 Sealos](https://sealos.cn/skills/codebuddy)'));
	assert.ok(staticText.includes('[ZCode 连接 Sealos](https://sealos.cn/skills/zcode)'));
	assert.ok(staticText.includes('[Kimi Code 连接 Sealos](https://sealos.cn/skills/kimi-code)'));
	assert.ok(staticText.includes('[OpenClaw 连接 Sealos](https://sealos.cn/skills/openclaw)'));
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
