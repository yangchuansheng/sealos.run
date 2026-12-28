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
	const newReplicaSetAvailable = deployment?.status?.conditions?.some(
		(condition) =>
			condition.type === 'Progressing' &&
			condition.status === 'True' &&
			condition.reason === 'NewReplicaSetAvailable',
	);

	return (
		observedGeneration >= generation &&
		updatedReplicas === replicas &&
		availableReplicas === replicas &&
		readyReplicas === replicas &&
		newReplicaSetAvailable === true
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

const MEDIA_URL_PATTERN = /\/_next\/static\/media\/[^\s"'<>\\),]+/gu;
const OPTIMIZER_URL_PATTERN = /\/_next\/image\?[^\s"'<>\\]+/gu;
const IMAGE_MEDIA_EXT_PATTERN = /\.(?:png|jpe?g|webp|gif|avif|svg|ico|bmp|tiff?)$/iu;
const MAX_VERIFIED_ASSETS = 60;
const ASSET_VERIFY_CONCURRENCY = 8;

function stripHtmlEscapeResidue(url) {
	const decoded = url.replaceAll('&amp;', '&');
	return decoded.replace(/&(?:amp|am|a)?$/u, '');
}

function dedupeUrls(html, pattern, { stripTrailingComma = false } = {}) {
	const normalized = html.replaceAll('\\/', '/');
	const seen = new Set();
	const urls = [];
	for (const match of normalized.matchAll(pattern)) {
		let candidate = stripHtmlEscapeResidue(match[0] ?? '');
		if (stripTrailingComma) {
			candidate = candidate.replace(/,+$/u, '');
		}
		if (!seen.has(candidate)) {
			seen.add(candidate);
			urls.push(candidate);
		}
	}
	return urls;
}

export function extractPageAssetUrls(html) {
	const mediaUrls = dedupeUrls(html, MEDIA_URL_PATTERN).filter((url) => {
		const pathOnly = url.split(/[?#]/u, 1)[0] ?? url;
		return IMAGE_MEDIA_EXT_PATTERN.test(pathOnly);
	});
	const optimizerUrls = dedupeUrls(html, OPTIMIZER_URL_PATTERN, { stripTrailingComma: true }).filter((url) =>
		url.startsWith('/_next/image?'),
	);
	return { mediaUrls, optimizerUrls };
}

export function findSvgOptimizerUrls(optimizerUrls) {
	const hits = [];
	for (const candidate of optimizerUrls) {
		let target = null;
		try {
			target = new URL(candidate, 'https://example.invalid').searchParams.get('url');
		} catch {
			target = null;
		}
		if (!target) {
			continue;
		}
		const bare = target.split(/[?#]/u, 1)[0] ?? target;
		let decoded = bare;
		try {
			decoded = decodeURIComponent(bare);
		} catch {
			decoded = bare;
		}
		if (decoded.toLowerCase().endsWith('.svg')) {
			hits.push(candidate);
		}
	}
	return hits;
}

async function mapWithConcurrency(items, limit, worker) {
	const results = new Array(items.length);
	let cursor = 0;
	const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (cursor < items.length) {
			const index = cursor;
			cursor += 1;
			results[index] = await worker(items[index]);
		}
	});
	await Promise.all(runners);
	return results;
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

	const [homepageHtml, detailHtml] = await Promise.all([homepage.text(), detail.text()]);
	const homepageAssets = extractPageAssetUrls(homepageHtml);
	const detailAssets = extractPageAssetUrls(detailHtml);
	const allOptimizerUrls = [...homepageAssets.optimizerUrls, ...detailAssets.optimizerUrls];
	const svgOptimizerUrls = findSvgOptimizerUrls(allOptimizerUrls);
	if (svgOptimizerUrls.length > 0) {
		throw new Error(
			`SVG must not be served through the image optimizer; found ${svgOptimizerUrls.length} offending url(s), e.g. ${svgOptimizerUrls[0]}`,
		);
	}

	const assets = [...new Set([...allOptimizerUrls, ...homepageAssets.mediaUrls, ...detailAssets.mediaUrls])].slice(
		0,
		MAX_VERIFIED_ASSETS,
	);
	await mapWithConcurrency(assets, ASSET_VERIFY_CONCURRENCY, async (assetPath) => {
		// 优化器 URL 自带 query（/_next/image?...），site_sha 参数必须改用 & 拼接，否则 query 会坏。
		const assetCacheQuery =
			cacheQuery === '' ? '' : assetPath.includes('?') ? `&${cacheQuery.slice(1)}` : cacheQuery;
		const assetResponse = await fetchEndpoint(
			`static asset ${assetPath}`,
			`${base}${assetPath}${assetCacheQuery}`,
			fetchImpl,
		);
		const contentType = (assetResponse.headers.get('content-type') ?? '').toLowerCase();
		if (!assetResponse.ok || !contentType.startsWith('image/')) {
			const reason = assetResponse.ok
				? `content-type ${contentType || 'missing'}`
				: `HTTP ${assetResponse.status}`;
			throw new Error(`asset verification failed for ${assetPath}: ${reason}`);
		}
		await assetResponse.arrayBuffer().catch(() => {});
	});

	return { templateCount: templates.length, detailSlug, verifiedAssetCount: assets.length };
}

export function formatKubectlError(args, error) {
	const exitCode = error?.status ?? error?.code ?? 'unknown';
	return `kubectl ${args[0]} failed with exit code ${exitCode}`;
}

export function buildPublicDeploymentSummary({ siteSha, image }) {
	return [
		`### Deploy site ${siteSha}`,
		'',
		`- Requested image: \`${image}\``,
		'- Previous Deployment metadata is not written to public logs.',
	].join('\n');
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
	const restartedAt = new Date().toISOString();

	await appendSummary(buildPublicDeploymentSummary({ siteSha: args.siteSha, image: args.image }));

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

	const http = await verifyProductionEndpoints(args.baseUrl, fetch, { siteSha: args.siteSha });
	await appendSummary(
		[
			'',
			'- Rollout: ready',
			`- HTTP verification: \`${http.templateCount}\` templates, detail \`${http.detailSlug}\` OK`,
		].join('\n'),
	);
	console.log(`Deployed ${args.image} (${args.siteSha}); rollout and HTTP verification passed.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	main().catch((error) => {
		console.error(`Deployment failed: ${error instanceof Error ? error.message : String(error)}`);
		process.exitCode = 1;
	});
}
