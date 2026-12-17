#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { appendFile, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const RESTARTED_AT_ANNOTATION = 'kubectl.kubernetes.io/restartedAt';
const SITE_SHA_ANNOTATION = 'sealos.run/site-sha';

function findContainer(deployment, containerName) {
	const container = deployment?.spec?.template?.spec?.containers?.find((entry) => entry.name === containerName);
	if (!container) {
		throw new Error(`container ${containerName} not found in deployment`);
	}
	return container;
}

function normalizeForComparison(deployment, containerName) {
	const normalized = structuredClone(deployment);
	delete normalized.status;
	if (normalized.metadata) {
		delete normalized.metadata.managedFields;
	}

	const container = findContainer(normalized, containerName);
	delete container.image;

	const templateMetadata = normalized.spec?.template?.metadata;
	if (templateMetadata?.annotations) {
		delete templateMetadata.annotations[RESTARTED_AT_ANNOTATION];
		delete templateMetadata.annotations[SITE_SHA_ANNOTATION];
		if (Object.keys(templateMetadata.annotations).length === 0) {
			delete templateMetadata.annotations;
		}
	}
	if (templateMetadata && Object.keys(templateMetadata).length === 0) {
		delete normalized.spec.template.metadata;
	}

	return normalized;
}

export function buildDesiredDeployment(current, { containerName, image, siteSha, restartedAt }) {
	if (!/^[0-9a-f]{40}$/u.test(siteSha)) {
		throw new Error(`site SHA must be a full 40-character commit hash: ${siteSha}`);
	}

	const desired = structuredClone(current);
	const container = findContainer(desired, containerName);
	container.image = image;

	const templateMetadata = desired.spec.template.metadata ?? {};
	templateMetadata.annotations ??= {};
	templateMetadata.annotations[RESTARTED_AT_ANNOTATION] = restartedAt;
	templateMetadata.annotations[SITE_SHA_ANNOTATION] = siteSha;
	desired.spec.template.metadata = templateMetadata;

	delete desired.status;
	if (desired.metadata) {
		delete desired.metadata.managedFields;
	}

	const before = JSON.stringify(normalizeForComparison(current, containerName));
	const after = JSON.stringify(normalizeForComparison(desired, containerName));
	if (before !== after) {
		throw new Error('deployment mutation guard failed: unrelated fields changed');
	}

	return desired;
}

export function isRolloutComplete(deployment, { containerName, image }) {
	const container = deployment?.spec?.template?.spec?.containers?.find((entry) => entry.name === containerName);
	if (container?.image !== image) {
		return false;
	}

	const generation = deployment?.metadata?.generation ?? 0;
	const observedGeneration = deployment?.status?.observedGeneration ?? 0;
	const replicas = deployment?.spec?.replicas ?? 1;
	const updatedReplicas = deployment?.status?.updatedReplicas ?? 0;
	const availableReplicas = deployment?.status?.availableReplicas ?? 0;
	const readyReplicas = deployment?.status?.readyReplicas ?? 0;

	return (
		observedGeneration >= generation &&
		updatedReplicas === replicas &&
		availableReplicas === replicas &&
		readyReplicas === replicas
	);
}

export function isDeploymentCurrent(deployment, { containerName, image, siteSha }) {
	const deployedSiteSha = deployment?.spec?.template?.metadata?.annotations?.[SITE_SHA_ANNOTATION];
	return deployedSiteSha === siteSha && isRolloutComplete(deployment, { containerName, image });
}

async function fetchEndpoint(label, url, fetchImpl) {
	try {
		return await fetchImpl(url, {
			cache: 'no-store',
			headers: { 'cache-control': 'no-cache' },
			signal: AbortSignal.timeout(30_000),
		});
	} catch (error) {
		throw new Error(
			`${label} verification request failed: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
}

export async function verifyProductionEndpoints(baseUrl, fetchImpl = fetch, { siteSha } = {}) {
	const base = baseUrl.replace(/\/+$/u, '');
	const cacheQuery = siteSha ? `?site_sha=${encodeURIComponent(siteSha)}` : '';

	const homepage = await fetchEndpoint('homepage', `${base}/${cacheQuery}`, fetchImpl);
	if (!homepage.ok) {
		throw new Error(`homepage verification failed: HTTP ${homepage.status}`);
	}

	const templatesResponse = await fetchEndpoint(
		'templates API',
		`${base}/api/appstore/templates${cacheQuery}`,
		fetchImpl,
	);
	if (!templatesResponse.ok) {
		throw new Error(`templates API verification failed: HTTP ${templatesResponse.status}`);
	}
	const payload = await templatesResponse.json();
	const templates = payload?.packedTemplates;
	if (!Array.isArray(templates) || templates.length === 0) {
		throw new Error('templates API returned no templates');
	}

	const detailSlug = templates[0]?.[0];
	if (typeof detailSlug !== 'string' || detailSlug.length === 0) {
		throw new Error('templates API returned an invalid first template slug');
	}

	const detail = await fetchEndpoint(
		`template detail ${detailSlug}`,
		`${base}/products/app-store/${encodeURIComponent(detailSlug)}${cacheQuery}`,
		fetchImpl,
	);
	if (!detail.ok) {
		throw new Error(`template detail verification failed for ${detailSlug}: HTTP ${detail.status}`);
	}

	return { templateCount: templates.length, detailSlug };
}

export function formatKubectlError(args, error) {
	const exitCode = error?.status ?? error?.code ?? 'unknown';
	return `kubectl ${args[0]} failed with exit code ${exitCode}`;
}

function runKubectl(args) {
	try {
		return execFileSync('kubectl', args, {
			encoding: 'utf8',
			env: process.env,
			stdio: ['ignore', 'pipe', 'pipe'],
			timeout: 60_000,
		});
	} catch (error) {
		throw new Error(formatKubectlError(args, error));
	}
}

function getDeployment(namespace, deploymentName) {
	const output = runKubectl([
		'get',
		'deployment',
		deploymentName,
		'-n',
		namespace,
		'-o',
		'json',
		'--request-timeout=30s',
	]);
	return JSON.parse(output);
}

async function appendSummary(message) {
	const summaryPath = process.env.GITHUB_STEP_SUMMARY;
	if (!summaryPath) {
		console.log(message);
		return;
	}
	await appendFile(summaryPath, `${message}\n`, { encoding: 'utf8' });
}

function parseDeployArgs(argv) {
	const { values } = parseArgs({
		args: argv,
		allowPositionals: false,
		options: {
			namespace: { type: 'string', default: 'sealos' },
			deployment: { type: 'string', default: 'sealos-run-prod' },
			container: { type: 'string', default: 'sealos-run-prod' },
			image: { type: 'string' },
			'site-sha': { type: 'string' },
			'base-url': { type: 'string', default: 'https://sealos.cn' },
			'backup-dir': {
				type: 'string',
				default: path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), 'sealos-run-prod-deploy'),
			},
			timeout: { type: 'string', default: '600' },
			'poll-interval': { type: 'string', default: '5' },
			'check-only': { type: 'boolean', default: false },
			force: { type: 'boolean', default: false },
		},
	});

	if (!values.image || !values['site-sha']) {
		throw new Error('--image and --site-sha are required');
	}

	return {
		namespace: values.namespace,
		deployment: values.deployment,
		container: values.container,
		image: values.image,
		siteSha: values['site-sha'],
		baseUrl: values['base-url'],
		backupDir: values['backup-dir'],
		timeoutSeconds: Number(values.timeout),
		pollIntervalSeconds: Number(values['poll-interval']),
		checkOnly: values['check-only'],
		force: values.force,
	};
}

async function main() {
	const args = parseDeployArgs(process.argv.slice(2));
	if (!/^[0-9a-f]{40}$/u.test(args.siteSha)) {
		throw new Error(`site SHA must be a full 40-character commit hash: ${args.siteSha}`);
	}
	if (!Number.isFinite(args.timeoutSeconds) || args.timeoutSeconds <= 0) {
		throw new Error('--timeout must be a positive number');
	}
	if (!Number.isFinite(args.pollIntervalSeconds) || args.pollIntervalSeconds <= 0) {
		throw new Error('--poll-interval must be a positive number');
	}

	if (args.checkOnly) {
		const current = getDeployment(args.namespace, args.deployment);
		const shouldDeploy =
			args.force ||
			!isDeploymentCurrent(current, { containerName: args.container, image: args.image, siteSha: args.siteSha });
		if (process.env.GITHUB_OUTPUT) {
			await appendFile(process.env.GITHUB_OUTPUT, `should_deploy=${shouldDeploy ? 'true' : 'false'}\n`, {
				encoding: 'utf8',
			});
		}
		console.log(shouldDeploy ? 'Deployment is required.' : 'Production already runs the requested site revision.');
		return;
	}

	const current = getDeployment(args.namespace, args.deployment);
	const currentContainer = findContainer(current, args.container);
	const previousSiteSha = current.spec?.template?.metadata?.annotations?.[SITE_SHA_ANNOTATION] ?? 'none';
	const restartedAt = new Date().toISOString();

	await appendSummary(
		[
			`### Deploy site ${args.siteSha}`,
			'',
			`- Previous image: \`${currentContainer.image}\``,
			`- Previous site SHA: \`${previousSiteSha}\``,
			`- Previous generation: \`${current.metadata.generation}\``,
			`- Previous resourceVersion: \`${current.metadata.resourceVersion}\``,
			`- Rollback timestamp: \`${restartedAt}\``,
		].join('\n'),
	);

	const desired = buildDesiredDeployment(current, {
		containerName: args.container,
		image: args.image,
		siteSha: args.siteSha,
		restartedAt,
	});

	await mkdir(args.backupDir, { recursive: true });
	const backupPath = path.join(args.backupDir, 'deployment-before.json');
	const desiredPath = path.join(args.backupDir, 'deployment-desired.json');
	await writeFile(backupPath, `${JSON.stringify(current, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
	await writeFile(desiredPath, `${JSON.stringify(desired, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });

	try {
		runKubectl(['replace', '-f', desiredPath, '--request-timeout=60s']);
	} finally {
		await rm(desiredPath, { force: true });
	}

	const deadline = Date.now() + args.timeoutSeconds * 1000;
	let latest = current;
	while (Date.now() < deadline) {
		latest = getDeployment(args.namespace, args.deployment);
		if (isRolloutComplete(latest, { containerName: args.container, image: args.image })) {
			break;
		}
		await delay(args.pollIntervalSeconds * 1000);
	}

	if (!isRolloutComplete(latest, { containerName: args.container, image: args.image })) {
		throw new Error(`rollout did not complete within ${args.timeoutSeconds}s`);
	}

	await appendSummary(
		[
			'',
			`- New image: \`${args.image}\``,
			`- New generation: \`${latest.metadata.generation}\``,
			`- Rollout ready: \`${latest.status.readyReplicas}/${latest.spec.replicas}\``,
		].join('\n'),
	);

	const http = await verifyProductionEndpoints(args.baseUrl, fetch, { siteSha: args.siteSha });
	await appendSummary(`- HTTP verification: \`${http.templateCount}\` templates, detail \`${http.detailSlug}\` OK`);
	console.log(`Deployed ${args.image} (${args.siteSha}); rollout and HTTP verification passed.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	main().catch((error) => {
		console.error(`Deployment failed: ${error instanceof Error ? error.message : String(error)}`);
		process.exitCode = 1;
	});
}
