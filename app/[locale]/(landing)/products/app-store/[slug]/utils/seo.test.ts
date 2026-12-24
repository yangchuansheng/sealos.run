import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { AppStoreTemplate } from '@/libs/appstore/types';
import { registerTsxTestHooks } from '../../../../../../../scripts/register-tsx-hooks.ts';

function makeTemplate(overrides: Partial<AppStoreTemplate> = {}): AppStoreTemplate {
	return {
		slug: 'dify',
		templateName: 'dify',
		title: 'Dify',
		description: 'Dify 是一个开源的大模型应用开发平台，可用于构建 AI Agent、工作流和 RAG 应用。',
		category: 'ai',
		github: 'https://github.com/langgenius/dify',
		website: 'https://dify.ai/',
		thumbnail: '/appstore/icons/dify.svg',
		screenshot: '/appstore/screenshots/dify.webp',
		inputs: [],
		starsText: '120K Stars',
		starsCount: 120000,
		...overrides,
	};
}

describe('app-store detail seo', () => {
	let tsxHooks: ReturnType<typeof registerTsxTestHooks> | undefined;
	let buildAppDetailJsonLd: typeof import('./seo.ts').buildAppDetailJsonLd;
	let buildAppDetailMetaDescription: typeof import('./seo.ts').buildAppDetailMetaDescription;
	let buildAppDetailMetadata: typeof import('./seo.ts').buildAppDetailMetadata;

	before(async () => {
		tsxHooks = registerTsxTestHooks();
		({ buildAppDetailJsonLd, buildAppDetailMetaDescription, buildAppDetailMetadata } = await import('./seo.ts'));
	});

	after(() => {
		tsxHooks?.deregister();
	});

	test('buildAppDetailMetadata uses https://sealos.cn canonical, trims description <= 160 chars, and includes OG image only when screenshot exists', () => {
		const longDesc = '非常长的中文应用简介'.repeat(20);
		const dify = makeTemplate({ description: longDesc });
		const meta = buildAppDetailMetadata(dify, 'zh');

		assert.equal(meta.metadataBase?.toString(), 'https://sealos.cn/');
		assert.equal(meta.title, 'Dify 一键部署与使用指南 - Sealos 应用商店');
		assert.equal(meta.alternates?.canonical, '/products/app-store/dify');
		assert.deepEqual(meta.alternates?.languages, {
			'zh-CN': '/products/app-store/dify',
			zh: '/products/app-store/dify',
			en: 'https://sealos.io/products/app-store/dify/',
			'x-default': 'https://sealos.io/products/app-store/dify/',
		});
		assert.ok((meta.description ?? '').length <= 160);
		assert.deepEqual(meta.openGraph?.images, ['https://sealos.cn/appstore/og/dify.jpg']);
		assert.equal(meta.openGraph?.url, 'https://sealos.cn/products/app-store/dify');

		const chrome = makeTemplate({
			slug: 'chrome',
			templateName: 'chrome',
			title: 'Chrome',
			category: 'tool',
			screenshot: undefined,
		});
		const chromeMeta = buildAppDetailMetadata(chrome, 'zh');
		assert.equal(chromeMeta.openGraph?.images, undefined);
		assert.equal(chromeMeta.alternates?.languages?.['en'], 'https://sealos.io/products/app-store/chrome/');

		const maibot = makeTemplate({
			slug: 'maibot',
			templateName: 'MaiBot',
			title: 'MaiBot',
			category: 'ai',
		});
		const maibotMeta = buildAppDetailMetadata(maibot, 'zh');
		assert.equal(maibotMeta.alternates?.languages?.['en'], 'https://sealos.io/products/app-store/maibot/');
		assert.equal(maibotMeta.alternates?.languages?.['x-default'], 'https://sealos.io/products/app-store/maibot/');
		assert.equal(maibotMeta.title, 'MaiBot 使用指南与维护说明 - Sealos 应用商店');
		assert.equal(
			String(maibotMeta.title).includes('一键部署'),
			false,
			'circuit-broken template metadata title must not advertise one-click deploy',
		);
		assert.ok(
			(maibotMeta.description ?? '').includes('维护中'),
			'circuit-broken template metadata description must explain maintenance status',
		);
	});

	test('buildAppDetailMetaDescription enriches short descriptions and clamps long ones within 70-115 chars', () => {
		const shortDesc = buildAppDetailMetaDescription(
			makeTemplate({ slug: 'halo', title: 'Halo', category: 'blog', description: '强大易用的开源建站工具' }),
		);
		assert.ok(
			shortDesc.length >= 70 && shortDesc.length <= 115,
			`unexpected shortDesc length: ${shortDesc.length}`,
		);
		assert.ok(shortDesc.includes('Halo') && shortDesc.includes('博客'));

		const mediumDesc = buildAppDetailMetaDescription(
			makeTemplate({
				slug: 'wordpress',
				title: 'WordPress',
				category: 'blog',
				description:
					'WordPress 是一款功能强大、易于使用的开源内容管理系统，可用于发布网站、新闻、博客和其他互联网内容。',
			}),
		);
		assert.ok(
			mediumDesc.length >= 70 && mediumDesc.length <= 115,
			`unexpected mediumDesc length: ${mediumDesc.length}`,
		);

		const longDesc = buildAppDetailMetaDescription(
			makeTemplate({ description: '这是一段很长的中文应用介绍用于测试裁剪上限。'.repeat(10) }),
		);
		assert.equal(longDesc.length, 115);
		assert.ok(longDesc.endsWith('…'));
	});

	test('buildAppDetailMetadata maps audited special App Store routes to global en and x-default alternates', () => {
		for (const slug of ['astrbot', 'deepseek-harness', 'maibot', 'postgrest']) {
			const meta = buildAppDetailMetadata(makeTemplate({ slug, templateName: slug }), 'zh');
			assert.deepEqual(meta.alternates?.languages, {
				'zh-CN': `/products/app-store/${slug}`,
				zh: `/products/app-store/${slug}`,
				en: `https://sealos.io/products/app-store/${slug}/`,
				'x-default': `https://sealos.io/products/app-store/${slug}/`,
			});
		}

		const invalidMeta = buildAppDetailMetadata(
			makeTemplate({ slug: 'fastgpt-pro', templateName: 'fastgpt-pro' }),
			'zh',
		);
		assert.deepEqual(invalidMeta.alternates?.languages, {
			'zh-CN': '/products/app-store/fastgpt-pro',
			zh: '/products/app-store/fastgpt-pro',
		});
	});

	test('buildAppDetailJsonLd builds SoftwareApplication + BreadcrumbList + FAQPage with mixed-case installUrl and optional screenshot/sameAs', () => {
		const reactiveResume = makeTemplate({
			slug: 'reactive-resume',
			templateName: 'Reactive-Resume',
			title: 'Reactive-Resume',
			category: 'tool',
			github: 'https://github.com/AmruthPillai/Reactive-Resume',
			website: 'https://rxresu.me/',
			screenshot: '/appstore/screenshots/reactive-resume.webp',
		});

		const graph = buildAppDetailJsonLd(reactiveResume)['@graph'] as Array<Record<string, unknown>>;
		assert.deepEqual(
			graph.map((node) => node['@type']),
			['SoftwareApplication', 'BreadcrumbList', 'FAQPage'],
		);

		const software = graph[0];
		assert.equal(
			software?.['installUrl'],
			'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3DReactive-Resume',
		);
		assert.equal(software?.['image'], 'https://sealos.cn/appstore/og/reactive-resume.jpg');
		assert.equal(software?.['screenshot'], 'https://sealos.cn/appstore/screenshots/reactive-resume.webp');
		assert.deepEqual(software?.['sameAs'], [
			'https://rxresu.me/',
			'https://github.com/AmruthPillai/Reactive-Resume',
		]);

		const kodcloud = makeTemplate({
			slug: 'kodcloud',
			templateName: 'kodcloud',
			title: 'KodCloud',
			category: 'storage',
			github: undefined,
			website: 'https://kodcloud.com/',
			screenshot: undefined,
		});
		const kodGraph = buildAppDetailJsonLd(kodcloud)['@graph'] as Array<Record<string, unknown>>;
		const kodSoftware = kodGraph[0];
		assert.equal(kodSoftware?.['image'], undefined);
		assert.equal(kodSoftware?.['screenshot'], undefined);
		assert.deepEqual(kodSoftware?.['sameAs'], ['https://kodcloud.com/']);
	});

	test('buildAppDetailMetadata, buildAppDetailMetaDescription, and buildAppDetailJsonLd stay neutral and omit installUrl for circuit-broken templates', () => {
		for (const variant of [
			{ slug: 'maibot', templateName: 'maibot', title: 'MaiBot' },
			{ slug: 'maibot', templateName: 'MaiBot', title: 'MaiBot' },
			{ slug: 'custom-slug', templateName: 'MaiBot', title: 'MaiBot' },
			{ slug: 'maibot-custom-slug', templateName: 'maibot', title: 'MaiBot' },
		]) {
			const maibot = makeTemplate({
				...variant,
				description:
					'MaiBot 是开源的大语言模型数字伴侣，提供多 Bot 宿主、浏览器管理面板、持久记忆、插件和即时通讯平台适配能力。',
				category: 'ai',
				github: 'https://github.com/MaiM-with-u/MaiBot',
				website: 'https://docs.mai-mai.org/',
			});

			const meta = buildAppDetailMetadata(maibot, 'zh');
			assert.equal(meta.title, 'MaiBot 使用指南与维护说明 - Sealos 应用商店');
			assert.equal(String(meta.description ?? '').includes('一键部署'), false);
			assert.ok(String(meta.description ?? '').includes('维护升级中'));
			assert.ok((meta.description ?? '').length >= 70 && (meta.description ?? '').length <= 115);

			const graph = buildAppDetailJsonLd(maibot)['@graph'] as Array<Record<string, unknown>>;
			assert.deepEqual(
				graph.map((node) => node['@type']),
				['SoftwareApplication', 'BreadcrumbList', 'FAQPage'],
			);

			const software = graph[0];
			assert.equal(software && 'installUrl' in software, false, 'circuit-broken template must omit installUrl');
			assert.equal(software?.['url'], `https://sealos.cn/products/app-store/${variant.slug}`);
			assert.deepEqual(software?.['sameAs'], [
				'https://docs.mai-mai.org/',
				'https://github.com/MaiM-with-u/MaiBot',
			]);

			const faqNode = graph[2];
			const mainEntity = faqNode?.['mainEntity'] as Array<{
				name: string;
				acceptedAnswer: { text: string };
			}>;
			assert.equal(mainEntity.length, 4);
			assert.ok(mainEntity[0]?.acceptedAnswer.text.includes('维护升级中'));
			assert.ok(mainEntity[0]?.acceptedAnswer.text.includes('下载并打开 Sealos'));
		}

		const astrbot = makeTemplate({
			slug: 'astrbot',
			templateName: 'astrbot',
			title: 'AstrBot',
		});
		const astrbotGraph = buildAppDetailJsonLd(astrbot)['@graph'] as Array<Record<string, unknown>>;
		assert.equal(
			astrbotGraph[0]?.['installUrl'],
			'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dastrbot',
		);
	});

	test('buildAppDetailMetadata applies H4 overrides for treatment slugs while keeping circuit-broken templates neutral', () => {
		const tickMeta = buildAppDetailMetadata(
			makeTemplate({ slug: 'tick-stock-panel', templateName: 'tick-stock-panel', title: 'Tick Stock Panel' }),
			'zh',
		);
		assert.equal(tickMeta.title, 'Tick Stock Panel 一键部署指南：A股量化研究工作台 - Sealos');
		assert.ok((tickMeta.description ?? '').includes('A股量化研究工作台'));

		const caddyMeta = buildAppDetailMetadata(
			makeTemplate({ slug: 'caddy', templateName: 'caddy', title: 'Caddy', category: 'tool' }),
			'zh',
		);
		assert.equal(caddyMeta.title, 'Caddy 中文部署教程：自动 HTTPS 反向代理一键上线 - Sealos');
		assert.ok((caddyMeta.description ?? '').includes('中文操作步骤'));
	});
});
