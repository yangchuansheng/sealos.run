#!/usr/bin/env zx

import { createHash } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { $, chalk } from 'zx';

import templatesConfig from '../config/templates.json' with { type: 'json' };
import { syncAppstoreAssets } from './sync-appstore-icons.mjs';
import {
	type AppstorePageSchema,
	applyReadmeReplacements,
	assertTemplateIconsAvailable,
	type IconManifest,
	type IconManifestEntry,
	isPublishedTemplate,
	mapWithConcurrency,
	mergeTemplateInputs,
	normalizeGitHubUrl,
	normalizeHttpUrl,
	normalizeMarkdownAndAssets,
	parseTemplateManifest,
	renderAppstoreMarkdown,
	resolveChineseDescription,
	resolveTemplateCategory,
	resolveTemplateIdentifiers,
	resolveTemplateTitle,
	resolveTemplateUpdatedAt,
	serializeIconManifest,
	type TemplateManifest,
	type TemplateOverride,
	type TemplateSpec,
	type TrendPageSchema,
} from './sync-templates-lib.ts';

type TrendItem = {
	slug: string;
	delta: string;
};

type TemplatesConfig = {
	repo: string;
	branch: string;
	template_dir: string;
	contents_output_dir: string;
	trends_output_dir: string;
	valid_categories: string[];
	category_overrides: Record<string, string>;
	template_overrides: Record<string, TemplateOverride>;
	trends_items: TrendItem[];
};

type TemplatesLock = {
	config_hash: string;
	ref: string;
	hash: string;
	updated_at: string;
};

type ParsedTemplate = {
	slug: string;
	manifestPath: string;
	spec: TemplateSpec;
	appstore: AppstorePageSchema;
	body: string;
};

const config = templatesConfig satisfies TemplatesConfig;
const ICONS_ROUTE_BASE_PATH = '/appstore/icons';
const SCREENSHOTS_ROUTE_BASE_PATH = '/appstore/screenshots';
const ICONS_OUTPUT_DIRNAME = 'icons';
const SCREENSHOTS_OUTPUT_DIRNAME = 'screenshots';
const ASSETS_OUTPUT_DIRNAME = 'assets';
const MAX_MEDIA_SIZE_BYTES = 10 * 1024 * 1024;
const MEDIA_DOWNLOAD_TIMEOUT_MS = 15_000;
const ICON_DOWNLOAD_CONCURRENCY = 8;
const CONTENT_TYPE_EXTENSION_MAP = new Map([
	['image/svg+xml', '.svg'],
	['image/png', '.png'],
	['image/jpeg', '.jpg'],
	['image/webp', '.webp'],
	['image/gif', '.gif'],
	['image/x-icon', '.ico'],
	['image/vnd.microsoft.icon', '.ico'],
]);
const SUPPORTED_IMAGE_EXTENSIONS = new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico']);
const SUPPORTED_SCREENSHOT_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const EXTENSION_CONTENT_TYPE_MAP = new Map(
	[...CONTENT_TYPE_EXTENSION_MAP.entries()].map(([contentType, extension]) => [extension, contentType]),
);

async function ensureGitEnvironment() {
	try {
		await $`git --version`;
	} catch (error) {
		throw new Error('git is not available in the current environment', {
			cause: error,
		});
	}

	try {
		const result = await $`git rev-parse --is-inside-work-tree`;
		if (result.stdout.trim() !== 'true') {
			throw new Error('current directory is not inside a git work tree');
		}
	} catch (error) {
		throw new Error('failed to validate current git environment', {
			cause: error,
		});
	}

	try {
		await $`git ls-remote --exit-code ${config.repo} ${config.branch}`;
	} catch (error) {
		throw new Error(`failed to access ${config.repo}#${config.branch}`, {
			cause: error,
		});
	}
}

async function getWorkspaceRoot() {
	const result = await $`git rev-parse --show-toplevel`;
	return result.stdout.trim();
}

async function pathExists(target: string) {
	try {
		await stat(target);
		return true;
	} catch {
		return false;
	}
}

async function hasInternalGitMetadata(target: string) {
	return pathExists(path.join(target, '.git'));
}

async function syncCloneTarget(targetDir: string, repo: string, branch: string) {
	const hasTarget = await pathExists(targetDir);
	const hasGitMetadata = hasTarget ? await hasInternalGitMetadata(targetDir) : false;

	if (!hasTarget) {
		await $`git clone --depth=1 --single-branch --branch ${branch} ${repo} ${targetDir}`;
		return;
	}

	if (!hasGitMetadata) {
		await rm(targetDir, { force: true, recursive: true });
		await $`git clone --depth=1 --single-branch --branch ${branch} ${repo} ${targetDir}`;
		return;
	}

	const remoteUrl = (await $({ cwd: targetDir, quiet: true })`git remote get-url origin`).stdout.trim();
	if (remoteUrl !== repo) {
		throw new Error(`clone target origin mismatch: expected ${repo}, got ${remoteUrl}`);
	}

	await $({ cwd: targetDir })`git fetch --depth=1 origin ${branch}`;
	await $({ cwd: targetDir })`git checkout -B ${branch} FETCH_HEAD`;
	await $({ cwd: targetDir })`git reset --hard FETCH_HEAD`;
	await $({ cwd: targetDir })`git clean -fd`;
	await $({ cwd: targetDir })`git remote set-branches origin ${branch}`;
}

async function computeConfigHash(configPath: string) {
	const content = await readFile(configPath, { encoding: 'utf8' });
	return createHash('sha256').update(content).digest('hex');
}

async function buildTemplatesLock(targetDir: string, configPath: string) {
	const configHash = await computeConfigHash(configPath);
	const commitHash = (await $({ cwd: targetDir, quiet: true })`git rev-parse HEAD`).stdout.trim();

	return {
		config_hash: configHash,
		ref: `refs/heads/${config.branch}`,
		hash: commitHash,
		updated_at: new Date().toISOString(),
	} satisfies TemplatesLock;
}

async function writeTemplatesLock(lockPath: string, lock: TemplatesLock) {
	const lockContent = `${JSON.stringify(lock, null, '\t')}\n`;
	await writeFile(lockPath, lockContent, { encoding: 'utf8' });
}

function isRemoteUrl(input: string) {
	try {
		const url = new URL(input);
		return url.protocol === 'http:' || url.protocol === 'https:';
	} catch {
		return false;
	}
}

function normalizeContentType(contentType: string | null) {
	return contentType?.split(';')[0]?.trim().toLowerCase();
}

function getExtensionFromUrl(source: string, supported: Set<string>) {
	try {
		const url = new URL(source);
		const ext = path.extname(url.pathname).toLowerCase();
		return supported.has(ext) ? ext : undefined;
	} catch {
		return undefined;
	}
}

function getExtensionFromContentType(contentType?: string) {
	if (!contentType) {
		return undefined;
	}

	return CONTENT_TYPE_EXTENSION_MAP.get(contentType);
}

function createIconRoutePath(slug: string, extension: string) {
	return `${ICONS_ROUTE_BASE_PATH}/${slug}${extension}`;
}

function createIconRelativeFile(slug: string, extension: string) {
	return `content/appstore/${ICONS_OUTPUT_DIRNAME}/${slug}${extension}`;
}

async function downloadIcon(slug: string, source: string, iconsDir: string): Promise<IconManifestEntry> {
	if (!isRemoteUrl(source)) {
		return {
			source,
			status: 'skipped',
			error: 'thumbnail is not an HTTP URL',
		};
	}

	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), MEDIA_DOWNLOAD_TIMEOUT_MS);

	try {
		const response = await fetch(source, {
			headers: {
				'user-agent': 'sealos.run content sync',
			},
			signal: controller.signal,
		});

		if (!response.ok) {
			throw new Error(`HTTP ${response.status}`);
		}

		const contentLength = Number(response.headers.get('content-length'));
		if (Number.isFinite(contentLength) && contentLength > MAX_MEDIA_SIZE_BYTES) {
			throw new Error(`icon is larger than ${MAX_MEDIA_SIZE_BYTES} bytes`);
		}

		const contentType = normalizeContentType(response.headers.get('content-type'));
		const extension =
			getExtensionFromUrl(source, SUPPORTED_IMAGE_EXTENSIONS) ?? getExtensionFromContentType(contentType);
		if (!extension) {
			throw new Error(`unsupported icon content type: ${contentType ?? 'unknown'}`);
		}

		const bytes = Buffer.from(await response.arrayBuffer());
		if (bytes.byteLength > MAX_MEDIA_SIZE_BYTES) {
			throw new Error(`icon is larger than ${MAX_MEDIA_SIZE_BYTES} bytes`);
		}

		const outputPath = path.join(iconsDir, `${slug}${extension}`);
		await writeFile(outputPath, bytes);

		return {
			contentType,
			file: createIconRelativeFile(slug, extension),
			path: createIconRoutePath(slug, extension),
			sha256: createHash('sha256').update(bytes).digest('hex'),
			source,
			status: 'downloaded',
		};
	} catch (error) {
		return {
			source,
			status: 'failed',
			error: error instanceof Error ? error.message : String(error),
		};
	} finally {
		clearTimeout(timeout);
	}
}

async function copyLocalTemplateIcon(slug: string, manifestPath: string, iconsDir: string) {
	const templateDir = path.dirname(manifestPath);
	const entries = await readdir(templateDir, { withFileTypes: true });
	const localIcon = entries
		.filter((entry) => entry.isFile())
		.map((entry) => {
			const extension = path.extname(entry.name).toLowerCase();
			return {
				extension,
				name: entry.name,
			};
		})
		.find(
			(entry) => entry.name.toLowerCase().startsWith('logo.') && SUPPORTED_IMAGE_EXTENSIONS.has(entry.extension),
		);

	if (!localIcon) {
		return undefined;
	}

	const localSource = path.join(templateDir, localIcon.name);
	const bytes = await readFile(localSource);
	const outputPath = path.join(iconsDir, `${slug}${localIcon.extension}`);
	await writeFile(outputPath, bytes);

	return {
		contentType: EXTENSION_CONTENT_TYPE_MAP.get(localIcon.extension),
		file: createIconRelativeFile(slug, localIcon.extension),
		localSource: path.relative(path.dirname(iconsDir), localSource),
		path: createIconRoutePath(slug, localIcon.extension),
		sha256: createHash('sha256').update(bytes).digest('hex'),
		source: `local:${path.basename(templateDir)}/${localIcon.name}`,
		status: 'copied',
	} satisfies IconManifestEntry;
}

async function resolveTemplateScreenshot(
	slug: string,
	templateDir: string,
	spec: TemplateSpec,
	screenshotsDir: string,
): Promise<string | undefined> {
	const entries = await readdir(templateDir, { withFileTypes: true });
	const localScreenshot = entries
		.filter((entry) => entry.isFile())
		.map((entry) => ({
			name: entry.name,
			extension: path.extname(entry.name).toLowerCase(),
		}))
		.find(
			(entry) =>
				entry.name.toLowerCase().startsWith('website-screenshot.') &&
				SUPPORTED_SCREENSHOT_EXTENSIONS.has(entry.extension),
		);

	if (localScreenshot) {
		const bytes = await readFile(path.join(templateDir, localScreenshot.name));
		await writeFile(path.join(screenshotsDir, `${slug}${localScreenshot.extension}`), bytes);
		return `${SCREENSHOTS_ROUTE_BASE_PATH}/${slug}${localScreenshot.extension}`;
	}

	const remoteScreenshot = spec.screenshots?.find((candidate) => isRemoteUrl(candidate));
	if (!remoteScreenshot) {
		return undefined;
	}

	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), MEDIA_DOWNLOAD_TIMEOUT_MS);
	try {
		const response = await fetch(remoteScreenshot, {
			headers: { 'user-agent': 'sealos.run content sync' },
			signal: controller.signal,
		});
		if (!response.ok) {
			return undefined;
		}
		const contentType = normalizeContentType(response.headers.get('content-type'));
		const extension =
			getExtensionFromUrl(remoteScreenshot, SUPPORTED_SCREENSHOT_EXTENSIONS) ??
			getExtensionFromContentType(contentType);
		if (!extension || !SUPPORTED_SCREENSHOT_EXTENSIONS.has(extension)) {
			return undefined;
		}
		const bytes = Buffer.from(await response.arrayBuffer());
		if (bytes.byteLength > MAX_MEDIA_SIZE_BYTES) {
			return undefined;
		}
		await writeFile(path.join(screenshotsDir, `${slug}${extension}`), bytes);
		return `${SCREENSHOTS_ROUTE_BASE_PATH}/${slug}${extension}`;
	} catch {
		return undefined;
	} finally {
		clearTimeout(timeout);
	}
}

async function readTemplateReadme(templateDir: string, spec: TemplateSpec, slug: string): Promise<string> {
	const entries = await readdir(templateDir, { withFileTypes: true });
	const fileNames = new Map(
		entries.filter((entry) => entry.isFile()).map((entry) => [entry.name.toLowerCase(), entry.name]),
	);

	for (const candidate of ['readme_zh.md', 'readme.zh.md', 'readme.md']) {
		const matched = fileNames.get(candidate);
		if (matched) {
			return readFile(path.join(templateDir, matched), { encoding: 'utf8' });
		}
	}

	if (spec.readme && isRemoteUrl(spec.readme)) {
		const response = await fetch(spec.readme, {
			headers: { 'user-agent': 'sealos.run content sync' },
		});
		if (response.ok) {
			return response.text();
		}
	}

	if (spec.readme && !isRemoteUrl(spec.readme)) {
		return spec.readme;
	}

	throw new Error(`missing README for template: ${slug}`);
}

function applyLocalIconPaths(templates: ParsedTemplate[], manifest: IconManifest) {
	return templates.map((template) => {
		const icon = manifest[template.slug];
		if ((icon?.status !== 'downloaded' && icon?.status !== 'copied') || !icon.path) {
			return template;
		}

		return {
			...template,
			appstore: {
				...template.appstore,
				thumbnail: icon.path,
			},
		};
	});
}

async function writeIconManifest(iconsDir: string, manifest: IconManifest) {
	await writeFile(path.join(iconsDir, 'manifest.json'), serializeIconManifest(manifest), {
		encoding: 'utf8',
	});
}

async function downloadTemplateIcons(iconsDir: string, templates: ParsedTemplate[]) {
	await rm(iconsDir, { force: true, recursive: true });
	await mkdir(iconsDir, { recursive: true });

	const manifestEntries = await mapWithConcurrency(
		templates.toSorted((a, b) => a.slug.localeCompare(b.slug)),
		ICON_DOWNLOAD_CONCURRENCY,
		async (template) => {
			const source = template.spec.icon ?? '';
			const localIcon = await copyLocalTemplateIcon(template.slug, template.manifestPath, iconsDir);
			if (localIcon) {
				return [template.slug, localIcon] as const;
			}

			if (source) {
				const icon = await downloadIcon(template.slug, source, iconsDir);
				if (icon.status === 'downloaded') {
					return [template.slug, icon] as const;
				}
			}

			if (!source) {
				return [
					template.slug,
					{
						source: '',
						status: 'skipped',
						error: 'template spec has no icon',
					} satisfies IconManifestEntry,
				] as const;
			}

			return [
				template.slug,
				{
					source,
					status: 'failed',
					error: 'failed to download remote icon and no local logo file found',
				} satisfies IconManifestEntry,
			] as const;
		},
	);
	const manifest = Object.fromEntries(manifestEntries);

	await writeIconManifest(iconsDir, manifest);

	return manifest;
}

function isYamlFile(entry: Dirent) {
	return entry.isFile() && /\.ya?ml$/u.test(entry.name);
}

async function resolveTemplateManifestPath(templateRootDir: string, entry: Dirent) {
	if (isYamlFile(entry)) {
		return path.join(templateRootDir, entry.name);
	}

	if (!entry.isDirectory()) {
		return null;
	}

	const yamlCandidates = ['index.yaml', 'index.yml'];
	for (const candidate of yamlCandidates) {
		const manifestPath = path.join(templateRootDir, entry.name, candidate);
		if (await pathExists(manifestPath)) {
			return manifestPath;
		}
	}

	throw new Error(`template directory is missing index.yaml: ${path.join(templateRootDir, entry.name)}`);
}

async function listTemplateManifestPaths(templateRootDir: string) {
	const entries = await readdir(templateRootDir, { withFileTypes: true });
	const manifestPaths = await Promise.all(
		entries
			.filter((entry) => !entry.name.startsWith('.'))
			.map((entry) => resolveTemplateManifestPath(templateRootDir, entry)),
	);

	return manifestPaths.filter((manifestPath): manifestPath is string => manifestPath !== null).sort();
}

async function readTemplateManifest(manifestPath: string): Promise<TemplateManifest | null> {
	const source = await readFile(manifestPath, { encoding: 'utf8' });
	return parseTemplateManifest(manifestPath, source);
}

async function writeTemplatePages(outputDir: string, templates: ParsedTemplate[]) {
	await rm(outputDir, { force: true, recursive: true });
	await mkdir(outputDir, { recursive: true });

	await Promise.all(
		templates.map(async (template) => {
			const outputPath = path.join(outputDir, `${template.slug}.md`);
			const content = renderAppstoreMarkdown(template.appstore, template.body);
			await writeFile(outputPath, content, { encoding: 'utf8' });
		}),
	);
}

function mapTrendItemToPage(template: ParsedTemplate, trendItem: TrendItem, rank: number): TrendPageSchema {
	return {
		...template.appstore,
		trendDeltaText: trendItem.delta,
		rank,
	};
}

async function writeTrendPages(outputDir: string, templates: ParsedTemplate[], trendItems: TrendItem[]) {
	await rm(outputDir, { force: true, recursive: true });
	await mkdir(outputDir, { recursive: true });

	const templatesBySlug = new Map(templates.map((template) => [template.slug, template]));

	await Promise.all(
		trendItems.map(async (trendItem, index) => {
			const template = templatesBySlug.get(trendItem.slug);
			if (!template) {
				throw new Error(`trend item slug not found in parsed templates: ${trendItem.slug}`);
			}

			const rank = index + 1;
			if (rank > 5) {
				throw new Error(`trend item rank is out of range: ${trendItem.slug}`);
			}

			const trendPage = mapTrendItemToPage(template, trendItem, rank);
			const outputPath = path.join(outputDir, `${trendItem.slug}.md`);
			await writeFile(outputPath, renderAppstoreMarkdown(trendPage, template.body), { encoding: 'utf8' });
		}),
	);
}

function buildRepoBlobBaseUrl(repo: string, branch: string): string | undefined {
	const cleaned = repo.replace(/\.git$/u, '').replace(/\/+$/u, '');
	return cleaned ? `${cleaned}/blob/${branch}` : undefined;
}

async function parseTemplates({
	templateRootDir,
	screenshotsDir,
	assetsDir,
	validCategories,
	categoryOverrides,
	templateOverrides,
	repoRootDir,
	repoBlobBaseUrl,
}: {
	templateRootDir: string;
	screenshotsDir: string;
	assetsDir: string;
	validCategories: readonly string[];
	categoryOverrides: Record<string, string>;
	templateOverrides: Record<string, TemplateOverride>;
	repoRootDir: string;
	repoBlobBaseUrl?: string;
}) {
	await rm(screenshotsDir, { force: true, recursive: true });
	await rm(assetsDir, { force: true, recursive: true });
	await mkdir(screenshotsDir, { recursive: true });
	await mkdir(assetsDir, { recursive: true });

	const manifestPaths = await listTemplateManifestPaths(templateRootDir);
	const seenSlugs = new Set<string>();
	const parsedResults: ParsedTemplate[] = [];

	for (const manifestPath of manifestPaths) {
		const manifest = await readTemplateManifest(manifestPath);
		if (!manifest || !isPublishedTemplate(manifest)) {
			continue;
		}

		const { slug, templateName } = resolveTemplateIdentifiers(manifestPath, manifest);
		if (seenSlugs.has(slug)) {
			throw new Error(`duplicate lowercase template slug "${slug}" at ${manifestPath}`);
		}
		seenSlugs.add(slug);

		const override = templateOverrides[slug];
		const spec = { ...manifest.spec, icon: override?.icon ?? manifest.spec.icon };
		const templateDir = path.dirname(manifestPath);
		const rawReadme = applyReadmeReplacements(
			await readTemplateReadme(templateDir, spec, slug),
			slug,
			override?.readme_replacements,
		);
		const description = resolveChineseDescription({ spec, readmeZh: rawReadme, slug });
		const title = resolveTemplateTitle(spec);
		const category = resolveTemplateCategory({
			slug,
			specCategories: spec.categories,
			validCategories,
			categoryOverrides,
		});
		const screenshot = await resolveTemplateScreenshot(slug, templateDir, spec, screenshotsDir);
		const body = await normalizeMarkdownAndAssets({
			markdown: rawReadme,
			slug,
			templateDir,
			assetsOutputDir: assetsDir,
			screenshotRoutePath: screenshot,
			repoRootDir,
			repoBlobBaseUrl,
		});
		const inputs = mergeTemplateInputs(spec.inputs, spec.i18n?.zh?.inputs);

		parsedResults.push({
			slug,
			manifestPath,
			spec,
			appstore: {
				title,
				originalTitle: title === spec.title ? undefined : spec.title,
				templateName,
				description,
				category,
				github: normalizeGitHubUrl(spec.gitRepo),
				website: normalizeHttpUrl(spec.url),
				youtube: normalizeHttpUrl(spec.youtube),
				thumbnail: spec.icon,
				screenshot,
				updatedAt: resolveTemplateUpdatedAt(override),
				inputs,
			},
			body,
		});
	}

	return parsedResults;
}

async function syncTemplates(templatesConfig: TemplatesConfig) {
	const {
		repo,
		branch,
		template_dir: templateDir,
		contents_output_dir: contentsOutputDir,
		trends_output_dir: trendsOutputDir,
		valid_categories: validCategories,
		category_overrides: categoryOverrides,
		template_overrides: templateOverrides,
		trends_items: trendItems,
	} = templatesConfig;
	const workspaceRoot = await getWorkspaceRoot();
	const cloneBaseDir = path.join(workspaceRoot, '.local');
	const cloneTargetDir = path.join(cloneBaseDir, 'templates');
	const configPath = path.join(workspaceRoot, 'config', 'templates.json');
	const lockPath = path.join(workspaceRoot, 'config', 'templates.lock.json');
	const templateRootDir = path.join(cloneTargetDir, templateDir);
	const outputDir = path.join(workspaceRoot, contentsOutputDir);
	const trendsDir = path.join(workspaceRoot, trendsOutputDir);
	const iconsDir = path.join(workspaceRoot, 'content', 'appstore', ICONS_OUTPUT_DIRNAME);
	const screenshotsDir = path.join(workspaceRoot, 'content', 'appstore', SCREENSHOTS_OUTPUT_DIRNAME);
	const assetsDir = path.join(workspaceRoot, 'content', 'appstore', ASSETS_OUTPUT_DIRNAME);

	await mkdir(cloneBaseDir, { recursive: true });
	await syncCloneTarget(cloneTargetDir, repo, branch);

	const parsedTemplates = await parseTemplates({
		templateRootDir,
		screenshotsDir,
		assetsDir,
		validCategories,
		categoryOverrides,
		templateOverrides,
		repoRootDir: cloneTargetDir,
		repoBlobBaseUrl: buildRepoBlobBaseUrl(repo, branch),
	});
	const parsedSlugs = new Set(parsedTemplates.map((template) => template.slug));
	const orphanOverrides = Object.keys(templateOverrides).filter((slug) => !parsedSlugs.has(slug));
	if (orphanOverrides.length > 0) {
		throw new Error(`template overrides reference missing or unpublished templates: ${orphanOverrides.join(', ')}`);
	}
	const iconManifest = await downloadTemplateIcons(iconsDir, parsedTemplates);
	assertTemplateIconsAvailable(parsedTemplates, iconManifest);
	const templates = applyLocalIconPaths(parsedTemplates, iconManifest);
	await syncAppstoreAssets({
		contentRoot: path.join(workspaceRoot, 'content'),
		publicRoot: path.join(workspaceRoot, 'public'),
	});
	await writeTemplatePages(outputDir, templates);
	await writeTrendPages(trendsDir, templates, trendItems);
	const lock = await buildTemplatesLock(cloneTargetDir, configPath);
	await writeTemplatesLock(lockPath, lock);

	console.log(chalk.green(`templates synced to ${cloneTargetDir}`));
	console.log(chalk.green(`parsed ${templates.length} published templates from ${templateRootDir}`));
	console.log(chalk.green(`generated appstore icons in ${iconsDir}`));
	console.log(chalk.green(`generated ${templates.length} appstore pages in ${outputDir}`));
	console.log(chalk.green(`generated ${trendItems.length} trend pages in ${trendsDir}`));
	console.log(chalk.green(`lockfile updated at ${lockPath}`));
	return templates;
}

async function main() {
	await ensureGitEnvironment();
	await syncTemplates(config);
}

main().catch((error) => {
	console.error(chalk.red(error instanceof Error ? error.message : String(error)));
	process.exit(1);
});
