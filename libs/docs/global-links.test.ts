import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { GLOBAL_DOCS_PATH_PAIRS, getGlobalDocsPathname, getGlobalDocsUrl } from './global-links.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const docsRoot = path.join(repoRoot, 'content/docs');

test('Chinese docs map restructured paths to their canonical global counterparts', () => {
	assert.equal(getGlobalDocsPathname('/docs/advanced/self-hosting/install'), '/docs/self-hosting/install');
	assert.equal(
		getGlobalDocsPathname('/docs/advanced/k8s/getting-started/install-cli'),
		'/docs/k8s/quick-start/install-cli',
	);
	assert.equal(getGlobalDocsPathname('/docs/advanced/k8s/getting-started'), null);
	assert.equal(getGlobalDocsPathname('/docs/advanced/k8s/QA'), '/docs/k8s/QA');
	assert.equal(
		getGlobalDocsPathname('/docs/advanced/system-design/system-architecture'),
		'/docs/system-design/system-architecture',
	);
	assert.equal(getGlobalDocsPathname('/docs/guides/cron-jobs'), '/docs/guides/cronjob');
	assert.equal(
		getGlobalDocsUrl('/docs/advanced/self-hosting/install'),
		'https://sealos.io/docs/self-hosting/install/',
	);
	assert.equal(getGlobalDocsUrl('/docs/advanced/k8s/QA'), 'https://sealos.io/docs/k8s/QA/');
});

test('Chinese docs normalize the root and omit unverified global paths', () => {
	assert.equal(getGlobalDocsPathname('/docs'), '/docs');
	assert.equal(getGlobalDocsPathname('/docs/'), '/docs');
	assert.equal(getGlobalDocsPathname('/docs/index'), '/docs');
	assert.equal(getGlobalDocsUrl('/docs'), 'https://sealos.io/docs/');
	assert.equal(getGlobalDocsPathname('/docs/guides/devbox/develop'), null);
	assert.equal(getGlobalDocsUrl('/docs/guides/devbox/develop'), null);
	assert.equal(getGlobalDocsPathname('/products/database'), null);
	assert.equal(getGlobalDocsUrl('/products/database'), null);
});

test('every explicitly paired Chinese docs route has a real Chinese MDX source', () => {
	assert.equal(GLOBAL_DOCS_PATH_PAIRS.length, 81);
	assert.equal(new Set(GLOBAL_DOCS_PATH_PAIRS.map(([, chinesePath]) => chinesePath)).size, 81);
	for (const [, chinesePath] of GLOBAL_DOCS_PATH_PAIRS) {
		const relativePath = chinesePath === '/docs/index' ? 'index' : chinesePath.slice('/docs/'.length);
		const candidates = [`${relativePath}.zh.mdx`, `${relativePath}/index.zh.mdx`];
		assert.equal(
			candidates.some((candidate) => fs.existsSync(path.join(docsRoot, candidate))),
			true,
			chinesePath,
		);
	}
});
