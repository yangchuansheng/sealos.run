import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { load as loadYaml } from 'js-yaml';
import ts from 'typescript';
import { syncAppstoreIcons } from './sync-appstore-icons.mjs';

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(import.meta.dirname, '..');

const REQUIRED_COLLECTIONS = ['aiproxy-models', 'appstore', 'blog', 'docs', 'github-metadata'] as const;
const REQUIRED_BLOG_FILES = [
	'database-on-kubernetes.zh.mdx',
	'deepseek-bot-hosting-cost-comparison.zh.mdx',
	'deepseek-bot-memory-database-rate-limit.zh.mdx',
	'deepseek-harness-blue-whale-guide.zh.mdx',
	'deepseek-whale-persona-diary-template.zh.mdx',
	'deploy-deepseek-qq-bot-astrbot-napcat.zh.mdx',
	'devops-ci-cd.zh.mdx',
	'docker-security-best-practices.en.mdx',
	'docker-security-best-practices.zh.mdx',
	'kubernetes-cluster-management.en.mdx',
	'kubernetes-cluster-management.zh.mdx',
	'microservices-architecture.zh.mdx',
	'monitoring-and-observability.zh.mdx',
] as const;

type WorkflowDoc = {
	on?: {
		push?: {
			branches?: string[];
		};
		schedule?: Array<{
			cron?: string;
		}>;
		workflow_dispatch?: unknown;
	};
	jobs?: Record<
		string,
		{
			environment?: unknown;
			permissions?: Record<string, string>;
			steps?: Array<{
				name?: string;
				uses?: string;
				with?: Record<string, unknown>;
				run?: string;
			}>;
		}
	>;
};

async function assertRequiredContentLayout(contentRoot: string) {
	const contentDirs = await fs.readdir(contentRoot);
	for (const requiredDir of REQUIRED_COLLECTIONS) {
		assert.ok(contentDirs.includes(requiredDir), `missing migrated collection ${requiredDir}`);
	}

	const blogFiles = await fs.readdir(path.join(contentRoot, 'blog'));
	assert.ok(blogFiles.length >= REQUIRED_BLOG_FILES.length);
	for (const requiredFile of REQUIRED_BLOG_FILES) {
		assert.ok(blogFiles.includes(requiredFile), `missing migrated blog file ${requiredFile}`);
	}
}

test('migrated single-layer content/ contains all 5 collections and production blog files while content-debug and mdx test fixture are gone', async () => {
	await assertRequiredContentLayout(path.join(repoRoot, 'content'));
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'content-debug')));
	await assert.rejects(() => fs.stat(path.join(repoRoot, 'content/blog/mdx-components-test.mdx')));
});

test('content layout validator allows additional blog posts and collections without breaking CI', async () => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-content-growth-'));
	try {
		for (const dir of [...REQUIRED_COLLECTIONS, 'changelog']) {
			await fs.mkdir(path.join(tmpDir, dir), { recursive: true });
		}
		for (const blogFile of [...REQUIRED_BLOG_FILES, 'new-future-post.zh.mdx']) {
			await fs.writeFile(path.join(tmpDir, 'blog', blogFile), '# Post\n', 'utf8');
		}
		await assertRequiredContentLayout(tmpDir);
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});

test('source.config.ts and sync-appstore-icons.mjs do not reference content/content/', async () => {
	const sourceConfig = await fs.readFile(path.join(repoRoot, 'source.config.ts'), 'utf8');
	assert.equal(sourceConfig.includes('content/content/'), false);

	const iconSyncScript = await fs.readFile(path.join(repoRoot, 'scripts/sync-appstore-icons.mjs'), 'utf8');
	assert.equal(iconSyncScript.includes('content/content/'), false);
});

test('syncAppstoreIcons copies from <contentRoot>/appstore/icons to <publicRoot>/appstore/icons', async () => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-icon-sync-'));
	try {
		const contentRoot = path.join(tmpDir, 'content');
		const publicRoot = path.join(tmpDir, 'public');
		await fs.mkdir(path.join(contentRoot, 'appstore/icons'), { recursive: true });
		await fs.mkdir(path.join(contentRoot, 'appstore/templates'), { recursive: true });
		await fs.writeFile(path.join(contentRoot, 'appstore/icons/demo.svg'), '<svg></svg>', 'utf8');
		await fs.writeFile(
			path.join(contentRoot, 'appstore/templates/demo.md'),
			'---\ntitle: Demo\nthumbnail: /appstore/icons/demo.svg\n---\n',
			'utf8',
		);

		const result = await syncAppstoreIcons({ contentRoot, publicRoot });
		assert.equal(result.copiedCount, 1);
		const copied = await fs.readFile(path.join(publicRoot, 'appstore/icons/demo.svg'), 'utf8');
		assert.equal(copied, '<svg></svg>');
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});

test('syncAppstoreIcons fails when .md templates reference /appstore/icons/ without icons dir and skips otherwise', async () => {
	const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sealos-icon-missing-'));
	try {
		const contentRoot = path.join(tmpDir, 'content');
		const publicRoot = path.join(tmpDir, 'public');
		await fs.mkdir(path.join(contentRoot, 'appstore/templates'), { recursive: true });
		await fs.writeFile(
			path.join(contentRoot, 'appstore/templates/no-icon.md'),
			'---\ntitle: No Icon\n---\n',
			'utf8',
		);

		const skippedResult = await syncAppstoreIcons({ contentRoot, publicRoot });
		assert.equal(skippedResult.skipped, true);

		await fs.writeFile(
			path.join(contentRoot, 'appstore/templates/needs-icon.md'),
			'---\ntitle: Needs Icon\nthumbnail: /appstore/icons/demo.svg\n---\n',
			'utf8',
		);
		await assert.rejects(
			() => syncAppstoreIcons({ contentRoot, publicRoot }),
			/appstore icons source does not exist/,
		);
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true });
	}
});

test('copied icon manifest entries use portable local provenance', async () => {
	const manifest = JSON.parse(
		await fs.readFile(path.join(repoRoot, 'content/appstore/icons/manifest.json'), 'utf8'),
	) as Record<string, { source: string; status: string; localSource?: string }>;
	const copiedEntries = Object.entries(manifest).filter(([, entry]) => entry.status === 'copied');

	assert.ok(copiedEntries.length > 0, 'expected at least one copied local icon');
	for (const [slug, entry] of copiedEntries) {
		assert.match(entry.source, /^local:/, `${slug} must identify its local icon source`);
		assert.equal('localSource' in entry, false, `${slug} must not expose machine-specific paths`);
	}
});

test('templates with local logos keep deterministic local icon provenance', async () => {
	const manifest = JSON.parse(
		await fs.readFile(path.join(repoRoot, 'content/appstore/icons/manifest.json'), 'utf8'),
	) as Record<string, { source: string; status: string }>;

	assert.equal(manifest['opendeepwiki']?.source, 'local:OpenDeepWiki/logo.png');
	assert.equal(manifest['opendeepwiki']?.status, 'copied');
});

test('migrated write-sync PR body scripts contain zero NUL bytes', async () => {
	for (const file of ['write-sync-templates-pr-body.ts', 'write-sync-github-metadata-pr-body.ts']) {
		const source = await fs.readFile(path.join(repoRoot, 'scripts', file), 'utf8');
		assert.equal(source.includes('\u0000'), false, `${file} contains embedded NUL bytes`);
	}
});

test('ezBookkeeping registration troubleshooting uses the upstream user-section environment variable', async () => {
	const content = await fs.readFile(path.join(repoRoot, 'content/appstore/templates/ezbookkeeping.md'), 'utf8');
	assert.match(content, /EBK_USER_ENABLE_REGISTER=true/);
	assert.doesNotMatch(content, /EBK_AUTH_ENABLE_REGISTER/);
	assert.match(content, /`\[user\]` 分节的 `enable_register`/);
});

test('.gitignore and tsconfig.json keep content/ tracked while excluding .local, public/appstore, reference, .astro, and dist', async () => {
	const { stdout: ignoredPaths } = await execFileAsync(
		'git',
		['check-ignore', '.local/templates', 'public/appstore/icons/demo.svg', 'reference/', '.astro/', 'dist/'],
		{ cwd: repoRoot },
	);
	assert.deepEqual(ignoredPaths.trim().split('\n'), [
		'.local/templates',
		'public/appstore/icons/demo.svg',
		'reference/',
		'.astro/',
		'dist/',
	]);

	await assert.rejects(() =>
		execFileAsync('git', ['check-ignore', 'content/blog/database-on-kubernetes.zh.mdx'], { cwd: repoRoot }),
	);

	const tsconfigText = await fs.readFile(path.join(repoRoot, 'tsconfig.json'), 'utf8');
	const parsedTsconfig = ts.parseConfigFileTextToJson('tsconfig.json', tsconfigText);
	assert.equal(parsedTsconfig.error, undefined);
	const tsconfig = parsedTsconfig.config as { exclude?: string[] };
	assert.ok(tsconfig.exclude?.includes('reference/**'));
	assert.ok(tsconfig.exclude?.includes('.astro/**'));
	assert.ok(tsconfig.exclude?.includes('dist/**'));
});

test('ci.yml reads content/ directly and runs test:content without content-debug copy', async () => {
	const raw = await fs.readFile(path.join(repoRoot, '.github/workflows/ci.yml'), 'utf8');
	assert.equal(raw.includes('content-debug'), false);
	assert.equal(raw.includes('content/content'), false);

	const parsed = loadYaml(raw) as WorkflowDoc;
	const steps = parsed.jobs?.['check']?.steps ?? [];
	assert.ok(steps.some((step) => step.run?.includes('pnpm test:content')));
});

test('build.yml is removed from this repository because production images build in labring/sealos-run-content', async () => {
	await assert.rejects(
		() => fs.access(path.join(repoRoot, '.github/workflows/build.yml')),
		{ code: 'ENOENT' },
		'build.yml must not exist in sealos.run; production images are built in labring/sealos-run-content',
	);
});

test('notify-image-ready.yml is a thin v1-based notifier and never builds images or deploys production', async () => {
	const raw = await fs.readFile(path.join(repoRoot, '.github/workflows/notify-image-ready.yml'), 'utf8');
	const parsed = loadYaml(raw) as WorkflowDoc;
	assert.ok(parsed.on?.schedule?.length, 'notify-image-ready.yml must run on schedule');
	assert.equal('workflow_dispatch' in (parsed.on ?? {}), true, 'notify-image-ready.yml must allow workflow_dispatch');
	const job = parsed.jobs?.['notify'];
	assert.ok(job, 'notify-image-ready.yml must define jobs.notify');
	assert.equal(job?.environment, 'ci', 'notify-image-ready.yml must use ci environment secrets');
	assert.equal(job?.permissions?.['statuses'], 'write', 'notify-image-ready.yml must write commit statuses');
	const steps = job?.steps ?? [];
	const checkoutStep = steps.find((step) => step.uses?.startsWith('actions/checkout@'));
	assert.equal(checkoutStep?.with?.['ref'], 'v1', 'notify-image-ready.yml must checkout v1 for scripts');
	const runScripts = steps.map((step) => step.run ?? '').join('\n');
	assert.ok(runScripts.includes('node scripts/notify-site-image-ready.mjs'), 'must invoke notify script');
	assert.ok(!runScripts.includes('deploy-production.mjs'), 'semi-auto notifier must never run deploy-production.mjs');
	assert.ok(!runScripts.includes('docker build'), 'semi-auto notifier must not build images');
});

test('sync-templates.yml and sync-github-metadata.yml run on schedule + workflow_dispatch, check out v1, format content/config, validate changes, and push directly to v1', async () => {
	const expected = [
		{
			file: '.github/workflows/sync-templates.yml',
			command: 'pnpm sync:templates',
			cron: '0 2 * * *',
			requiresContentTest: true,
		},
		{
			file: '.github/workflows/sync-github-metadata.yml',
			command: 'pnpm sync:github-metadata',
			cron: '30 2 * * *',
			requiresContentTest: false,
		},
	];

	for (const { file, command, cron, requiresContentTest } of expected) {
		const raw = await fs.readFile(path.join(repoRoot, file), 'utf8');
		const parsed = loadYaml(raw) as WorkflowDoc;
		const steps = parsed.jobs?.['sync']?.steps ?? [];

		assert.deepEqual(parsed.on?.schedule, [{ cron }], `${file} must declare daily cron schedule`);
		assert.equal('workflow_dispatch' in (parsed.on ?? {}), true, `${file} must keep workflow_dispatch`);

		const checkoutStep = steps.find((step) => step.uses?.startsWith('actions/checkout@'));
		assert.equal(checkoutStep?.with?.['ref'], 'v1', `${file} checkout must target ref: v1`);
		assert.ok(
			steps.some((step) => step.run?.includes(command)),
			`${file} must run ${command}`,
		);
		assert.ok(
			steps.some((step) => step.run?.includes('pnpm exec biome format --write content config')),
			`${file} must format content config`,
		);
		const validationStep = steps.find(
			(step) =>
				(!requiresContentTest || step.run?.includes('pnpm test:content')) &&
				step.run?.includes('pnpm test:appstore') &&
				step.run.includes('pnpm typecheck') &&
				step.run.includes('pnpm lint:check'),
		);
		assert.ok(validationStep, `${file} must validate generated changes before pushing to v1`);

		const buildStep = steps.find((step) => step.run?.includes('pnpm build'));
		assert.ok(buildStep, `${file} must build the website before pushing to v1`);
		assert.equal(buildStep?.name, 'Build website', `${file} must isolate the build step`);
		assert.ok(
			buildStep?.run?.includes('os.sched_getaffinity(0)'),
			`${file} must select allowed CPU cores before building`,
		);
		assert.ok(
			buildStep?.run?.includes('taskset -c "$selected_cores" pnpm build'),
			`${file} must cap build concurrency to reduce CI memory pressure`,
		);
		assert.ok(
			steps.some(
				(step) =>
					step.run?.includes('git pull --rebase origin v1') && step.run.includes('git push origin HEAD:v1'),
			),
			`${file} must rebase onto origin/v1 and push directly to v1`,
		);
	}
});
