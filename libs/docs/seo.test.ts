import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL } from '../seo/site.ts';
import { buildDocsJsonLd, buildDocsMetadata, formatDocsTitle } from './seo.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('formatDocsTitle appends brand and docs suffix without duplication', () => {
	assert.equal(formatDocsTitle('Devbox 指南'), 'Devbox 指南 - Sealos 文档');
	assert.equal(formatDocsTitle('Sealos 快速入门'), 'Sealos 快速入门 - 文档');
	assert.equal(formatDocsTitle('文档中心'), '文档中心 - Sealos');
	assert.equal(formatDocsTitle('Sealos 文档中心'), 'Sealos 文档中心');
	assert.equal(formatDocsTitle('   '), 'Sealos 文档');
});

test('buildDocsMetadata sets formatted title, canonical, openGraph images, twitter card, robots without verification', () => {
	const meta = buildDocsMetadata({
		url: '/docs/guides/devbox',
		title: 'Devbox 指南',
		description: '云端开发环境',
		locale: 'zh',
	});
	assert.equal(meta.metadataBase?.toString(), 'https://sealos.cn/');
	assert.equal(meta.title, 'Devbox 指南 - Sealos 文档');
	assert.equal(meta.description, '云端开发环境');
	assert.deepEqual(meta.alternates, {
		canonical: '/docs/guides/devbox',
		languages: {
			'zh-CN': '/docs/guides/devbox',
			zh: '/docs/guides/devbox',
			en: 'https://sealos.io/docs/guides/devbox/',
			'x-default': 'https://sealos.io/docs/guides/devbox/',
		},
	});
	assert.equal('verification' in meta, false);
	const og = meta.openGraph as Record<string, unknown>;
	assert.equal(og['url'], 'https://sealos.cn/docs/guides/devbox');
	assert.equal(og['title'], 'Devbox 指南 - Sealos 文档');
	assert.deepEqual(og['images'], [DEFAULT_OG_IMAGE]);
	const twitter = meta.twitter as Record<string, unknown>;
	assert.equal(twitter['card'], 'summary_large_image');
	assert.equal(twitter['title'], 'Devbox 指南 - Sealos 文档');
	assert.deepEqual(twitter['images'], [DEFAULT_OG_IMAGE_URL]);
	assert.deepEqual(meta.robots, { index: true, follow: true });

	const unmappedMeta = buildDocsMetadata({
		url: '/docs/guides/devbox/develop',
		title: 'Develop',
		locale: 'zh',
	});
	assert.equal('en' in (unmappedMeta.alternates?.languages ?? {}), false);
	assert.equal('x-default' in (unmappedMeta.alternates?.languages ?? {}), false);

	const noDesc = buildDocsMetadata({
		url: '/docs/advanced/system-design/devbox-architecture',
		title: 'Devbox 架构',
		locale: 'en',
	});
	assert.equal('description' in noDesc, false);
	assert.deepEqual(noDesc.robots, { index: false, follow: true });
});

test('buildDocsJsonLd emits TechArticle and deduplicated BreadcrumbList', () => {
	const nested = buildDocsJsonLd({
		url: '/docs/guides/devbox/quickstart',
		title: '快速开始',
		description: '5 分钟创建 Devbox',
		breadcrumbs: [
			{ name: '使用指南', url: '/docs/guides' },
			{ name: 'Devbox', url: '/docs/guides/devbox' },
			{ name: '重复当前页', url: '/docs/guides/devbox/quickstart' },
		],
	});
	assert.equal(nested['@context'], 'https://schema.org');
	assert.equal(nested['@graph'].length, 2);
	const [article, breadcrumb] = nested['@graph'];
	assert.ok(article && 'headline' in article);
	assert.ok(breadcrumb && 'itemListElement' in breadcrumb);
	assert.equal(article['@type'], 'TechArticle');
	assert.equal(article.headline, '快速开始');
	assert.equal(article.url, 'https://sealos.cn/docs/guides/devbox/quickstart');
	assert.equal(article.description, '5 分钟创建 Devbox');
	assert.equal(article.image, DEFAULT_OG_IMAGE_URL);
	assert.equal(breadcrumb['@type'], 'BreadcrumbList');
	assert.deepEqual(breadcrumb.itemListElement, [
		{ '@type': 'ListItem', position: 1, name: '首页', item: 'https://sealos.cn' },
		{ '@type': 'ListItem', position: 2, name: '文档中心', item: 'https://sealos.cn/docs' },
		{ '@type': 'ListItem', position: 3, name: '使用指南', item: 'https://sealos.cn/docs/guides' },
		{ '@type': 'ListItem', position: 4, name: 'Devbox', item: 'https://sealos.cn/docs/guides/devbox' },
		{
			'@type': 'ListItem',
			position: 5,
			name: '快速开始',
			item: 'https://sealos.cn/docs/guides/devbox/quickstart',
		},
	]);

	const root = buildDocsJsonLd({
		url: '/docs',
		title: '文档首页',
	});
	const [rootArticle, rootBreadcrumb] = root['@graph'];
	assert.ok(rootArticle && 'headline' in rootArticle);
	assert.ok(rootBreadcrumb && 'itemListElement' in rootBreadcrumb);
	assert.equal('description' in rootArticle, false);
	assert.deepEqual(rootBreadcrumb.itemListElement, [
		{ '@type': 'ListItem', position: 1, name: '首页', item: 'https://sealos.cn' },
		{ '@type': 'ListItem', position: 2, name: '文档首页', item: 'https://sealos.cn/docs' },
	]);
});

test('fumadocs i18n sets hideLocale default-locale, docs page renders JSON-LD, and placeholder content/docs/index.mdx is deleted', async () => {
	const fumadocsSource = await fs.readFile(path.join(repoRoot, 'libs/i18n/fumadocs.ts'), 'utf8');
	assert.ok(fumadocsSource.includes("hideLocale: 'default-locale'"));
	assert.ok(fumadocsSource.includes("search: '搜索文档'") && fumadocsSource.includes("toc: '本页目录'"));
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'content/docs/index.mdx')));

	const docsLayoutShared = await fs.readFile(path.join(repoRoot, 'libs/docs/layout.shared.tsx'), 'utf8');
	assert.ok(docsLayoutShared.includes("title: 'Sealos 文档'"));
	assert.equal(docsLayoutShared.includes('Sealos Docs'), false);

	const docsRootMeta = await fs.readFile(path.join(repoRoot, 'content/docs/meta.json'), 'utf8');
	assert.ok(docsRootMeta.includes('"private-cloud"'), 'root docs meta.json must expose private-cloud subtree');

	const docsPage = await fs.readFile(path.join(repoRoot, 'app/[locale]/docs/[[...slug]]/page.tsx'), 'utf8');
	assert.ok(docsPage.includes('source.getPage(params.slug, params.locale)'));
	assert.ok(docsPage.includes('const jsonLd = buildDocsJsonLd('));
	assert.ok(docsPage.includes("type='application/ld+json'"));
	assert.ok(docsPage.includes('dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}'));
	assert.equal(docsPage.includes('verification'), false);
	assert.equal(
		docsPage.includes('getDesktopDownloads'),
		false,
		'docs pages must not fetch inline desktop installers',
	);
	assert.ok(docsPage.includes('<DocsMobileDownloadBar'));
	assert.ok(docsPage.includes('<DocsConversionCta'));
	assert.ok(docsPage.includes('<DocsTocCta'));

	const docsCta = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/docs/components/DocsConversionCta.tsx'),
		'utf8',
	);
	const sharedConversionCta = await fs.readFile(
		path.join(repoRoot, 'libs/components/DesktopConversionCta.tsx'),
		'utf8',
	);
	const consoleLinks = await fs.readFile(path.join(repoRoot, 'libs/utils/console-links.ts'), 'utf8');
	assert.ok(docsCta.includes('<DesktopConversionCta'), 'DocsConversionCta must render shared DesktopConversionCta');
	assert.equal(
		sharedConversionCta.includes('<DownloadButtons'),
		false,
		'DesktopConversionCta must route to /downloads instead of rendering inline DownloadButtons',
	);
	assert.ok(
		sharedConversionCta.includes("downloadsHref = '/downloads'") &&
			sharedConversionCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'DesktopConversionCta must link to /downloads with unified ¥10 reward copy',
	);
	assert.ok(
		consoleLinks.includes('https://cloud.sealos.run/?openapp=system-template'),
		'libs/utils/console-links.ts must preserve frozen TEMPLATE_CENTER_URL',
	);
	assert.ok(
		sharedConversionCta.includes("href='/products/app-store'"),
		'DesktopConversionCta must link to /products/app-store',
	);
	assert.ok(
		sharedConversionCta.includes("data-track='template_click'"),
		'DesktopConversionCta must preserve template_click tracking for optional desktop deeplink',
	);
	assert.equal(
		docsCta.includes('TEMPLATE_CENTER_URL') || /桌面端|体验金|300\+/.test(docsCta),
		false,
		'DocsConversionCta/DocsTocCta must remove console CTAs, direct installers, and banned copy',
	);
	assert.ok(
		docsCta.includes("href='/downloads?from=/docs'") && docsCta.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'DocsTocCta and DocsMobileDownloadBar must route cleanly to /downloads?from=/docs with exact reward copy',
	);
});
