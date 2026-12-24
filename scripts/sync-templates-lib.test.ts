import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { syncAppstoreAssets } from './sync-appstore-icons.mjs';
import {
	applyReadmeReplacements,
	assertTemplateIconsAvailable,
	isPublishedTemplate,
	mapWithConcurrency,
	mergeTemplateInputs,
	normalizeMarkdownAndAssets,
	normalizeTemplatePositioningCopy,
	parseTemplateManifest,
	renderAppstoreMarkdown,
	resolveChineseDescription,
	resolveTemplateCategory,
	resolveTemplateIdentifiers,
	resolveTemplateTitle,
	resolveTemplateUpdatedAt,
	serializeIconManifest,
} from './sync-templates-lib.ts';

const repoRoot = path.resolve(import.meta.dirname, '..');

const VALID_CATEGORIES = [
	'tool',
	'ai',
	'database',
	'low-code',
	'backend',
	'dev-ops',
	'monitor',
	'game',
	'blog',
	'storage',
	'frontend',
] as const;

test('excludes draft: true templates', () => {
	const draftSource = `
apiVersion: app.sealos.io/v1
kind: Template
metadata:
  name: draft-app
spec:
  title: Draft App
  templateType: inline
  draft: true
`;
	const publishedSource = `
apiVersion: app.sealos.io/v1
kind: Template
metadata:
  name: live-app
spec:
  title: Live App
  templateType: inline
`;

	const draftManifest = parseTemplateManifest('/tmp/template/draft-app/index.yaml', draftSource);
	const publishedManifest = parseTemplateManifest('/tmp/template/live-app/index.yaml', publishedSource);
	assert.ok(draftManifest);
	assert.ok(publishedManifest);
	assert.equal(isPublishedTemplate(draftManifest), false);
	assert.equal(isPublishedTemplate(publishedManifest), true);
});

test('preserves mixed-case metadata.name as templateName while lowercasing route slug', () => {
	const manifest = parseTemplateManifest(
		'/tmp/template/Reactive-Resume/index.yaml',
		`
kind: Template
metadata:
  name: Reactive-Resume
spec:
  title: Reactive Resume
  templateType: inline
`,
	);
	assert.ok(manifest);
	const ids = resolveTemplateIdentifiers('/tmp/template/Reactive-Resume/index.yaml', manifest);
	assert.deepEqual(ids, {
		slug: 'reactive-resume',
		templateName: 'Reactive-Resume',
	});
});

test('prefers the upstream Chinese title and keeps the source title for untranslated templates', () => {
	assert.equal(
		resolveTemplateTitle({
			title: 'MonkeyAI',
			templateType: 'inline',
			i18n: { zh: { title: '百智办公' } },
		}),
		'百智办公',
	);
	assert.equal(resolveTemplateTitle({ title: 'Dify', templateType: 'inline' }), 'Dify');
	assert.equal(
		resolveTemplateTitle({ title: 'Dify', templateType: 'inline', i18n: { zh: { title: '   ' } } }),
		'Dify',
	);
});

test('sync wires localized titles and preserves the English title as a search alias', async () => {
	const source = await fs.readFile(path.join(repoRoot, 'scripts/sync-templates.ts'), 'utf8');
	assert.ok(source.includes('const title = resolveTemplateTitle(spec);'));
	assert.ok(source.includes('originalTitle: title === spec.title ? undefined : spec.title'));

	const monkeyai = await fs.readFile(path.join(repoRoot, 'content/appstore/templates/monkeyai.md'), 'utf8');
	assert.match(monkeyai, /^title: 百智办公$/mu);
	assert.match(monkeyai, /^originalTitle: MonkeyAI$/mu);
});

test('resolves description in priority i18n.zh -> CJK spec.description -> first CJK paragraph of README_zh.md -> English spec.description fallback, and throws when all missing', () => {
	const fromI18n = resolveChineseDescription({
		slug: 'app-a',
		spec: {
			title: 'App A',
			templateType: 'inline',
			description: '中文原描述',
			i18n: { zh: { description: '优先中文描述' } },
		},
		readmeZh: '# App A\n\n来自 README 的描述。',
	});
	assert.equal(fromI18n, '优先中文描述');

	const fromSpec = resolveChineseDescription({
		slug: 'app-b',
		spec: {
			title: 'App B',
			templateType: 'inline',
			description: '开源容器监控面板',
		},
		readmeZh: '# App B\n\n备用段落。',
	});
	assert.equal(fromSpec, '开源容器监控面板');

	const fromReadme = resolveChineseDescription({
		slug: 'eaglercraft-server',
		spec: {
			title: 'Eaglercraft Server',
			templateType: 'inline',
			description: 'English only description.',
		},
		readmeZh: `# Eaglercraft Server

[![License](https://img.shields.io/badge/license-MIT-blue)](https://example.com)
![banner](./website-screenshot.png)

## 简介

[Eaglercraft](https://eaglercraft.com) 是一款支持**浏览器直连**的 \`Minecraft\` 开源服务端，无需本地安装客户端即可联机畅玩。

## 部署步骤
`,
	});
	assert.equal(
		fromReadme,
		'Eaglercraft 是一款支持浏览器直连的 Minecraft 开源服务端，无需本地安装客户端即可联机畅玩。',
	);

	assert.equal(
		resolveChineseDescription({
			slug: 'english-only',
			spec: {
				title: 'English Only',
				templateType: 'inline',
				description: 'Pure English description',
			},
			readmeZh: '# English Only\n\nOnly English text here.',
		}),
		'Pure English description',
	);

	assert.throws(
		() =>
			resolveChineseDescription({
				slug: 'empty-desc',
				spec: {
					title: 'Empty Desc',
					templateType: 'inline',
				},
				readmeZh: '# Empty Desc\n\nOnly English text here.',
			}),
		/missing description/,
	);
});

test('resolves explicit category overrides and rejects unknown categories without silent tool fallback', () => {
	const overrides = {
		opendeepwiki: 'ai',
		registry: 'dev-ops',
		memos: 'tool',
	};

	assert.equal(
		resolveTemplateCategory({
			slug: 'opendeepwiki',
			specCategories: undefined,
			validCategories: VALID_CATEGORIES,
			categoryOverrides: overrides,
		}),
		'ai',
	);
	assert.equal(
		resolveTemplateCategory({
			slug: 'vue-app',
			specCategories: ['frontend'],
			validCategories: VALID_CATEGORIES,
			categoryOverrides: overrides,
		}),
		'frontend',
	);

	assert.throws(
		() =>
			resolveTemplateCategory({
				slug: 'missing-cat',
				specCategories: [],
				validCategories: VALID_CATEGORIES,
				categoryOverrides: overrides,
			}),
		/missing category/,
	);
	assert.throws(
		() =>
			resolveTemplateCategory({
				slug: 'weird-cat',
				specCategories: ['unknown-cat'],
				validCategories: VALID_CATEGORIES,
				categoryOverrides: overrides,
			}),
		/unknown category/,
	);
});

test('merges spec.inputs with spec.i18n.zh.inputs keeping Chinese descriptions first', () => {
	const merged = mergeTemplateInputs(
		{
			OPENAI_API_KEY: {
				type: 'string',
				description: 'Your OpenAI key',
				required: true,
			},
			PORT: {
				type: 'number',
				default: '3000',
				description: 'Listen port',
			},
		},
		{
			OPENAI_API_KEY: {
				description: 'OpenAI 接口密钥',
			},
		},
	);

	assert.deepEqual(merged, [
		{
			key: 'OPENAI_API_KEY',
			description: 'OpenAI 接口密钥',
			type: 'string',
			required: true,
		},
		{
			key: 'PORT',
			description: 'Listen port',
			type: 'number',
			default: '3000',
		},
	]);
});

test('rewrites HTML img/a tags, localizes existing README relative images into assets/<slug>/, and blocks .. path traversal', async () => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-md-assets-'));
	try {
		const templateDir = path.join(tmpDir, 'template/demo-app');
		const assetsOutputDir = path.join(tmpDir, 'content/appstore/assets');
		await fs.mkdir(path.join(templateDir, 'images'), { recursive: true });
		await fs.writeFile(path.join(templateDir, 'images/arch.png'), 'png-bytes', 'utf8');
		await fs.writeFile(path.join(tmpDir, 'secret.txt'), 'secret', 'utf8');

		const normalized = await normalizeMarkdownAndAssets({
			markdown: `# Demo App

<p align="center">
  <a href="https://example.com"><img src="./images/arch.png" alt="架构图" width="600" /></a>
</p>

![屏幕截图](https://raw.githubusercontent.com/labring-actions/templates/kb-0.9/template/demo-app/website-screenshot.webp)
![标志](https://raw.githubusercontent.com/labring-actions/templates/main/template/demo-app/images/arch.png)

查看 <a href="https://docs.example.com">官方文档</a>。
`,
			slug: 'demo-app',
			templateDir,
			assetsOutputDir,
			screenshotRoutePath: '/appstore/screenshots/demo-app.webp',
		});

		assert.equal(normalized.startsWith('# Demo App'), false);
		assert.ok(normalized.includes('![架构图](/appstore/assets/demo-app/images/arch.png)'));
		assert.ok(normalized.includes('![屏幕截图](/appstore/screenshots/demo-app.webp)'));
		assert.ok(normalized.includes('![标志](/appstore/assets/demo-app/images/arch.png)'));
		assert.ok(normalized.includes('[官方文档](https://docs.example.com)'));
		const copied = await fs.readFile(path.join(assetsOutputDir, 'demo-app/images/arch.png'), 'utf8');
		assert.equal(copied, 'png-bytes');

		await assert.rejects(
			() =>
				normalizeMarkdownAndAssets({
					markdown: '![leak](../../secret.txt)',
					slug: 'demo-app',
					templateDir,
					assetsOutputDir,
				}),
			/path traversal/i,
		);
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});

test('renders .md document cleanly with YAML frontmatter preserving tricky HTML/comment/brace strings', () => {
	const body = '使用 <br> 换行\n\n<!-- html comment -->\n\n保留变量 `{PORT}` 与 {{raw_expr}}。\n';
	const rendered = renderAppstoreMarkdown(
		{
			title: 'Demo App',
			templateName: 'Demo-App',
			description: '中文简介',
			category: 'tool',
		},
		body,
	);

	assert.ok(rendered.startsWith('---\n'));
	assert.ok(rendered.includes('templateName: Demo-App'));
	assert.equal(rendered.includes('deployCount'), false);
	assert.ok(rendered.includes('<!-- html comment -->'));
	assert.ok(rendered.includes('{{raw_expr}}'));
});

test('normalizes sealos.io/sealos.run guide links, scheme-less console links, repo-relative links, and Deploy Now button copy outside fences', async () => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-md-links-'));
	try {
		const templateDir = path.join(tmpDir, 'template/demo-app');
		const assetsOutputDir = path.join(tmpDir, 'content/appstore/assets');
		await fs.mkdir(templateDir, { recursive: true });
		await fs.writeFile(path.join(tmpDir, 'LICENSE'), 'Apache-2.0', 'utf8');

		const normalized = await normalizeMarkdownAndAssets({
			markdown: `# Demo App

> 推荐使用 [Sealos AI Proxy](os.sealos.io/?openapp=system-aiproxy) 获取密钥，或访问 [云平台](https://cloud.sealos.io)。

1. 打开 [Demo 模板](https://sealos.io/products/app-store/demo-app)，点击 **Deploy Now**（立即部署）。
2. 旧链 [Zitadel](https://sealos.io/appstore/zitadel) 与 [Chrome](https://sealos.run/products/app-store/chrome) 并点击 **Deploy Now**。
3. 文档 [Sealos 文档](https://sealos.io/docs) 与 [模板文档](https://sealos.run/docs/guides/templates/) 与 [旧模板文档](https://sealos.run/docs/docs/user-guide/templates/)。
4. 主页 [Sealos](https://sealos.io/) 与 [Run](https://sealos.run/)，保留 [Registry](https://gui-registry.cloud.sealos.io) 与 [北京区](https://bja.sealos.run/?openapp=system-template%3FtemplateName%3Ddemo-app)。
5. 许可证 [模板仓库许可证](../../LICENSE)。

\`\`\`bash
# keep code fence intact
curl https://sealos.io/docs && echo "Deploy Now"
\`\`\`
`,
			slug: 'demo-app',
			templateDir,
			assetsOutputDir,
			repoRootDir: tmpDir,
			repoBlobBaseUrl: 'https://github.com/labring-actions/templates/blob/kb-0.9',
		});

		assert.ok(normalized.includes('[Sealos AI Proxy](https://cloud.sealos.run/?openapp=system-aiproxy)'));
		assert.ok(normalized.includes('[云平台](https://cloud.sealos.run)'));
		assert.ok(normalized.includes('[Demo 模板](/products/app-store/demo-app)，点击 **在 Sealos 一键部署**。'));
		assert.ok(normalized.includes('[Zitadel](/products/app-store/zitadel)'));
		assert.ok(normalized.includes('[Chrome](/products/app-store/chrome) 并点击 **在 Sealos 一键部署**。'));
		assert.ok(normalized.includes('[Sealos 文档](https://sealos.cn/docs)'));
		assert.ok(normalized.includes('[模板文档](https://sealos.cn/docs/guides/appstore)'));
		assert.ok(normalized.includes('[旧模板文档](https://sealos.cn/docs/guides/appstore)'));
		assert.ok(normalized.includes('[Sealos](https://sealos.cn/)'));
		assert.ok(normalized.includes('[Run](https://sealos.cn/)'));
		assert.ok(normalized.includes('[Registry](https://gui-registry.cloud.sealos.io)'));
		assert.ok(
			normalized.includes('[北京区](https://bja.sealos.run/?openapp=system-template%3FtemplateName%3Ddemo-app)'),
		);
		assert.ok(
			normalized.includes('[模板仓库许可证](https://github.com/labring-actions/templates/blob/kb-0.9/LICENSE)'),
		);
		assert.ok(normalized.includes('curl https://sealos.io/docs && echo "Deploy Now"'));
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});

test('syncAppstoreAssets copies icons, screenshots, assets, and generates 1200x630 .jpg OG images via sharp while cleaning stale files', async () => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-assets-sync-'));
	try {
		const contentRoot = path.join(tmpDir, 'content');
		const publicRoot = path.join(tmpDir, 'public');
		await fs.mkdir(path.join(contentRoot, 'appstore/icons'), { recursive: true });
		await fs.mkdir(path.join(contentRoot, 'appstore/screenshots'), { recursive: true });
		await fs.mkdir(path.join(contentRoot, 'appstore/assets/dify/images'), { recursive: true });
		await fs.mkdir(path.join(publicRoot, 'appstore/icons'), { recursive: true });
		await fs.mkdir(path.join(publicRoot, 'appstore/screenshots'), { recursive: true });
		await fs.mkdir(path.join(publicRoot, 'appstore/og'), { recursive: true });
		await fs.writeFile(path.join(publicRoot, 'appstore/icons/stale-app.svg'), 'stale', 'utf8');
		await fs.writeFile(path.join(publicRoot, 'appstore/screenshots/stale-app.webp'), 'stale', 'utf8');
		await fs.writeFile(path.join(publicRoot, 'appstore/og/stale-app.jpg'), 'stale', 'utf8');

		await fs.writeFile(path.join(contentRoot, 'appstore/icons/dify.svg'), '<svg></svg>', 'utf8');
		await fs.writeFile(path.join(contentRoot, 'appstore/assets/dify/images/arch.png'), 'img', 'utf8');
		await sharp({
			create: {
				width: 400,
				height: 200,
				channels: 4,
				background: { r: 0, g: 91, b: 255, alpha: 1 },
			},
		})
			.png()
			.toFile(path.join(contentRoot, 'appstore/screenshots/dify.png'));

		const result = await syncAppstoreAssets({ contentRoot, publicRoot });
		assert.equal(result.copiedCount, 1);
		assert.equal(result.screenshotsCount, 1);
		assert.equal(result.assetsCount, 1);
		assert.equal(result.ogCount, 1);

		await assert.rejects(() => fs.stat(path.join(publicRoot, 'appstore/icons/stale-app.svg')));
		await assert.rejects(() => fs.stat(path.join(publicRoot, 'appstore/screenshots/stale-app.webp')));
		await assert.rejects(() => fs.stat(path.join(publicRoot, 'appstore/og/stale-app.jpg')));
		const ogMeta = await sharp(path.join(publicRoot, 'appstore/og/dify.jpg')).metadata();
		assert.equal(ogMeta.format, 'jpeg');
		assert.equal(ogMeta.width, 1200);
		assert.equal(ogMeta.height, 630);
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});

test('sync-templates.ts syncs public/appstore assets before writing template markdown pages', async () => {
	const source = await fs.readFile(path.join(import.meta.dirname, 'sync-templates.ts'), 'utf8');
	const syncAssetsIdx = source.indexOf('await syncAppstoreAssets(');
	const writePagesIdx = source.indexOf('await writeTemplatePages(');
	assert.ok(syncAssetsIdx !== -1, 'sync-templates.ts must invoke syncAppstoreAssets');
	assert.ok(writePagesIdx !== -1, 'sync-templates.ts must invoke writeTemplatePages');
	assert.ok(syncAssetsIdx < writePagesIdx, 'syncAppstoreAssets must run before writeTemplatePages');
});

test('normalizes deprecated Sealos 云操作系统 positioning variants without touching third-party OS mentions', () => {
	const predicateVariants = [
		'Sealos 是构建在 Kubernetes 之上的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是基于 Kubernetes 的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是基于 Kubernetes 的 AI 云操作系统，统一应用部署与运维。',
		'Sealos 是构建在 Kubernetes 上的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是构建在 Kubernetes 之上的 AI 驱动云操作系统，统一应用部署与运维。',
		'Sealos 是基于 Kubernetes 构建的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是一个构建在 Kubernetes 之上的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是基于 Kubernetes 构建的 AI 云操作系统，统一应用部署与运维。',
		'Sealos 是基于 Kubernetes 的云操作系统，统一应用部署与运维。',
		'Sealos 是一个基于 Kubernetes 构建的 AI 赋能云操作系统，统一应用部署与运维。',
		'Sealos 是一个基于 Kubernetes 的云操作系统，统一应用部署与运维。',
		'Sealos 是一个基于 Kubernetes 构建的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是构建在 Kubernetes 之上的 AI 云操作系统，统一应用部署与运维。',
		'Sealos 是构建于 Kubernetes 之上的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是基于 Kubernetes 构建的 AI 驱动云操作系统，统一应用部署与运维。',
		'Sealos 是构建在 Kubernetes 之上的云操作系统，统一应用部署与运维。',
		'Sealos 是一个基于 Kubernetes 的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是一个构建于 Kubernetes 之上的 AI 辅助云操作系统，统一应用部署与运维。',
		'Sealos 是一款运行在 K8s 之上的开源 AI 原生云操作系统，统一应用部署与运维。',
		'Sealos 是新一代云操作系统，统一应用部署与运维。',
		'Sealos 是 AI 驱动的云操作系统，统一应用部署与运维。',
	];

	for (const variant of predicateVariants) {
		assert.equal(
			normalizeTemplatePositioningCopy(variant),
			'Sealos 是极低运维门槛的应用上线平台，统一应用部署与运维。',
			`failed to normalize: ${variant}`,
		);
	}

	assert.equal(
		normalizeTemplatePositioningCopy('**Sealos** 是基于 Kubernetes 的 AI 云操作系统，统一应用部署。'),
		'**Sealos** 是极低运维门槛的应用上线平台，统一应用部署。',
	);
	assert.equal(
		normalizeTemplatePositioningCopy(
			'[Sealos](https://sealos.cn/) 是构建在 Kubernetes 之上的 AI 辅助云操作系统，统一应用部署。',
		),
		'[Sealos](https://sealos.cn/) 是极低运维门槛的应用上线平台，统一应用部署。',
	);
	assert.equal(
		normalizeTemplatePositioningCopy(
			'在 Sealos AI 辅助云操作系统 上快速上线，体验 [Sealos 云操作系统](https://sealos.cn/)。',
		),
		'在 Sealos 应用上线平台 上快速上线，体验 [Sealos 应用上线平台](https://sealos.cn/)。',
	);

	// Preserve non-Sealos OS mentions and unrelated third-party app descriptions
	const preservedCases = [
		'Puter 是一款开源云操作系统。',
		'Sealos 是部署 Puter（开源云操作系统）的最佳平台。',
		'加密密钥在首次启动时通过操作系统随机源生成。',
		'mysealos 云操作系统不应当被误替换。',
	];
	for (const safeText of preservedCases) {
		assert.equal(normalizeTemplatePositioningCopy(safeText), safeText);
	}
});

test('applies positioning normalization across description, inputs, and markdown body while keeping code fences intact', async () => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-md-positioning-'));
	try {
		const templateDir = path.join(tmpDir, 'template/demo-app');
		const assetsOutputDir = path.join(tmpDir, 'content/appstore/assets');
		await fs.mkdir(templateDir, { recursive: true });

		const descFromI18n = resolveChineseDescription({
			slug: 'demo-app',
			spec: {
				title: 'Demo App',
				templateType: 'inline',
				i18n: {
					zh: {
						description: '在 Sealos AI 云操作系统上一键部署 Demo App。',
					},
				},
			},
		});
		assert.equal(descFromI18n, '在 Sealos 应用上线平台上一键部署 Demo App。');

		const descFromReadme = resolveChineseDescription({
			slug: 'demo-app',
			spec: {
				title: 'Demo App',
				templateType: 'inline',
				description: 'English only',
			},
			readmeZh: '# Demo App\n\nSealos 是构建在 Kubernetes 之上的 AI 辅助云操作系统，用于一键上线 Demo App。\n',
		});
		assert.equal(descFromReadme, 'Sealos 是极低运维门槛的应用上线平台，用于一键上线 Demo App。');

		const inputs = mergeTemplateInputs(
			{
				DEPLOY_TARGET: {
					type: 'string',
					description: 'Target Sealos environment',
				},
			},
			{
				DEPLOY_TARGET: {
					description: '目标 Sealos 云操作系统环境',
				},
			},
		);
		assert.equal(inputs?.[0]?.description, '目标 Sealos 应用上线平台环境');

		const body = await normalizeMarkdownAndAssets({
			markdown: `# Demo App

## 为什么在 Sealos 上部署 Demo App？

[Sealos](https://sealos.io/) 是构建在 Kubernetes 之上的 AI 辅助云操作系统，统一应用部署与运维。

\`\`\`txt
# keep code fence intact
Sealos 是基于 Kubernetes 的 AI 云操作系统
\`\`\`
`,
			slug: 'demo-app',
			templateDir,
			assetsOutputDir,
		});

		assert.ok(body.includes('[Sealos](https://sealos.cn/) 是极低运维门槛的应用上线平台，统一应用部署与运维。'));
		assert.ok(body.includes('Sealos 是基于 Kubernetes 的 AI 云操作系统'));
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});

test('applies explicit readme replacements to every match and fails closed when upstream text drifts', () => {
	const readme = 'Use EBK_AUTH_ENABLE_REGISTER=true, never EBK_AUTH_ENABLE_REGISTER=false.';
	const corrected = applyReadmeReplacements(readme, 'ezbookkeeping', [
		{ find: 'EBK_AUTH_ENABLE_REGISTER', replace: 'EBK_USER_ENABLE_REGISTER' },
	]);

	assert.equal(corrected, 'Use EBK_USER_ENABLE_REGISTER=true, never EBK_USER_ENABLE_REGISTER=false.');
	assert.throws(
		() =>
			applyReadmeReplacements('upstream fixed the variable', 'ezbookkeeping', [
				{ find: 'EBK_AUTH_ENABLE_REGISTER', replace: 'EBK_USER_ENABLE_REGISTER' },
			]),
		/readme replacement target not found for template ezbookkeeping/,
	);
});

test('resolves only explicit valid updatedAt overrides without inventing dates for other templates', () => {
	assert.equal(resolveTemplateUpdatedAt(), undefined);
	assert.equal(resolveTemplateUpdatedAt({ updatedAt: '2026-12-16T11:07:26Z' }), '2026-12-16T11:07:26Z');
	assert.throws(() => resolveTemplateUpdatedAt({ updatedAt: '2026-12-16' }), /updatedAt/);
	assert.throws(() => resolveTemplateUpdatedAt({ updatedAt: '2026-13-45T25:99:99Z' }), /updatedAt/);
});

test('serializes portable icon manifests without machine-specific paths and preserves copied status', () => {
	const serialized = serializeIconManifest({
		zeta: {
			contentType: 'image/svg+xml',
			file: 'content/appstore/icons/zeta.svg',
			localSource: '../../.local/templates/template/zeta/logo.svg',
			path: '/appstore/icons/zeta.svg',
			sha256: 'zeta-hash',
			source: 'local:zeta/logo.svg',
			status: 'copied',
		},
		alpha: {
			file: 'content/appstore/icons/alpha.png',
			path: '/appstore/icons/alpha.png',
			sha256: 'alpha-hash',
			source: 'https://example.com/alpha.png',
			status: 'downloaded',
		},
		broken: {
			source: 'https://example.com/broken.svg',
			status: 'failed',
			error: 'HTTP 404',
		},
	});
	const parsed = JSON.parse(serialized) as Record<string, { status: string; localSource?: string }>;

	assert.deepEqual(Object.keys(parsed), ['alpha', 'broken', 'zeta']);
	assert.equal(parsed['zeta']?.status, 'copied');
	assert.equal('localSource' in (parsed['zeta'] ?? {}), false);
	assert.equal(parsed['broken']?.status, 'failed');
});

test('fails closed when a published template has no usable icon instead of silently stripping its thumbnail', () => {
	const templates = [{ slug: 'ready' }, { slug: 'broken' }, { slug: 'missing' }];
	const manifest = {
		ready: {
			source: 'https://example.com/ready.svg',
			path: '/appstore/icons/ready.svg',
			status: 'downloaded' as const,
		},
		broken: { source: 'https://example.com/broken.svg', status: 'failed' as const, error: 'HTTP 503' },
	};

	assert.doesNotThrow(() => assertTemplateIconsAvailable([{ slug: 'ready' }], manifest));
	assert.throws(() => assertTemplateIconsAvailable(templates, manifest), /broken, missing/);
});

test('maps with bounded concurrency while preserving input order', async () => {
	let active = 0;
	let maxActive = 0;
	const output = await mapWithConcurrency([0, 1, 2, 3, 4, 5], 2, async (value) => {
		active += 1;
		maxActive = Math.max(maxActive, active);
		await new Promise((resolve) => setTimeout(resolve, 5 * (6 - value)));
		active -= 1;
		return value * 2;
	});

	assert.equal(maxActive, 2);
	assert.deepEqual(output, [0, 2, 4, 6, 8, 10]);
});

test('rejects invalid concurrency limits before mapping', async () => {
	await assert.rejects(
		() => mapWithConcurrency([1], 0, async (value) => value),
		/concurrency must be a positive integer/,
	);
});
