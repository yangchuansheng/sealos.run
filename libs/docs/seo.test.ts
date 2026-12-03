import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { buildDocsMetadata } from './seo.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('buildDocsMetadata sets canonical, openGraph, twitter, robots without a verification key', () => {
	const meta = buildDocsMetadata({
		url: '/docs/guides/devbox',
		title: 'Devbox 指南',
		description: '云端开发环境',
		locale: 'zh',
	});
	assert.equal(meta.metadataBase?.toString(), 'https://sealos.cn/');
	assert.equal(meta.title, 'Devbox 指南');
	assert.equal(meta.description, '云端开发环境');
	assert.deepEqual(meta.alternates, {
		canonical: '/docs/guides/devbox',
		languages: { zh: '/docs/guides/devbox' },
	});
	assert.equal('verification' in meta, false);
	assert.equal((meta.openGraph as Record<string, unknown>)['url'], 'https://sealos.cn/docs/guides/devbox');
	assert.deepEqual(meta.robots, { index: true, follow: true });

	const noDesc = buildDocsMetadata({
		url: '/docs/advanced/system-design/devbox-architecture',
		title: 'Devbox 架构',
		locale: 'en',
	});
	assert.equal('description' in noDesc, false);
	assert.deepEqual(noDesc.robots, { index: false, follow: true });
});

test('fumadocs i18n sets hideLocale default-locale and placeholder content/docs/index.mdx is deleted', async () => {
	const fumadocsSource = await fs.readFile(path.join(repoRoot, 'libs/i18n/fumadocs.ts'), 'utf8');
	assert.ok(fumadocsSource.includes("hideLocale: 'default-locale'"));
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'content/docs/index.mdx')));

	const docsPage = await fs.readFile(path.join(repoRoot, 'app/[locale]/docs/[[...slug]]/page.tsx'), 'utf8');
	assert.ok(docsPage.includes('source.getPage(params.slug, params.locale)'));
	assert.equal(docsPage.includes('verification'), false);
});
