import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { registerTsxTestHooks } from '../../scripts/register-tsx-hooks.ts';
import { BLOG_CATEGORY_SEO_META, buildBlogCategoryMetadata } from '../blog/category-seo.ts';
import { COMPARE_PAGES } from '../compare/registry.ts';
import { buildDocsMetadata, formatDocsTitle } from '../docs/seo.ts';
import {
	BAIDU_TITLE_MAX_GBK_BYTES,
	buildBaiduDateUpdateMeta,
	buildStaticRouteBaiduDateUpdateMeta,
	formatBaiduDateUpdate,
	getBaiduGbkByteLength,
} from './baidu.ts';
import { buildChangelogPageTitle, CHANGELOG_META } from './changelog.ts';
import { buildCompareDetailMetadata, buildCompareHubMetadata } from './compare.ts';
import { DOWNLOADS_META } from './downloads.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const ISO_CST_DATE_UPDATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/u;

test('formatBaiduDateUpdate converts authoritative timestamps to CST ISO-8601 and omits invalid or missing inputs without fallback', () => {
	assert.equal(formatBaiduDateUpdate('2026-12-10'), '2026-12-10T00:00:00+08:00');
	assert.equal(formatBaiduDateUpdate('2026-1-5'), '2026-01-05T00:00:00+08:00');
	assert.equal(formatBaiduDateUpdate('2026-12-08T11:50:00Z'), '2026-12-08T19:50:00+08:00');
	assert.equal(formatBaiduDateUpdate('2026-12-08T23:57:42Z'), '2026-12-09T07:57:42+08:00');
	assert.equal(formatBaiduDateUpdate('2026-12-10T10:30:45+08:00'), '2026-12-10T10:30:45+08:00');
	assert.equal(formatBaiduDateUpdate(new Date('2026-12-10T04:00:00Z')), '2026-12-10T12:00:00+08:00');

	assert.equal(formatBaiduDateUpdate(undefined), undefined);
	assert.equal(formatBaiduDateUpdate(''), undefined);
	assert.equal(formatBaiduDateUpdate('2026-02-31'), undefined);
	assert.equal(formatBaiduDateUpdate('2026-11-30 10:20:30'), undefined);
	assert.equal(formatBaiduDateUpdate('not-a-date'), undefined);
	assert.equal(formatBaiduDateUpdate(new Date('invalid')), undefined);

	assert.deepEqual(buildBaiduDateUpdateMeta('2026-12-10'), { dateUpdate: '2026-12-10T00:00:00+08:00' });
	assert.equal(buildBaiduDateUpdateMeta(undefined), undefined);
	assert.equal(buildBaiduDateUpdateMeta('invalid'), undefined);
});

test('buildStaticRouteBaiduDateUpdateMeta resolves curated static sitemap timestamps and rejects unknown routes', () => {
	for (const routePath of [
		'/',
		'/downloads',
		'/changelog',
		'/compare',
		'/products',
		'/products/devbox',
		'/products/database',
		'/products/app-store',
		'/products/aiproxy',
		'/products/oss',
		'/products/launchpad',
		'/pricing/payg',
		'/private-cloud',
		'/solutions',
		'/about-us',
		'/showcase',
		'/use-cases',
		'/blog',
		'/legal/privacy-policy',
		'/legal/terms-of-service',
		'/legal/cookie-policy',
	]) {
		const meta = buildStaticRouteBaiduDateUpdateMeta(routePath);
		assert.ok(meta?.['dateUpdate'], `static route ${routePath} must resolve dateUpdate`);
		assert.match(meta['dateUpdate'], ISO_CST_DATE_UPDATE_PATTERN);
	}

	assert.deepEqual(
		buildStaticRouteBaiduDateUpdateMeta('/products/'),
		buildStaticRouteBaiduDateUpdateMeta('/products'),
	);
	assert.equal(buildStaticRouteBaiduDateUpdateMeta('/nonexistent-route'), undefined);
});

test('getBaiduGbkByteLength measures ASCII as 1 byte, BMP CJK/fullwidth as 2 bytes, and astral characters as 4 bytes', () => {
	assert.equal(getBaiduGbkByteLength(''), 0);
	assert.equal(getBaiduGbkByteLength('Sealos'), 6);
	assert.equal(getBaiduGbkByteLength('中文'), 4);
	assert.equal(getBaiduGbkByteLength('Sealos 对比（2026）'), 19);
	assert.equal(getBaiduGbkByteLength('\u{1F600}'), 4);
});

test('metadata builders emit Baidu dateUpdate from real timestamps and keep titles within 64 GBK bytes', async () => {
	const compareHub = buildCompareHubMetadata(true);
	assert.match(String(compareHub.other?.['dateUpdate'] ?? ''), ISO_CST_DATE_UPDATE_PATTERN);
	assert.ok(
		getBaiduGbkByteLength(String(compareHub.title)) <= BAIDU_TITLE_MAX_GBK_BYTES,
		`/compare title exceeds 64 GBK bytes: ${String(compareHub.title)}`,
	);

	for (const entry of COMPARE_PAGES) {
		const meta = buildCompareDetailMetadata(entry, true);
		assert.match(String(meta.other?.['dateUpdate'] ?? ''), ISO_CST_DATE_UPDATE_PATTERN);
		assert.ok(
			getBaiduGbkByteLength(entry.seo.title) <= BAIDU_TITLE_MAX_GBK_BYTES,
			`/compare/${entry.slug} title (${getBaiduGbkByteLength(entry.seo.title)}B) exceeds 64 GBK bytes: ${entry.seo.title}`,
		);
	}

	assert.ok(getBaiduGbkByteLength(DOWNLOADS_META.title) <= BAIDU_TITLE_MAX_GBK_BYTES);
	assert.ok(getBaiduGbkByteLength(CHANGELOG_META.title) <= BAIDU_TITLE_MAX_GBK_BYTES);
	assert.ok(getBaiduGbkByteLength(buildChangelogPageTitle(99)) <= BAIDU_TITLE_MAX_GBK_BYTES);

	const docsWithDate = buildDocsMetadata({
		url: '/docs/private-cloud',
		title: 'Sealos 私有云部署流程',
		locale: 'zh',
		lastModified: new Date('2026-12-10T01:00:00Z'),
	});
	assert.equal(docsWithDate.other?.['dateUpdate'], '2026-12-10T09:00:00+08:00');
	const docsWithoutDate = buildDocsMetadata({
		url: '/docs/private-cloud',
		title: 'Sealos 私有云部署流程',
		locale: 'zh',
	});
	assert.equal(
		docsWithoutDate.other,
		undefined,
		'docs without lastModified must omit dateUpdate instead of fabricating',
	);

	for (const [slug, catMeta] of Object.entries(BLOG_CATEGORY_SEO_META)) {
		assert.ok(
			getBaiduGbkByteLength(catMeta.title) <= BAIDU_TITLE_MAX_GBK_BYTES,
			`blog category ${slug} title (${getBaiduGbkByteLength(catMeta.title)}B) exceeds 64 GBK bytes: ${catMeta.title}`,
		);
	}
	const catWithDate = buildBlogCategoryMetadata({
		categorySlug: 'ai-agent',
		postCount: 3,
		locale: 'zh',
		latestPostDate: '2026-12-09',
	});
	assert.equal(catWithDate.other?.['dateUpdate'], '2026-12-09T00:00:00+08:00');
	const catWithoutDate = buildBlogCategoryMetadata({
		categorySlug: 'ai-agent',
		postCount: 3,
		locale: 'zh',
	});
	assert.equal(catWithoutDate.other, undefined);

	const hooks = registerTsxTestHooks();
	try {
		const appSeo = (await import(
			'../../app/[locale]/(landing)/products/app-store/[slug]/utils/seo.ts'
		)) as typeof import('../../app/[locale]/(landing)/products/app-store/[slug]/utils/seo.ts');
		const appMetaWithDate = appSeo.buildAppDetailMetadata(
			{
				slug: 'dify',
				templateName: 'dify',
				title: 'Dify',
				description: '开源大模型应用开发平台',
				category: 'ai',
				updatedAt: '2026-12-08T12:00:00Z',
				inputs: [],
			},
			'zh',
		);
		assert.equal(appMetaWithDate.other?.['dateUpdate'], '2026-12-08T20:00:00+08:00');

		const appMetaWithoutDate = appSeo.buildAppDetailMetadata(
			{
				slug: 'dify',
				templateName: 'dify',
				title: 'Dify',
				description: '开源大模型应用开发平台',
				category: 'ai',
				inputs: [],
			},
			'zh',
		);
		assert.equal(appMetaWithoutDate.other, undefined);
	} finally {
		hooks.deregister();
	}
});

test('all key landing, use-case, paginated blog, app-store, and Chinese docs titles obey Baidu <=64 GBK bytes limit', async () => {
	const useCasesConfig = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/utils/use-cases.config.ts'),
		'utf8',
	);
	const deepseekConfig = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/deepseek-harness/utils/cluster.config.ts'),
		'utf8',
	);
	const uuConfig = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/use-cases/uu-remote-alternative/utils/config.ts'),
		'utf8',
	);
	const blogPaginated = await fs.readFile(
		path.join(repoRoot, 'app/[locale]/(landing)/blog/page/[page]/page.tsx'),
		'utf8',
	);

	const checkedSnippets: Array<[string, RegExp, string]> = [
		['use-cases hub', /title:\s*'([^']+)'/, useCasesConfig],
		['use-cases/deepseek-harness', /title:\s*'([^']+)'/, deepseekConfig],
		['use-cases/uu-remote-alternative', /title:\s*'([^']+)'/, uuConfig],
		['blog paginated', /const title = `([^`]+)`/, blogPaginated],
	];

	for (const [label, pattern, source] of checkedSnippets) {
		const match = pattern.exec(source);
		assert.ok(match?.[1], `failed to extract title for ${label}`);
		const rendered = match[1].replace(/\$\{parsedPage\}/gu, '99');
		const bytes = getBaiduGbkByteLength(rendered);
		assert.ok(bytes <= BAIDU_TITLE_MAX_GBK_BYTES, `${label} title (${bytes}B) exceeds 64 GBK bytes: ${rendered}`);
	}

	const templateDir = path.join(repoRoot, 'content/appstore/templates');
	const templateFiles = (await fs.readdir(templateDir)).filter((name) => name.endsWith('.md'));
	assert.ok(templateFiles.length > 300, 'expected full app-store template catalog');
	for (const fileName of templateFiles) {
		const content = await fs.readFile(path.join(templateDir, fileName), 'utf8');
		const titleMatch = /^title:\s*(.+)$/m.exec(content);
		assert.ok(titleMatch?.[1], `${fileName} must declare title`);
		const rawTitle = titleMatch[1].trim().replace(/^["']|["']$/g, '');
		const fullTitle = `${rawTitle} 一键部署与使用指南 - Sealos 应用商店`;
		const bytes = getBaiduGbkByteLength(fullTitle);
		assert.ok(
			bytes <= BAIDU_TITLE_MAX_GBK_BYTES,
			`app-store ${fileName} title (${bytes}B) exceeds 64 GBK bytes: ${fullTitle}`,
		);
	}

	const docsEntries = await fs.readdir(path.join(repoRoot, 'content/docs'), {
		recursive: true,
		withFileTypes: true,
	});
	for (const entry of docsEntries) {
		if (!entry.isFile() || !entry.name.endsWith('.zh.mdx')) continue;
		const fullPath = path.join(entry.parentPath, entry.name);
		const content = await fs.readFile(fullPath, 'utf8');
		const fm = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(content)?.[1] ?? '';
		const seoTitle = /^seoTitle:\s*(.+)$/m
			.exec(fm)?.[1]
			?.trim()
			.replace(/^["']|["']$/g, '');
		const docTitle = /^title:\s*(.+)$/m
			.exec(fm)?.[1]
			?.trim()
			.replace(/^["']|["']$/g, '');
		const formatted = formatDocsTitle(seoTitle || docTitle || '');
		const bytes = getBaiduGbkByteLength(formatted);
		assert.ok(
			bytes <= BAIDU_TITLE_MAX_GBK_BYTES,
			`doc ${path.relative(repoRoot, fullPath)} title (${bytes}B) exceeds 64 GBK bytes: ${formatted}`,
		);
	}
});

test('#123 unifies open-source and commercial cluster scale copy across private-cloud docs, feature-list docs, and landing comparison table', async () => {
	const [privateCloudDoc, featureListDoc, comparisonSection] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'content/docs/private-cloud/index.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'content/docs/guides/feature-list.zh.mdx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/(landing)/private-cloud/sections/ComparisonSection.tsx'), 'utf8'),
	]);

	assert.ok(privateCloudDoc.includes('适合 5 台以下测试集群使用'));
	assert.ok(privateCloudDoc.includes('这是推荐测试规模，不是技术节点上限'));
	assert.ok(privateCloudDoc.includes('商业版不限制集群数量'));
	assert.ok(privateCloudDoc.includes('单集群节点规模需根据业务负载、可用区容量与 SLA 进行评估'));
	assert.equal(privateCloudDoc.includes('集群规模不限'), false);
	assert.equal(privateCloudDoc.includes('128台物理机'), false);
	assert.equal(
		privateCloudDoc.includes('oss-install.sh'),
		false,
		'private-cloud doc must not reference removed 404 oss-install.sh',
	);
	assert.equal(privateCloudDoc.includes('```ts'), false, 'private-cloud shell commands must not use ts code fence');
	assert.equal(
		privateCloudDoc.includes('ghfast.top'),
		false,
		'private-cloud root install doc must not pipe unverified third-party mirrors to bash',
	);
	assert.ok(
		privateCloudDoc.includes(
			'```bash\ncurl -fsSL https://raw.githubusercontent.com/labring/sealos/main/scripts/cloud/install-v5.1.sh -o /tmp/install-v5.1.sh && bash /tmp/install-v5.1.sh\n```',
		),
		'private-cloud doc must provide the verified official download-then-execute install-v5.1.sh bash command',
	);

	assert.match(
		featureListDoc,
		/module:\s*'适合集群'[\s\S]{0,120}openSource:\s*'5 台以下'[\s\S]{0,120}privateCloud:\s*'集群数量不限；单集群按需规划'/u,
	);
	assert.match(
		comparisonSection,
		/component:\s*'适合集群'[\s\S]{0,220}openSource:\s*'推荐 5 台以下测试集群'[\s\S]{0,100}privateCloud:\s*'集群数量不限；单集群按需规划'/u,
	);
	assert.equal(comparisonSection.includes('集群规模不限'), false);
});
