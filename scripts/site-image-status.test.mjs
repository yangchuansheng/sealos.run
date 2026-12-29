import assert from 'node:assert/strict';
import test from 'node:test';

import { hasImageForRevision } from './site-image-status.mjs';

const SITE_SHA = '2e87ae0ca8414240b57759be021f21bfe3cfd4e0';
const IMAGE_NAME = 'ghcr.io/labring/sealos.run';
const IMAGE_TAG = 'site-2e87ae0';

function jsonResponse(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' },
	});
}

function makeGhcrFetch(options = {}) {
	const manifestStatus = options.manifestStatus ?? 200;
	const label = 'label' in options ? options.label : SITE_SHA;
	const calls = [];
	const fetchImpl = async (input, init) => {
		const url = String(input);
		const headers = new Headers(init?.headers);
		calls.push({ url, auth: headers.get('authorization') });
		if (url.startsWith('https://ghcr.io/token?')) {
			return jsonResponse({ token: 'ghcr-pull-token' });
		}
		if (url === `https://ghcr.io/v2/labring/sealos.run/manifests/${IMAGE_TAG}`) {
			if (manifestStatus === 404) return new Response('not found', { status: 404 });
			if (manifestStatus !== 200) return jsonResponse({ errors: [{ code: 'INTERNAL' }] }, manifestStatus);
			return jsonResponse({
				schemaVersion: 2,
				manifests: [
					{ digest: 'sha256:win', platform: { os: 'windows', architecture: 'amd64' } },
					{ digest: 'sha256:amd', platform: { os: 'linux', architecture: 'amd64' } },
				],
			});
		}
		if (url === 'https://ghcr.io/v2/labring/sealos.run/manifests/sha256:amd') {
			return jsonResponse({ schemaVersion: 2, config: { digest: 'sha256:cfg-amd' } });
		}
		if (url === 'https://ghcr.io/v2/labring/sealos.run/blobs/sha256:cfg-amd') {
			return jsonResponse({
				config: { Labels: label === undefined ? {} : { 'io.sealos.site-revision': label } },
			});
		}
		return new Response(`unexpected url ${url}`, { status: 500 });
	};
	return { fetchImpl, calls };
}

test('resolves linux/amd64 child manifest and matches io.sealos.site-revision label', async () => {
	const { fetchImpl, calls } = makeGhcrFetch();
	const ok = await hasImageForRevision({ imageName: IMAGE_NAME, imageTag: IMAGE_TAG, siteSha: SITE_SHA, fetchImpl });
	assert.equal(ok, true);
	assert.ok(calls.length >= 4);
	assert.ok(calls.every((c) => c.url.startsWith('https://ghcr.io/token?') || c.auth === 'Bearer ghcr-pull-token'));
});

test('returns false when revision label differs from siteSha', async () => {
	const { fetchImpl } = makeGhcrFetch({ label: 'f'.repeat(40) });
	assert.equal(
		await hasImageForRevision({ imageName: IMAGE_NAME, imageTag: IMAGE_TAG, siteSha: SITE_SHA, fetchImpl }),
		false,
	);
});

test('returns false when revision label is absent', async () => {
	const { fetchImpl } = makeGhcrFetch({ label: undefined });
	assert.equal(
		await hasImageForRevision({ imageName: IMAGE_NAME, imageTag: IMAGE_TAG, siteSha: SITE_SHA, fetchImpl }),
		false,
	);
});

test('returns false when tag manifest is 404', async () => {
	const { fetchImpl } = makeGhcrFetch({ manifestStatus: 404 });
	assert.equal(
		await hasImageForRevision({ imageName: IMAGE_NAME, imageTag: IMAGE_TAG, siteSha: SITE_SHA, fetchImpl }),
		false,
	);
});

test('throws on non-404 GHCR manifest failure instead of treating it as missing', async () => {
	const { fetchImpl } = makeGhcrFetch({ manifestStatus: 500 });
	await assert.rejects(
		hasImageForRevision({ imageName: IMAGE_NAME, imageTag: IMAGE_TAG, siteSha: SITE_SHA, fetchImpl }),
		/500/,
	);
});

test('never includes the bearer token in thrown error messages', async () => {
	const { fetchImpl } = makeGhcrFetch({ manifestStatus: 500 });
	await assert.rejects(
		hasImageForRevision({ imageName: IMAGE_NAME, imageTag: IMAGE_TAG, siteSha: SITE_SHA, fetchImpl }),
		(err) => {
			assert.ok(err instanceof Error);
			assert.ok(!err.message.includes('ghcr-pull-token'));
			return true;
		},
	);
});
