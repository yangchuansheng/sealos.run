import assert from 'node:assert/strict';
import test from 'node:test';

import { runNotifySiteImageReady } from './notify-site-image-ready.mjs';

const SITE_SHA = 'abcdef1234567890abcdef1234567890abcdef12';
const IMAGE_TAG = 'site-abcdef1';

const BASE_ENV = {
	FEISHU_APP_ID: 'cli_test_app',
	FEISHU_APP_SECRET: 'test-secret-value',
	BLOG_ALERT_CHAT_ID: 'oc_test_chat',
	GITHUB_TOKEN: 'gh-token-value',
	GITHUB_REPOSITORY: 'labring/sealos.run',
	GITHUB_API_URL: 'https://api.github.com',
};

function jsonResponse(body, status = 200) {
	return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function makeExecGit({
	nameStatus = 'A\tcontent/appstore/templates/captae.md\nD\tcontent/appstore/templates/palworld.md\n',
} = {}) {
	const calls = [];
	const execGit = (args) => {
		calls.push(args);
		if (args[0] === 'rev-parse') return `${SITE_SHA}\n`;
		if (args[0] === 'ls-files') {
			return `${['content/appstore/templates/captae.md', 'content/appstore/templates/openclaw.md'].join('\n')}\n`;
		}
		if (args[0] === 'log') return nameStatus;
		throw new Error(`unexpected git args: ${args.join(' ')}`);
	};
	return { execGit, calls };
}

function makeFetchMock({ ghcrExists = true, statuses = [], feishuCode = 0, statusPostStatus = 201 } = {}) {
	const events = [];
	let statusPosts = 0;
	const fetchImpl = async (input, init = {}) => {
		const url = String(input);
		if (url.startsWith('https://ghcr.io/token?')) return jsonResponse({ token: 'ghcr-tok' });
		if (url.startsWith(`https://ghcr.io/v2/labring/sealos.run/manifests/${IMAGE_TAG}`)) {
			if (!ghcrExists) return new Response('missing', { status: 404 });
			return jsonResponse({
				schemaVersion: 2,
				manifests: [{ digest: 'sha256:amd', platform: { os: 'linux', architecture: 'amd64' } }],
			});
		}
		if (url === 'https://ghcr.io/v2/labring/sealos.run/manifests/sha256:amd') {
			return jsonResponse({ config: { digest: 'sha256:cfg' } });
		}
		if (url === 'https://ghcr.io/v2/labring/sealos.run/blobs/sha256:cfg') {
			return jsonResponse({ config: { Labels: { 'io.sealos.site-revision': SITE_SHA } } });
		}
		if (
			url.startsWith('https://api.github.com/') &&
			(init.method ?? 'GET') === 'GET' &&
			url.includes('/statuses')
		) {
			events.push('github:status-get');
			return jsonResponse(statuses);
		}
		if (url === 'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal') {
			events.push('feishu:token');
			return jsonResponse({ code: 0, tenant_access_token: 'tenant-tok' });
		}
		if (url.startsWith('https://open.feishu.cn/open-apis/im/v1/messages')) {
			events.push('feishu:send');
			return jsonResponse({ code: feishuCode, msg: feishuCode === 0 ? 'ok' : 'fail' });
		}
		if (url === `https://api.github.com/repos/labring/sealos.run/statuses/${SITE_SHA}` && init.method === 'POST') {
			events.push('github:status-post');
			statusPosts += 1;
			const body = JSON.parse(String(init.body));
			assert.equal(body.context, 'site-image-ready');
			assert.equal(body.state, 'success');
			return jsonResponse({ id: 1 }, statusPostStatus);
		}
		throw new Error(`unexpected fetch: ${init.method ?? 'GET'} ${url}`);
	};
	return {
		fetchImpl,
		events,
		getStatusPosts: () => statusPosts,
	};
}

test('skips when GHCR image is not built yet and neither notifies nor writes status', async () => {
	const { execGit } = makeExecGit();
	const mock = makeFetchMock({ ghcrExists: false });
	const res = await runNotifySiteImageReady({ env: BASE_ENV, fetchImpl: mock.fetchImpl, execGit });
	assert.equal(res.notified, false);
	assert.match(res.reason, /not ready/i);
	assert.ok(!mock.events.includes('feishu:send'));
	assert.equal(mock.getStatusPosts(), 0);
});

test('skips without sending Feishu when site-image-ready success status already exists', async () => {
	const { execGit } = makeExecGit();
	const mock = makeFetchMock({ statuses: [{ context: 'site-image-ready', state: 'success' }] });
	const res = await runNotifySiteImageReady({ env: BASE_ENV, fetchImpl: mock.fetchImpl, execGit });
	assert.equal(res.notified, false);
	assert.match(res.reason, /already notified/i);
	assert.ok(!mock.events.includes('feishu:send'));
	assert.equal(mock.getStatusPosts(), 0);
});

test('throws on GitHub statuses GET failure rather than treating it as not notified', async () => {
	const { execGit } = makeExecGit();
	const base = makeFetchMock();
	const fetchImpl = async (input, init) => {
		const url = String(input);
		if (url.includes('/statuses') && (init?.method ?? 'GET') === 'GET') {
			return jsonResponse({ message: 'boom' }, 403);
		}
		return base.fetchImpl(input, init);
	};
	await assert.rejects(runNotifySiteImageReady({ env: BASE_ENV, fetchImpl, execGit }), /403/);
});

test('notifies Feishu with image tag, sha, template deltas then records commit status in order', async () => {
	const { execGit } = makeExecGit({
		nameStatus: [
			// git log newest-first: palworld re-added later, so newest entry A wins over older D
			'A\tcontent/appstore/templates/palworld.md',
			'D\tcontent/appstore/templates/palworld.md',
			'A\tcontent/appstore/templates/captae.md',
			'A\tcontent/appstore/templates/openmetadata.md',
		].join('\n'),
	});
	const mock = makeFetchMock();
	let sentText = '';
	const wrappedFetch = async (input, init) => {
		if (String(input).includes('/open-apis/im/v1/messages')) {
			const body = JSON.parse(String(init.body));
			sentText = JSON.parse(body.content).text;
		}
		return mock.fetchImpl(input, init);
	};
	const res = await runNotifySiteImageReady({ env: BASE_ENV, fetchImpl: wrappedFetch, execGit });
	assert.equal(res.notified, true);
	assert.deepEqual(mock.events, ['github:status-get', 'feishu:token', 'feishu:send', 'github:status-post']);
	assert.ok(sentText.includes(IMAGE_TAG));
	assert.ok(sentText.includes(SITE_SHA));
	assert.ok(sentText.includes('模板'));
	assert.ok(sentText.includes('captae'));
	assert.ok(sentText.includes('openmetadata'));
	// palworld newest change is A (re-added), so it must NOT be reported as removed
	const removedLine = sentText.split('\n').find((l) => l.includes('下架')) || '';
	assert.ok(!removedLine.includes('palworld'), `removed line should not contain re-added palworld: ${removedLine}`);
	assert.ok(sentText.includes(`--site-sha ${SITE_SHA}`));
	assert.ok(!sentText.includes('test-secret-value'));
});

test('does NOT write commit status when Feishu delivery fails', async () => {
	const { execGit } = makeExecGit();
	const mock = makeFetchMock({ feishuCode: 230002 });
	await assert.rejects(runNotifySiteImageReady({ env: BASE_ENV, fetchImpl: mock.fetchImpl, execGit }), /230002/);
	assert.ok(mock.events.includes('feishu:send'));
	assert.ok(!mock.events.includes('github:status-post'));
	assert.equal(mock.getStatusPosts(), 0);
});

test('throws when Feishu alert env is missing and never sends or marks status', async () => {
	const { execGit } = makeExecGit();
	const mock = makeFetchMock();
	const env = { ...BASE_ENV, FEISHU_APP_SECRET: '' };
	await assert.rejects(runNotifySiteImageReady({ env, fetchImpl: mock.fetchImpl, execGit }), /FEISHU_APP_SECRET/);
	assert.ok(!mock.events.includes('feishu:send'));
	assert.equal(mock.getStatusPosts(), 0);
});

test('throws when commit status POST is rejected (non-2xx)', async () => {
	const { execGit } = makeExecGit();
	const mock = makeFetchMock({ statusPostStatus: 403 });
	await assert.rejects(runNotifySiteImageReady({ env: BASE_ENV, fetchImpl: mock.fetchImpl, execGit }), /403/);
});
