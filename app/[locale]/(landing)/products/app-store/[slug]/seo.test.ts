import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import yaml from 'js-yaml';
import {
	type BlogPostLinkCandidate,
	getRelatedAppStoreTemplatesForBlogPost,
	getRelatedBlogPostsForTemplate,
	scoreTemplateBlogMatch,
} from '../../../../../../libs/appstore/blog-links.ts';
import { buildAppDetailFaqs, formatInlineTitlePhrase } from '../../../../../../libs/appstore/faq.ts';
import type {
	AppStoreTemplate,
	AppStoreTemplateCategory,
	AppStoreTemplateInput,
} from '../../../../../../libs/appstore/types.ts';
import { isCircuitBrokenTemplateSlug } from '../../../../../../libs/utils/console-links.ts';
import { registerTsxTestHooks } from '../../../../../../scripts/register-tsx-hooks.ts';

const repoRoot = path.resolve(import.meta.dirname, '../../../../../..');
const templatesDir = path.join(repoRoot, 'content/appstore/templates');

interface ParsedFrontmatter {
	title?: string;
	templateName?: string;
	description?: string;
	category?: AppStoreTemplateCategory;
	github?: string;
	website?: string;
	thumbnail?: string;
	screenshot?: string;
	inputs?: AppStoreTemplateInput[];
}

async function loadAllTemplatesFromDisk(): Promise<AppStoreTemplate[]> {
	const files = (await fs.readdir(templatesDir)).filter((name) => name.endsWith('.md')).sort();
	const templates: AppStoreTemplate[] = [];

	for (const fileName of files) {
		const content = await fs.readFile(path.join(templatesDir, fileName), 'utf8');
		const match = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(content);
		assert.ok(match?.[1], `${fileName} must contain YAML frontmatter`);
		const fm = (yaml.load(match[1]) ?? {}) as ParsedFrontmatter;
		const slug = fileName.replace(/\.md$/u, '');

		templates.push({
			slug,
			templateName: fm.templateName ?? slug,
			title: fm.title ?? slug,
			description: fm.description ?? '',
			category: fm.category ?? 'tool',
			github: fm.github,
			website: fm.website,
			thumbnail: fm.thumbnail,
			screenshot: fm.screenshot,
			inputs: Array.isArray(fm.inputs) ? fm.inputs : [],
		});
	}

	return templates;
}

const LIVE_PUBLISHED_BLOG_POSTS: readonly BlogPostLinkCandidate[] = [
	{
		slug: 'affine-postgresql-redis-production-stack-cost',
		title: 'AFFiNE 私有化部署：数据库与缓存依赖顺序、月度按量成本核算与故障排查',
		description: 'AFFiNE 私有化部署上生产：PostgreSQL 与 Redis 依赖顺序与月账单核算。',
		date: '2026-12-10',
		url: '/blog/affine-postgresql-redis-production-stack-cost',
		category: 'AI 实战',
		tags: ['AFFiNE', 'PostgreSQL', 'Redis'],
	},
	{
		slug: 'beszel-hub-agent-cloud-monitor-deploy',
		title: 'beszel 部署到 Sealos：Hub 与 Agent 双端接法与告警',
		description: 'beszel 部署到 Sealos：Hub 与 Agent 接入与告警阈值配置。',
		date: '2026-12-10',
		url: '/blog/beszel-hub-agent-cloud-monitor-deploy',
		category: '监控告警',
		tags: ['Beszel', '监控'],
	},
	{
		slug: 'gatus-status-page-cloud-deploy',
		title: 'Gatus 状态页部署到 Sealos：ConfigMap 配端点与鉴权',
		description: 'Gatus 部署到 Sealos：用模板拉起状态页并配置 ConfigMap 端点。',
		date: '2026-12-10',
		url: '/blog/gatus-status-page-cloud-deploy',
		category: '监控告警',
		tags: ['Gatus', '状态页'],
	},
	{
		slug: 'immich-managed-database-redis-object-storage-deploy',
		title: 'Immich 部署：照片存存储卷、数据库托管，备份归档进对象存储',
		description: 'Immich 社区版部署与托管数据库、Redis 与对象存储架构拆解。',
		date: '2026-12-10',
		url: '/blog/immich-managed-database-redis-object-storage-deploy',
		category: 'Docker 容器技术',
		tags: ['Immich', '自托管相册'],
	},
	{
		slug: 'new-api-deploy-tutorial',
		title: 'New API 部署教程：模板一键部署、托管数据库与 HTTPS 域名上线',
		description: '在 Sealos 用官方模板一键部署 New API 与托管 PostgreSQL、Redis。',
		date: '2026-12-10',
		url: '/blog/new-api-deploy-tutorial',
		category: 'AI 实战',
		tags: ['New API', '大模型网关'],
	},
	{
		slug: 'rustdesk-self-host-server-port-key-acceptance',
		title: 'RustDesk 自建服务器部署：端口怎么配、密钥怎么存、连通怎么验',
		description: 'RustDesk hbbs/hbbr 自建服务端端口、持久卷密钥与双端验收。',
		date: '2026-12-10',
		url: '/blog/rustdesk-self-host-server-port-key-acceptance',
		category: 'DevOps 实践',
		tags: ['RustDesk', '远程桌面'],
	},
	{
		slug: 'rustfs-s3-object-storage-cloud-deploy',
		title: 'RustFS部署教程：Sealos云端搭建S3对象存储，配置持久化卷并逐项核算每月运行费用',
		description: '在 Sealos 云端部署 RustFS 搭建 S3 兼容对象存储与费用核算。',
		date: '2026-12-10',
		url: '/blog/rustfs-s3-object-storage-cloud-deploy',
		category: 'Docker 容器技术',
		tags: ['RustFS', 'S3'],
	},
	{
		slug: 'migrate-n8n-from-zeabur-to-sealos',
		title: 'Zeabur 停服：n8n 迁移到 Sealos 的数据与凭证核对',
		description: '将 n8n 工作流、凭证与数据库从 Zeabur 迁移到 Sealos。',
		date: '2026-12-09',
		url: '/blog/migrate-n8n-from-zeabur-to-sealos',
		category: 'DevOps 实践',
		tags: ['n8n', 'Zeabur 迁移'],
	},
	{
		slug: 'migrate-wordpress-from-zeabur-to-sealos',
		title: 'Zeabur 停服：WordPress 迁移的文件、数据库与域名',
		description: '将 WordPress 站点文件、数据库与域名平滑迁移到 Sealos。',
		date: '2026-12-09',
		url: '/blog/migrate-wordpress-from-zeabur-to-sealos',
		category: 'DevOps 实践',
		tags: ['WordPress', 'Zeabur 迁移'],
	},
	{
		slug: 'migrate-openclaw-from-zeabur-to-sealos',
		title: 'Zeabur 停服前如何迁移 OpenClaw 到 Sealos：备份、恢复与验收',
		description: 'OpenClaw 备份与恢复到 Sealos 的完整实操步骤。',
		date: '2026-12-09',
		url: '/blog/migrate-openclaw-from-zeabur-to-sealos',
		category: 'AI 实战',
		tags: ['OpenClaw', 'Zeabur 迁移'],
	},
	{
		slug: 'fastapi-api-elastic-scaling-sealos',
		title: 'FastAPI 弹性扩容怎么配：副本数、workers 与资源上限核算',
		description: 'FastAPI 在 Sealos 上的弹性扩容与 workers 资源配置指南。',
		date: '2026-12-09',
		url: '/blog/fastapi-api-elastic-scaling-sealos',
		category: 'DevOps 实践',
		tags: ['FastAPI', '弹性扩容'],
	},
	{
		slug: 'deploy-deepseek-qq-bot-astrbot-napcat',
		title: '蓝色大肥鱼 DeepSeek 接 QQ 与飞书：AstrBot 合规部署',
		description: '使用 AstrBot 云端合规部署大肥鱼接入 QQ 官方与飞书渠道。',
		date: '2026-12-08',
		url: '/blog/deploy-deepseek-qq-bot-astrbot-napcat',
		category: 'AI 实战',
		tags: ['AstrBot', '大肥鱼'],
	},
	{
		slug: 'deepseek-harness-blue-whale-guide',
		title: '蓝色大肥鱼与鱼灾是什么？DeepSeek 黑话词典、DSH 架构与云端部署',
		description: '梳理大肥鱼起源与 DeepSeek Harness 架构解析。',
		date: '2026-12-08',
		url: '/blog/deepseek-harness-blue-whale-guide',
		category: 'AI 实战',
		tags: ['DeepSeek Harness', '大肥鱼'],
	},
	{
		slug: 'monitoring-and-observability',
		title: '云原生监控与可观测性：Prometheus + Grafana 实践',
		description: 'Prometheus 与 Grafana 云原生监控实践。',
		date: '2026-12-01',
		url: '/blog/monitoring-and-observability',
		category: '监控告警',
		tags: ['Prometheus', 'Grafana'],
	},
	{
		slug: 'wechat-miniprogram-backend-https-deploy-sealos',
		title: '微信小程序后端部署到 Sealos：HTTPS API 与域名配置',
		description: '微信小程序后端容器化部署与合法域名配置。',
		date: '2026-12-09',
		url: '/blog/wechat-miniprogram-backend-https-deploy-sealos',
		category: 'DevOps 实践',
		tags: ['微信小程序', 'HTTPS'],
	},
	{
		slug: 'what-is-sealos',
		title: 'Sealos 是什么：按量计费云操作系统与核心能力介绍',
		description: '介绍 Sealos 的核心能力与计费方式。',
		date: '2026-12-09',
		url: '/blog/what-is-sealos',
		category: 'AI 实战',
		tags: ['Sealos'],
	},
];

test('all 346 App Store templates emit valid FAQPage JSON-LD with strict copy hygiene and circuit-breaker honesty', async () => {
	const hooks = registerTsxTestHooks();
	try {
		const { buildAppDetailJsonLd } = (await import('./utils/seo.ts')) as typeof import('./utils/seo.ts');

		const templates = await loadAllTemplatesFromDisk();
		assert.ok(templates.length >= 346, `expected >= 346 app-store templates, got ${templates.length}`);

		for (const template of templates) {
			const isCircuitBroken =
				isCircuitBrokenTemplateSlug(template.slug) || isCircuitBrokenTemplateSlug(template.templateName);
			const faqs = buildAppDetailFaqs(template, { isCircuitBroken });
			assert.equal(faqs.length, 4, `${template.slug} should emit 4 factual FAQs`);

			const jsonLd = buildAppDetailJsonLd(template, undefined, { isCircuitBroken, faqs });
			const graph = jsonLd['@graph'] as Array<Record<string, unknown>>;
			assert.ok(Array.isArray(graph), `${template.slug} JSON-LD must include @graph`);

			const faqNode = graph.find((node) => node['@type'] === 'FAQPage');
			assert.ok(faqNode, `${template.slug} JSON-LD must include FAQPage`);
			assert.equal(faqNode['@id'], `https://sealos.cn/products/app-store/${template.slug}#faq`);

			const mainEntity = faqNode['mainEntity'] as Array<{
				'@type': string;
				name: string;
				acceptedAnswer: { '@type': string; text: string };
			}>;
			assert.equal(mainEntity.length, faqs.length, `${template.slug} FAQPage must match visible FAQs 1:1`);

			for (let i = 0; i < faqs.length; i += 1) {
				const entity = mainEntity[i];
				const faq = faqs[i];
				assert.ok(entity && faq);
				assert.equal(entity['@type'], 'Question');
				assert.equal(entity.name, faq.question);
				assert.equal(entity.acceptedAnswer['@type'], 'Answer');
				assert.equal(entity.acceptedAnswer.text, faq.answer);

				const combined = `${faq.question} ${faq.answer}`;
				assert.equal(
					/Sealos Desktop|桌面端|体验金|网页控制台|在控制台/u.test(combined),
					false,
					`${template.slug} FAQ leaked banned or web-first copy`,
				);
				assert.equal(
					/[㐀-鿿]\s+[㐀-鿿]/u.test(faq.question),
					false,
					`${template.slug} FAQ question has stray space between CJK characters: ${faq.question}`,
				);
				assert.equal(
					/[㐀-鿿]\s+[㐀-鿿]/u.test(faq.answer),
					false,
					`${template.slug} FAQ answer has stray space between CJK characters: ${faq.answer}`,
				);
			}

			for (const heading of [
				formatInlineTitlePhrase('关于部署', template.title, '的常见问题'),
				formatInlineTitlePhrase('', template.title, '相关部署与实战教程'),
				formatInlineTitlePhrase('', template.title, '一键部署模板'),
			]) {
				assert.equal(
					/[㐀-鿿]\s+[㐀-鿿]/u.test(heading),
					false,
					`${template.slug} heading has stray space between CJK characters: ${heading}`,
				);
			}

			const softwareNode = graph.find((node) => node['@type'] === 'SoftwareApplication');
			assert.ok(softwareNode, `${template.slug} JSON-LD must include SoftwareApplication`);

			if (isCircuitBroken) {
				assert.equal(
					'installUrl' in softwareNode,
					false,
					`${template.slug} circuit-broken SoftwareApplication JSON-LD must omit installUrl`,
				);
				assert.ok(
					faqs[0]?.answer.includes('维护升级中') &&
						faqs[0].answer.includes('下载并打开 Sealos') &&
						!faqs[0].answer.includes('一键启动部署') &&
						!faqs[0].answer.includes('点击一键部署按钮'),
					`${template.slug} circuit-broken FAQ must stay neutral, Download-First, and not promise immediate template deploy`,
				);
				assert.equal(
					faqs[2]?.answer.includes('Sealos 应用商店模板会按应用需求为'),
					false,
					`${template.slug} circuit-broken persistence FAQ must stay neutral`,
				);
				if (template.inputs.length > 0) {
					assert.ok(
						faqs[3]?.question.startsWith('自建') && faqs[3].answer.includes('维护升级期间'),
						`${template.slug} circuit-broken parameter FAQ question and answer must acknowledge maintenance status`,
					);
				}
			} else {
				assert.ok(
					typeof softwareNode['installUrl'] === 'string' && softwareNode['installUrl'].length > 0,
					`${template.slug} normal SoftwareApplication JSON-LD must include installUrl`,
				);
				assert.ok(
					faqs[0]?.answer.startsWith('下载并打开 Sealos 后'),
					`${template.slug} normal FAQ #1 must lead with Download-First Sealos instructions`,
				);
			}

			if (template.inputs.length > 0) {
				const expectedFirstKey =
					(template.inputs.find((item) => item.required) ?? template.inputs[0])?.key ?? '';
				assert.ok(
					faqs[3]?.question.includes('参数') && faqs[3].answer.includes(expectedFirstKey),
					`${template.slug} with inputs must document real template parameters`,
				);
			} else {
				assert.ok(
					faqs[3]?.question.includes('开源协议与官方文档'),
					`${template.slug} without inputs must document license/official links`,
				);
			}
		}
	} finally {
		hooks.deregister();
	}
});

test('App Store and Blog bidirectional internal links are symmetric, exclude false positives and circuit-broken templates, and never invent fallback links', async () => {
	const templates = await loadAllTemplatesFromDisk();
	const bySlug = new Map(templates.map((item) => [item.slug, item]));

	const expectedPairs: ReadonlyArray<[templateSlug: string, blogSlug: string]> = [
		['affine', 'affine-postgresql-redis-production-stack-cost'],
		['astrbot', 'deploy-deepseek-qq-bot-astrbot-napcat'],
		['beszel', 'beszel-hub-agent-cloud-monitor-deploy'],
		['deepseek-harness', 'deepseek-harness-blue-whale-guide'],
		['full-stack-fastapi', 'fastapi-api-elastic-scaling-sealos'],
		['gatus', 'gatus-status-page-cloud-deploy'],
		['grafana', 'monitoring-and-observability'],
		['immich', 'immich-managed-database-redis-object-storage-deploy'],
		['n8n', 'migrate-n8n-from-zeabur-to-sealos'],
		['new-api', 'new-api-deploy-tutorial'],
		['openclaw', 'migrate-openclaw-from-zeabur-to-sealos'],
		['prometheus', 'monitoring-and-observability'],
		['rustdesk', 'rustdesk-self-host-server-port-key-acceptance'],
		['rustfs', 'rustfs-s3-object-storage-cloud-deploy'],
		['wordpress', 'migrate-wordpress-from-zeabur-to-sealos'],
	];

	for (const [templateSlug, blogSlug] of expectedPairs) {
		const template = bySlug.get(templateSlug);
		assert.ok(template, `missing template fixture ${templateSlug}`);
		const post = LIVE_PUBLISHED_BLOG_POSTS.find((item) => item.slug === blogSlug);
		assert.ok(post, `missing blog fixture ${blogSlug}`);

		const matchedPosts = getRelatedBlogPostsForTemplate(template, LIVE_PUBLISHED_BLOG_POSTS, 4);
		assert.ok(
			matchedPosts.some((item) => item.slug === blogSlug),
			`template ${templateSlug} must link to live blog ${blogSlug}`,
		);

		const matchedTemplates = getRelatedAppStoreTemplatesForBlogPost(post, templates, 3);
		assert.ok(
			matchedTemplates.some((item) => item.slug === templateSlug),
			`blog ${blogSlug} must symmetrically link back to template ${templateSlug}`,
		);
	}

	const wechatTemplate = bySlug.get('wechat');
	assert.ok(wechatTemplate);
	assert.deepEqual(
		getRelatedBlogPostsForTemplate(wechatTemplate, LIVE_PUBLISHED_BLOG_POSTS, 4),
		[],
		'Docker WeChat GUI template must not false-match WeChat MiniProgram backend articles',
	);

	const miniProgramPost = LIVE_PUBLISHED_BLOG_POSTS.find(
		(item) => item.slug === 'wechat-miniprogram-backend-https-deploy-sealos',
	);
	assert.ok(miniProgramPost);
	assert.deepEqual(
		getRelatedAppStoreTemplatesForBlogPost(miniProgramPost, templates, 3),
		[],
		'WeChat MiniProgram backend article must not link to Docker WeChat GUI template',
	);

	const explicitTagPost: BlogPostLinkCandidate = {
		slug: 'docker-wechat-cloud-guide',
		title: '云端运行 Linux 微信容器指南',
		description: '显式关联应用商店 wechat 模板。',
		date: '2026-12-10',
		url: '/blog/docker-wechat-cloud-guide',
		tags: ['appstore:wechat'],
	};
	assert.deepEqual(
		getRelatedBlogPostsForTemplate(wechatTemplate, [explicitTagPost], 4).map((p) => p.slug),
		['docker-wechat-cloud-guide'],
	);
	assert.deepEqual(
		getRelatedAppStoreTemplatesForBlogPost(explicitTagPost, templates, 3).map((t) => t.slug),
		['wechat'],
	);

	const genericPost = LIVE_PUBLISHED_BLOG_POSTS.find((item) => item.slug === 'what-is-sealos');
	assert.ok(genericPost);
	assert.deepEqual(
		getRelatedAppStoreTemplatesForBlogPost(genericPost, templates, 3),
		[],
		'unmatched blog posts must omit template links rather than falling back to unrelated templates',
	);

	const unmatchedTemplate = bySlug.get('dify');
	assert.ok(unmatchedTemplate);
	assert.deepEqual(
		getRelatedBlogPostsForTemplate(unmatchedTemplate, LIVE_PUBLISHED_BLOG_POSTS, 4),
		[],
		'templates without matching live tutorials must return [] with zero placeholder fallback',
	);

	const maibotPost: BlogPostLinkCandidate = {
		slug: 'maibot-guide',
		title: 'MaiBot 部署指南',
		description: 'MaiBot 指南',
		date: '2026-12-10',
		url: '/blog/maibot-guide',
		tags: ['maibot'],
	};
	assert.equal(
		getRelatedAppStoreTemplatesForBlogPost(maibotPost, templates, 3).some((item) => item.slug === 'maibot'),
		false,
		'circuit-broken templates must never be promoted from blog posts',
	);
	const maibotTemplate = bySlug.get('maibot');
	assert.ok(maibotTemplate);
	assert.deepEqual(
		getRelatedBlogPostsForTemplate(maibotTemplate, [maibotPost], 4),
		[],
		'circuit-broken templates must not promote tutorials from the App Store direction either',
	);

	const invalidUrlPosts: readonly BlogPostLinkCandidate[] = [
		{
			slug: 'new-api-bad-url',
			title: 'New API 非法链接测试',
			description: 'invalid url',
			date: '2026-12-10',
			url: 'https://evil.example/new-api',
			tags: ['new-api'],
		},
		{
			slug: 'new-api-dot-segment',
			title: 'New API 路径穿越测试',
			description: 'dot segment url',
			date: '2026-12-10',
			url: '/blog/../products/app-store/new-api',
			tags: ['new-api'],
		},
		{
			slug: 'new-api-nested-path',
			title: 'New API 多级路径测试',
			description: 'nested path url',
			date: '2026-12-10',
			url: '/blog/nested/new-api',
			tags: ['new-api'],
		},
	];
	const newApiTemplate = bySlug.get('new-api');
	assert.ok(newApiTemplate);
	assert.deepEqual(getRelatedBlogPostsForTemplate(newApiTemplate, invalidUrlPosts, 4), []);
});

test('scoreTemplateBlogMatch and link selectors handle ASCII boundaries, distinctive titles, aliases, tie-breaks, and limits', () => {
	const dshTemplate = {
		slug: 'deepseek-harness',
		templateName: 'deepseek-harness',
		title: 'DeepSeek Harness',
		description: 'DeepSeek Harness',
		category: 'ai' as const,
	};
	const gatusTemplate = {
		slug: 'gatus',
		templateName: 'gatus',
		title: 'Gatus',
		description: 'Gatus',
		category: 'monitor' as const,
	};
	const actualBudgetTemplate = {
		slug: 'actual',
		templateName: 'actual',
		title: 'Actual Budget',
		description: 'Actual Budget',
		category: 'tool' as const,
	};

	// ASCII word-boundary negatives: "dashboard" must not match alias "dsh", "status" must not match "gatus"
	assert.equal(
		scoreTemplateBlogMatch(dshTemplate, {
			slug: 'cloud-dashboard-guide',
			title: '云端 Dashboard 使用指南',
			tags: ['dashboard'],
		}),
		0,
	);
	assert.equal(
		scoreTemplateBlogMatch(gatusTemplate, {
			slug: 'service-status-overview',
			title: '服务 Status 页面总览',
			tags: ['status'],
		}),
		0,
	);

	// Alias tag-only match awards +20
	assert.equal(
		scoreTemplateBlogMatch(dshTemplate, {
			slug: 'ai-agent-workflow',
			title: 'AI Agent 编排实践',
			tags: ['DSH'],
		}),
		20,
	);

	// Multi-token slug dedupe: both slug ("deepseek-harness") and title ("deepseek harness") match slug once (100, not 200)
	assert.equal(
		scoreTemplateBlogMatch(dshTemplate, {
			slug: 'deepseek-harness-and-deepseek harness',
			title: '无关标题',
			tags: [],
		}),
		100,
	);

	// Ambiguous slug ("actual") still matches its distinctive multi-word title ("Actual Budget"),
	// while generic prose containing "actual" does not false-match.
	assert.ok(
		scoreTemplateBlogMatch(actualBudgetTemplate, {
			slug: 'self-host-budget-app',
			title: '用 Sealos 部署 Actual Budget 家庭记账',
			tags: ['Actual Budget'],
		}) > 0,
	);
	assert.equal(
		scoreTemplateBlogMatch(actualBudgetTemplate, {
			slug: 'actual-cost-breakdown',
			title: 'Actual 真实账单拆解',
			tags: ['actual'],
		}),
		0,
	);

	// Deterministic tie-breaks: App Store -> Blog sorts by date desc then slug asc
	const tiedPosts: readonly BlogPostLinkCandidate[] = [
		{
			slug: 'gatus-b-guide',
			title: 'Gatus 指南 B',
			description: 'B',
			date: '2026-12-08',
			url: '/blog/gatus-b-guide',
			tags: [],
		},
		{
			slug: 'gatus-a-guide',
			title: 'Gatus 指南 A',
			description: 'A',
			date: '2026-12-08',
			url: '/blog/gatus-a-guide',
			tags: [],
		},
		{
			slug: 'gatus-z-newer',
			title: 'Gatus 指南 Z',
			description: 'Z',
			date: '2026-12-10',
			url: '/blog/gatus-z-newer',
			tags: [],
		},
	];
	assert.deepEqual(
		getRelatedBlogPostsForTemplate(gatusTemplate, tiedPosts, 3).map((post) => post.slug),
		['gatus-z-newer', 'gatus-a-guide', 'gatus-b-guide'],
	);
	assert.deepEqual(getRelatedBlogPostsForTemplate(gatusTemplate, tiedPosts, 0), []);
	assert.deepEqual(getRelatedBlogPostsForTemplate(gatusTemplate, tiedPosts, -1), []);

	// Deterministic tie-breaks: Blog -> App Store sorts by starsCount desc then slug asc
	const tiedTemplates = [
		{
			slug: 'beta-tool',
			templateName: 'beta-tool',
			title: 'Beta Tool',
			description: 'Beta',
			category: 'tool' as const,
			starsCount: 500,
		},
		{
			slug: 'alpha-tool',
			templateName: 'alpha-tool',
			title: 'Alpha Tool',
			description: 'Alpha',
			category: 'tool' as const,
			starsCount: 500,
		},
		{
			slug: 'gamma-tool',
			templateName: 'gamma-tool',
			title: 'Gamma Tool',
			description: 'Gamma',
			category: 'tool' as const,
			starsCount: 1200,
		},
	];
	const sharedPost: BlogPostLinkCandidate = {
		slug: 'tool-roundup',
		title: '工具盘点',
		description: '盘点',
		date: '2026-12-10',
		url: '/blog/tool-roundup',
		tags: ['appstore:beta-tool', 'appstore:alpha-tool', 'appstore:gamma-tool'],
	};
	assert.deepEqual(
		getRelatedAppStoreTemplatesForBlogPost(sharedPost, tiedTemplates, 3).map((item) => item.slug),
		['gamma-tool', 'alpha-tool', 'beta-tool'],
	);
	assert.deepEqual(getRelatedAppStoreTemplatesForBlogPost(sharedPost, tiedTemplates, 0), []);
});

test('App Store and Blog detail pages render visible FAQ and bidirectional link sections cleanly', async () => {
	const [appDetailPage, blogDetailPage] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/products/app-store/[slug]/page.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/blog/[slug]/page.tsx'), 'utf8'),
	]);

	assert.ok(appDetailPage.includes('buildAppDetailFaqs(template, { isCircuitBroken })'));
	assert.ok(appDetailPage.includes('<AppDetailFaqSection'));
	assert.ok(appDetailPage.includes('<RelatedBlogPostsSection'));
	assert.ok(appDetailPage.includes('getRelatedBlogPostsForTemplate(template, liveBlogPosts'));
	assert.equal(appDetailPage.includes('hasBlogCatalog'), false);

	assert.ok(blogDetailPage.includes('getRelatedAppStoreTemplatesForBlogPost(currentPost'));
	assert.ok(blogDetailPage.includes('<RelatedAppTemplatesSection templates={relatedAppTemplates} />'));
});
