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
	let buildAppDetailMetadata: typeof import('./seo.ts').buildAppDetailMetadata;

	before(async () => {
		tsxHooks = registerTsxTestHooks();
		({ buildAppDetailJsonLd, buildAppDetailMetadata } = await import('./seo.ts'));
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
	});

	test('buildAppDetailJsonLd builds SoftwareApplication + BreadcrumbList with mixed-case installUrl and optional screenshot/sameAs', () => {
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
			['SoftwareApplication', 'BreadcrumbList'],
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
});
