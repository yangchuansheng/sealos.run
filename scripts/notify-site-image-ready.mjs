import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { readFeishuAlertConfig, sendFeishuTextAlert } from '../libs/monitoring/feishu-alert.ts';
import { hasImageForRevision } from './site-image-status.mjs';

const STATUS_CONTEXT = 'site-image-ready';

function defaultExecGit(args) {
	return execFileSync('git', args, { encoding: 'utf8' });
}

function formatSlugList(slugs) {
	if (slugs.length === 0) return '无';
	const head = slugs.slice(0, 10).join('、');
	return slugs.length > 10 ? `${head} 等 ${slugs.length} 个` : head;
}

function summarizeTemplateChanges(execGit) {
	const lsOut = String(execGit(['ls-files', 'content/appstore/templates/*.md'])).trim();
	const templateCount = lsOut ? lsOut.split('\n').filter(Boolean).length : 0;

	// `git log` lists newest commits first; the first state seen per slug is its latest action.
	const logOut = String(
		execGit([
			'log',
			'--since=24 hours ago',
			'--diff-filter=ADR',
			'--name-status',
			'--pretty=format:',
			'--',
			'content/appstore/templates/',
		]),
	).trim();
	const latestBySlug = new Map();
	if (logOut) {
		for (const line of logOut.split('\n')) {
			const parts = line.trim().split(/\s+/u);
			if (parts.length < 2) continue;
			const [state, filePath] = parts;
			if (state !== 'A' && state !== 'D') continue;
			const base = path.basename(filePath);
			if (!base.endsWith('.md')) continue;
			const slug = base.slice(0, -3);
			if (!latestBySlug.has(slug)) {
				latestBySlug.set(slug, state);
			}
		}
	}
	const added = [];
	const removed = [];
	for (const [slug, state] of latestBySlug) {
		if (state === 'A') added.push(slug);
		else removed.push(slug);
	}
	return { templateCount, added: added.sort(), removed: removed.sort() };
}

export async function runNotifySiteImageReady({ env = process.env, fetchImpl = fetch, execGit = defaultExecGit } = {}) {
	const siteSha = String(execGit(['rev-parse', 'HEAD'])).trim();
	if (!/^[0-9a-f]{40}$/u.test(siteSha)) {
		throw new Error(`Unexpected git HEAD SHA: ${siteSha.slice(0, 12)}`);
	}
	const imageName = env.IMAGE_NAME?.trim() || 'ghcr.io/labring/sealos.run';
	const imageTag = `site-${siteSha.slice(0, 7)}`;

	const imageExists = await hasImageForRevision({ imageName, imageTag, siteSha, fetchImpl });
	if (!imageExists) {
		return { notified: false, reason: 'image not ready in GHCR', siteSha, imageTag };
	}

	const githubToken = env.GITHUB_TOKEN?.trim();
	if (!githubToken) {
		throw new Error('GITHUB_TOKEN is required to read and write commit statuses');
	}
	const repo = (env.GITHUB_REPOSITORY?.trim() || 'labring/sealos.run').trim();
	if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u.test(repo)) {
		throw new Error(`Invalid GITHUB_REPOSITORY: ${repo}`);
	}
	const apiUrl = (env.GITHUB_API_URL?.trim() || 'https://api.github.com').replace(/\/+$/u, '');
	const ghHeaders = {
		authorization: `Bearer ${githubToken}`,
		accept: 'application/vnd.github+json',
	};

	const statusesRes = await fetchImpl(`${apiUrl}/repos/${repo}/commits/${siteSha}/statuses?per_page=100`, {
		headers: ghHeaders,
		signal: AbortSignal.timeout(15_000),
	});
	if (!statusesRes.ok) {
		throw new Error(`GitHub commit statuses GET failed (HTTP ${statusesRes.status})`);
	}
	const statuses = await statusesRes.json();
	if (Array.isArray(statuses) && statuses.some((s) => s?.context === STATUS_CONTEXT && s?.state === 'success')) {
		return { notified: false, reason: 'already notified', siteSha, imageTag };
	}

	const feishuConfig = readFeishuAlertConfig(env);
	if (!feishuConfig) {
		const missing = ['FEISHU_APP_ID', 'FEISHU_APP_SECRET', 'BLOG_ALERT_CHAT_ID'].filter((k) => !env[k]?.trim());
		throw new Error(`Feishu alert disabled: missing env vars ${missing.join(', ')}`);
	}

	const { templateCount, added, removed } = summarizeTemplateChanges(execGit);
	const fullImage = `${imageName}:${imageTag}`;
	const text = [
		'[官网镜像已就绪，待确认上线]',
		`镜像：${fullImage}`,
		`v1 提交：${siteSha}`,
		`应用商店模板：${templateCount} 款`,
		`近 24 小时模板新增：${formatSlugList(added)}`,
		`近 24 小时模板下架：${formatSlugList(removed)}`,
		'确认上线方式（任选其一）：',
		`1. 在 Claude 会话里回复「部署 ${imageTag} 上线」；`,
		`2. 在本机私有仓库根目录执行：backup_dir=$(mktemp -d /tmp/sealos-run-prod-deploy.XXXXXX) && chmod 700 "$backup_dir" && KUBECONFIG="$HOME/.kube/night-hzh.yaml" node scripts/deploy-production.mjs --image ${fullImage} --site-sha ${siteSha} --backup-dir "$backup_dir" --timeout 480 --poll-interval 5`,
	].join('\n');

	await sendFeishuTextAlert(feishuConfig, text, fetchImpl);

	const statusRes = await fetchImpl(`${apiUrl}/repos/${repo}/statuses/${siteSha}`, {
		method: 'POST',
		headers: { ...ghHeaders, 'content-type': 'application/json' },
		body: JSON.stringify({
			state: 'success',
			context: STATUS_CONTEXT,
			description: `Image ${imageTag} built and notified on Feishu`,
		}),
		signal: AbortSignal.timeout(15_000),
	});
	if (!statusRes.ok) {
		throw new Error(`GitHub commit status POST failed (HTTP ${statusRes.status})`);
	}

	return { notified: true, reason: 'notified', siteSha, imageTag };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	try {
		const result = await runNotifySiteImageReady();
		console.log(JSON.stringify({ notified: result.notified, reason: result.reason, imageTag: result.imageTag }));
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exit(1);
	}
}
