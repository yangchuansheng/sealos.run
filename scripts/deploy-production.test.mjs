import assert from 'node:assert/strict';
import test from 'node:test';

import {
	buildDesiredDeployment,
	buildPublicDeploymentSummary,
	formatKubectlError,
	isDeploymentCurrent,
	isRolloutComplete,
	verifyProductionEndpoints,
} from './deploy-production.mjs';

function createDeployment() {
	return {
		apiVersion: 'apps/v1',
		kind: 'Deployment',
		metadata: {
			name: 'sealos-run-prod',
			namespace: 'sealos',
			generation: 55,
			resourceVersion: '12345',
			managedFields: [{ manager: 'kubectl-client-side-apply' }],
			annotations: { 'platform.example/note': 'keep-me' },
		},
		spec: {
			replicas: 1,
			template: {
				metadata: {
					annotations: {
						'deploy.cloud.sealos.io/minReplicas': '1',
						'kubectl.kubernetes.io/restartedAt': '2026-12-17T07:11:08.946Z',
					},
				},
				spec: {
					containers: [
						{
							name: 'sealos-run-prod',
							image: 'ghcr.io/labring/sealos.run:site-816ccf0',
							imagePullPolicy: 'Always',
							env: [{ name: 'EXAMPLE_SECRET', value: 'do-not-print' }],
						},
					],
				},
			},
		},
		status: { availableReplicas: 1 },
	};
}

test('formatKubectlError never relays stderr that may contain production secret values', () => {
	const message = formatKubectlError(['replace', '-f', 'deployment.json'], {
		status: 1,
		stderr: Buffer.from('Invalid value: "super-secret-value"'),
	});

	assert.equal(message, 'kubectl replace failed with exit code 1');
	assert.equal(message.includes('super-secret-value'), false);
});

test('public deployment summary omits cluster-derived metadata', () => {
	const summary = buildPublicDeploymentSummary({
		siteSha: 'abcdef0123456789abcdef0123456789abcdef01',
		image: 'ghcr.io/labring/sealos.run:site-abcdef0',
	});

	assert.match(summary, /Deploy site abcdef0123456789abcdef0123456789abcdef01/);
	assert.match(summary, /Requested image: `ghcr\.io\/labring\/sealos\.run:site-abcdef0`/);
	assert.doesNotMatch(summary, /previous image|previous site sha|generation|resourceVersion|rollback timestamp/i);
});

test('buildDesiredDeployment changes only the image and rollout annotations while preserving platform fields', () => {
	const current = createDeployment();
	const desired = buildDesiredDeployment(current, {
		containerName: 'sealos-run-prod',
		image: 'ghcr.io/labring/sealos.run:site-abcdef0',
		siteSha: 'abcdef0123456789abcdef0123456789abcdef01',
		restartedAt: '2026-12-17T08:00:00.000Z',
	});

	assert.equal(desired.metadata.resourceVersion, '12345');
	assert.equal(desired.metadata.annotations['platform.example/note'], 'keep-me');
	assert.equal(desired.metadata.managedFields, undefined);
	assert.equal(desired.status, undefined);
	assert.equal(desired.spec.template.metadata.annotations['deploy.cloud.sealos.io/minReplicas'], '1');
	assert.equal(
		desired.spec.template.metadata.annotations['kubectl.kubernetes.io/restartedAt'],
		'2026-12-17T08:00:00.000Z',
	);
	assert.equal(
		desired.spec.template.metadata.annotations['sealos.run/site-sha'],
		'abcdef0123456789abcdef0123456789abcdef01',
	);
	assert.equal(desired.spec.template.spec.containers[0].image, 'ghcr.io/labring/sealos.run:site-abcdef0');
	assert.equal(desired.spec.template.spec.containers[0].imagePullPolicy, 'Always');
	assert.deepEqual(desired.spec.template.spec.containers[0].env, [{ name: 'EXAMPLE_SECRET', value: 'do-not-print' }]);
	assert.equal(current.spec.template.spec.containers[0].image, 'ghcr.io/labring/sealos.run:site-816ccf0');
});

test('buildDesiredDeployment handles deployments without existing pod-template metadata', () => {
	const current = createDeployment();
	delete current.spec.template.metadata;
	const desired = buildDesiredDeployment(current, {
		containerName: 'sealos-run-prod',
		image: 'ghcr.io/labring/sealos.run:site-abcdef0',
		siteSha: 'abcdef0123456789abcdef0123456789abcdef01',
		restartedAt: '2026-12-17T08:00:00.000Z',
	});

	assert.equal(
		desired.spec.template.metadata.annotations['sealos.run/site-sha'],
		'abcdef0123456789abcdef0123456789abcdef01',
	);
});

test('buildDesiredDeployment fails closed when the target container is missing', () => {
	assert.throws(
		() =>
			buildDesiredDeployment(createDeployment(), {
				containerName: 'missing-container',
				image: 'ghcr.io/labring/sealos.run:site-abcdef0',
				siteSha: 'abcdef0123456789abcdef0123456789abcdef01',
				restartedAt: '2026-12-17T08:00:00.000Z',
			}),
		/container missing-container not found/,
	);
});

test('isRolloutComplete requires the expected image, observed generation, and all replicas ready', () => {
	const deployment = createDeployment();
	const expected = {
		containerName: 'sealos-run-prod',
		image: 'ghcr.io/labring/sealos.run:site-816ccf0',
	};
	deployment.status = {
		observedGeneration: 55,
		updatedReplicas: 1,
		availableReplicas: 1,
		readyReplicas: 1,
		conditions: [{ type: 'Progressing', status: 'True', reason: 'NewReplicaSetAvailable' }],
	};

	assert.equal(isRolloutComplete(deployment, expected), true);
	assert.equal(
		isRolloutComplete(deployment, { ...expected, image: 'ghcr.io/labring/sealos.run:site-abcdef0' }),
		false,
	);
	assert.equal(
		isRolloutComplete({ ...deployment, status: { ...deployment.status, observedGeneration: 54 } }, expected),
		false,
	);
	assert.equal(
		isRolloutComplete({ ...deployment, status: { ...deployment.status, readyReplicas: 0 } }, expected),
		false,
	);
});

test('isRolloutComplete waits for the new ReplicaSet to become available', () => {
	const deployment = createDeployment();
	const expected = {
		containerName: 'sealos-run-prod',
		image: 'ghcr.io/labring/sealos.run:site-816ccf0',
	};
	deployment.status = {
		observedGeneration: 55,
		updatedReplicas: 1,
		availableReplicas: 1,
		readyReplicas: 1,
	};

	assert.equal(isRolloutComplete(deployment, expected), false);
	deployment.status.conditions = [{ type: 'Progressing', status: 'True', reason: 'NewReplicaSetAvailable' }];
	assert.equal(isRolloutComplete(deployment, expected), true);
});

test('isDeploymentCurrent requires both the full site SHA annotation and a completed rollout', () => {
	const deployment = createDeployment();
	const siteSha = 'abcdef0123456789abcdef0123456789abcdef01';
	deployment.spec.template.metadata.annotations['sealos.run/site-sha'] = siteSha;
	deployment.status = {
		observedGeneration: 55,
		updatedReplicas: 1,
		availableReplicas: 1,
		readyReplicas: 1,
		conditions: [{ type: 'Progressing', status: 'True', reason: 'NewReplicaSetAvailable' }],
	};
	const expected = {
		containerName: 'sealos-run-prod',
		image: 'ghcr.io/labring/sealos.run:site-816ccf0',
		siteSha,
	};

	assert.equal(isDeploymentCurrent(deployment, expected), true);
	assert.equal(
		isDeploymentCurrent(
			{
				...deployment,
				spec: { ...deployment.spec, template: { ...deployment.spec.template, metadata: { annotations: {} } } },
			},
			expected,
		),
		false,
	);
	assert.equal(
		isDeploymentCurrent({ ...deployment, status: { ...deployment.status, readyReplicas: 0 } }, expected),
		false,
	);
});

const HOMEPAGE_HTML = [
	'<html><body>',
	'<img src="/_next/static/media/hero.abc.png">',
	'<img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fhero.abc.png&w=1080&q=75">',
	'</body></html>',
].join('');

const DETAIL_HTML = [
	'<html><body>',
	'<img src="/_next/static/media/hero.abc.png">',
	'<img src="/_next/static/media/card.def.png">',
	'</body></html>',
].join('');

function createPageFetchImpl({ templatesBody, status = 200 }) {
	const requests = [];
	const fetchImpl = async (url, options) => {
		requests.push({ url, options });
		const target = String(url);
		if (target.includes('/api/appstore/templates')) {
			return new Response(JSON.stringify(templatesBody), {
				status,
				headers: { 'content-type': 'application/json' },
			});
		}
		if (target.includes('/_next/')) {
			return new Response('x', { status: 200, headers: { 'content-type': 'image/png' } });
		}
		return new Response(target.includes('/agent-desk') ? DETAIL_HTML : HOMEPAGE_HTML, {
			status: 200,
			headers: { 'content-type': 'text/html' },
		});
	};
	return { requests, fetchImpl };
}

test('verifyProductionEndpoints checks the homepage, templates API, and a real template detail route', async () => {
	const { requests, fetchImpl } = createPageFetchImpl({
		templatesBody: { packedTemplates: [['agent-desk', 'Agent Desk']] },
	});

	const result = await verifyProductionEndpoints('https://sealos.cn', fetchImpl);
	assert.deepEqual(result, { templateCount: 1, detailSlug: 'agent-desk', verifiedAssetCount: 3 });
	assert.deepEqual(
		requests.map((request) => request.url),
		[
			'https://sealos.cn/',
			'https://sealos.cn/api/appstore/templates',
			'https://sealos.cn/products/app-store/agent-desk',
			'https://sealos.cn/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fhero.abc.png&w=1080&q=75',
			'https://sealos.cn/_next/static/media/hero.abc.png',
			'https://sealos.cn/_next/static/media/card.def.png',
		],
	);
});

test('verifyProductionEndpoints uses a fresh timeout and cache-bypass key for every request', async () => {
	const siteSha = 'abcdef0123456789abcdef0123456789abcdef01';
	const { requests, fetchImpl } = createPageFetchImpl({
		templatesBody: { packedTemplates: [['agent-desk', 'Agent Desk']] },
	});
	const signals = [];

	await verifyProductionEndpoints('https://sealos.cn', fetchImpl, { siteSha });
	for (const request of requests) {
		signals.push(request.options.signal);
	}
	assert.equal(new Set(signals).size, 6);
	assert.deepEqual(
		requests.map((request) => request.url),
		[
			`https://sealos.cn/?site_sha=${siteSha}`,
			`https://sealos.cn/api/appstore/templates?site_sha=${siteSha}`,
			`https://sealos.cn/products/app-store/agent-desk?site_sha=${siteSha}`,
			`https://sealos.cn/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fhero.abc.png&w=1080&q=75&site_sha=${siteSha}`,
			`https://sealos.cn/_next/static/media/hero.abc.png?site_sha=${siteSha}`,
			`https://sealos.cn/_next/static/media/card.def.png?site_sha=${siteSha}`,
		],
	);
});

test('verifyProductionEndpoints fails closed when a static asset is missing', async () => {
	const requests = [];
	const fetchImpl = async (url) => {
		const target = String(url);
		requests.push(target);
		if (target.includes('/api/appstore/templates')) {
			return new Response(JSON.stringify({ packedTemplates: [['agent-desk', 'Agent Desk']] }), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			});
		}
		if (target === 'https://sealos.cn/_next/static/media/card.def.png') {
			return new Response('gone', { status: 404, headers: { 'content-type': 'text/html' } });
		}
		if (target.includes('/_next/')) {
			return new Response('x', { status: 200, headers: { 'content-type': 'image/png' } });
		}
		return new Response(target.includes('/agent-desk') ? DETAIL_HTML : HOMEPAGE_HTML, {
			status: 200,
			headers: { 'content-type': 'text/html' },
		});
	};

	await assert.rejects(
		() => verifyProductionEndpoints('https://sealos.cn', fetchImpl),
		(error) => {
			assert.match(error.message, /\/_next\/static\/media\/card\.def\.png/);
			assert.match(error.message, /404/);
			return true;
		},
	);
});

test('verifyProductionEndpoints refuses to ship pages whose optimizer urls point at svgs', async () => {
	const requests = [];
	const svgHtml = HOMEPAGE_HTML.replace(
		'/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fhero.abc.png&w=1080&q=75',
		'/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Flogo.svg&w=640&q=75',
	);
	const fetchImpl = async (url) => {
		const target = String(url);
		requests.push(target);
		if (target.includes('/api/appstore/templates')) {
			return new Response(JSON.stringify({ packedTemplates: [['agent-desk', 'Agent Desk']] }), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			});
		}
		return new Response(target.endsWith('/agent-desk') ? DETAIL_HTML : svgHtml, {
			status: 200,
			headers: { 'content-type': 'text/html' },
		});
	};

	await assert.rejects(() => verifyProductionEndpoints('https://sealos.cn', fetchImpl), /SVG/);
	assert.equal(requests.filter((url) => url.includes('/_next/')).length, 0, 'svg defects fail before asset probing');
});

test('verifyProductionEndpoints fails closed on HTTP errors and empty template catalogs', async () => {
	await assert.rejects(
		() => verifyProductionEndpoints('https://sealos.cn', async () => new Response('down', { status: 503 })),
		/homepage verification failed/,
	);
	await assert.rejects(
		() =>
			verifyProductionEndpoints('https://sealos.cn', async (url) =>
				url.endsWith('/api/appstore/templates')
					? new Response(JSON.stringify({ packedTemplates: [] }), { status: 200 })
					: new Response('ok', { status: 200 }),
			),
		/templates API returned no templates/,
	);
});

test('verifyProductionEndpoints checks only image media and never treats woff2 font preloads as images', async () => {
	const htmlWithFontPreload = `<html><head><link rel="preload" as="font" type="font/woff2" href="/_next/static/media/font.abc123.woff2" crossorigin></head><body>${HOMEPAGE_HTML}</body></html>`;
	const probedAssetUrls = [];
	const fetchImpl = async (url) => {
		const target = String(url);
		if (target.includes('/api/appstore/templates')) {
			return new Response(JSON.stringify({ packedTemplates: [['agent-desk', 'Agent Desk']] }), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			});
		}
		if (target.includes('/_next/')) {
			probedAssetUrls.push(target);
			if (target.includes('.woff2')) {
				return new Response('font-bytes', { status: 200, headers: { 'content-type': 'font/woff2' } });
			}
			return new Response('img-bytes', { status: 200, headers: { 'content-type': 'image/png' } });
		}
		return new Response(target.includes('/agent-desk') ? DETAIL_HTML : htmlWithFontPreload, {
			status: 200,
			headers: { 'content-type': 'text/html' },
		});
	};

	const result = await verifyProductionEndpoints('https://sealos.cn', fetchImpl);
	assert.equal(result.templateCount, 1);
	assert.ok(
		probedAssetUrls.every((url) => !url.includes('.woff2')),
		'woff2 font preloads must not be probed or validated as images',
	);
	assert.ok(probedAssetUrls.length > 0, 'image assets from HTML must still be verified');
});

test('verifyProductionEndpoints prioritizes optimizer urls if the asset budget is capped', async () => {
	const mediaTags = Array.from({ length: 65 }, (_, i) => `<img src="/_next/static/media/m${i}.png">`).join('');
	const optimizerTags = [
		'<img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fm0.png&amp;w=640&amp;q=75">',
		'<img src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fm1.png&amp;w=1080&amp;q=75">',
	].join('');
	const html = `<html><body>${mediaTags}${optimizerTags}</body></html>`;
	const probedAssetUrls = [];
	const fetchImpl = async (url) => {
		const target = String(url);
		if (target.includes('/api/appstore/templates')) {
			return new Response(JSON.stringify({ packedTemplates: [['agent-desk', 'Agent Desk']] }), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			});
		}
		if (target.includes('/_next/')) {
			probedAssetUrls.push(target);
			return new Response('img', { status: 200, headers: { 'content-type': 'image/png' } });
		}
		return new Response(target.includes('/agent-desk') ? DETAIL_HTML : html, {
			status: 200,
			headers: { 'content-type': 'text/html' },
		});
	};

	const siteSha = 'abcdef0123456789abcdef0123456789abcdef01';
	await verifyProductionEndpoints('https://sealos.cn', fetchImpl, { siteSha });
	const probedOptimizer = probedAssetUrls.filter((url) => url.includes('/_next/image?'));
	assert.equal(probedOptimizer.length, 2, 'both optimizer urls must be verified ahead of overflowing static media');
	assert.ok(
		probedOptimizer.every((url) => url.includes(`&site_sha=${siteSha}`) && !url.includes('?site_sha=')),
		'optimizer asset URLs append site_sha with & without corrupting w/q params',
	);
});
