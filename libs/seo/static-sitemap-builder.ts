import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import yaml from 'js-yaml';
import {
	findGitHubMetadataByRepo,
	type GitHubMetadataEntryLike,
	normalizeGitHubMetadataEntry,
} from '../github-metadata/helpers.ts';
import { SITE_URL } from './site.ts';
import { buildSitemapEntries, renderSitemapUrlsetXml } from './sitemap.ts';

const execFileAsync = promisify(execFile);

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---/u;
const DOC_LOCALE_SUFFIX_REGEX = /\.(zh|en)\.mdx$/u;

function normalizePosixPath(relPath: string): string {
	return relPath.split(path.sep).join('/');
}

function resolveDocUrlFromRelativePath(relPosixPath: string): { locale: string; url: string } | null {
	const localeMatch = DOC_LOCALE_SUFFIX_REGEX.exec(relPosixPath);
	if (!localeMatch?.[1]) {
		return null;
	}
	const locale = localeMatch[1];
	const withoutExt = relPosixPath.slice(0, -localeMatch[0].length);
	const segments = withoutExt.split('/').filter(Boolean);
	if (segments.at(-1) === 'index') {
		segments.pop();
	}
	const suffix = segments.length > 0 ? `/${segments.join('/')}` : '';
	return { locale, url: `/docs${suffix}` };
}

async function readGitAuthorTimestamps(repoRoot: string, relDir: string): Promise<Map<string, Date>> {
	const { stdout } = await execFileAsync(
		'git',
		['-c', 'core.quotepath=false', 'log', '--format=__COMMIT__%aI', '--name-only', '--', relDir],
		{
			cwd: repoRoot,
			maxBuffer: 16 * 1024 * 1024,
		},
	);
	const timestamps = new Map<string, Date>();
	let currentDate: Date | undefined;

	for (const rawLine of stdout.split(/\r?\n/u)) {
		const line = rawLine.trim();
		if (!line) {
			continue;
		}
		if (line.startsWith('__COMMIT__')) {
			const parsed = new Date(line.slice('__COMMIT__'.length));
			currentDate = Number.isNaN(parsed.getTime()) ? undefined : parsed;
			continue;
		}
		if (currentDate && !timestamps.has(line)) {
			timestamps.set(line, currentDate);
		}
	}

	return timestamps;
}

function parseFrontmatter(content: string): Record<string, unknown> {
	const match = FRONTMATTER_REGEX.exec(content);
	if (!match?.[1]) {
		return {};
	}
	const loaded = yaml.load(match[1]);
	return loaded && typeof loaded === 'object' ? (loaded as Record<string, unknown>) : {};
}

function normalizeFrontmatterDate(value: unknown): string | undefined {
	if (value instanceof Date) {
		return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
	}
	if (typeof value === 'string') {
		const trimmed = value.trim();
		return trimmed || undefined;
	}
	return undefined;
}

export async function generateStaticSitemapXml(options: {
	repoRoot: string;
	defaultLocale?: string;
	locales?: ReadonlyArray<string>;
}): Promise<{ xml: string; urlCount: number }> {
	const { repoRoot } = options;
	const defaultLocale = options.defaultLocale ?? 'zh';
	const locales = options.locales && options.locales.length > 0 ? options.locales : [defaultLocale];
	const localeSet = new Set(locales);

	const [docGitTimestamps, docDirEntries, githubDirEntries, templateDirEntries] = await Promise.all([
		readGitAuthorTimestamps(repoRoot, 'content/docs'),
		fs.readdir(path.join(repoRoot, 'content/docs'), { recursive: true, withFileTypes: true }),
		fs.readdir(path.join(repoRoot, 'content/github-metadata'), { withFileTypes: true }),
		fs.readdir(path.join(repoRoot, 'content/appstore/templates'), { withFileTypes: true }),
	]);

	const docsPages: Array<{ url: string; lastModified?: Date }> = [];
	const docFiles = docDirEntries
		.filter((entry) => entry.isFile() && entry.name.endsWith('.mdx'))
		.map((entry) =>
			normalizePosixPath(
				path.relative(path.join(repoRoot, 'content/docs'), path.join(entry.parentPath, entry.name)),
			),
		)
		.sort((a, b) => a.localeCompare(b, 'en'));

	for (const relDocPath of docFiles) {
		const resolved = resolveDocUrlFromRelativePath(relDocPath);
		if (!resolved || !localeSet.has(resolved.locale)) {
			continue;
		}
		const gitPath = `content/docs/${relDocPath}`;
		const prefix = resolved.locale === defaultLocale ? '' : `/${resolved.locale}`;
		docsPages.push({
			url: `${prefix}${resolved.url}`,
			lastModified: docGitTimestamps.get(gitPath),
		});
	}

	const githubMetadataFiles = githubDirEntries
		.filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
		.map((entry) => entry.name)
		.sort((a, b) => a.localeCompare(b, 'en'));

	const githubEntries: GitHubMetadataEntryLike[] = await Promise.all(
		githubMetadataFiles.map(async (fileName) => {
			const raw = await fs.readFile(path.join(repoRoot, 'content/github-metadata', fileName), 'utf8');
			return JSON.parse(raw) as GitHubMetadataEntryLike;
		}),
	);

	const templateFiles = templateDirEntries
		.filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
		.map((entry) => entry.name)
		.sort((a, b) => a.localeCompare(b, 'en'));

	const parsedTemplates = await Promise.all(
		templateFiles.map(async (fileName) => {
			const slug = fileName.slice(0, -'.md'.length);
			const raw = await fs.readFile(path.join(repoRoot, 'content/appstore/templates', fileName), 'utf8');
			const fm = parseFrontmatter(raw);
			const githubUrl = typeof fm['github'] === 'string' ? fm['github'].trim() : undefined;
			const frontmatterUpdatedAt = normalizeFrontmatterDate(fm['updatedAt']);
			const githubMatch = githubUrl ? findGitHubMetadataByRepo(githubEntries, githubUrl) : undefined;
			const githubUpdatedAt = githubMatch ? normalizeGitHubMetadataEntry(githubMatch).updatedAt : undefined;
			return {
				slug,
				updatedAt: githubUpdatedAt ?? frontmatterUpdatedAt,
			};
		}),
	);

	const appStoreTemplates = locales.flatMap((locale) => {
		const prefix = locale === defaultLocale ? '' : `/${locale}`;
		return parsedTemplates.map((template) => ({
			slug: template.slug,
			updatedAt: template.updatedAt,
			url: `${prefix}/products/app-store/${template.slug}`,
		}));
	});

	const entries = buildSitemapEntries({
		siteUrl: SITE_URL,
		defaultLocale,
		locales,
		docsPages,
		blogPosts: [],
		appStoreTemplates,
	});

	return {
		xml: renderSitemapUrlsetXml(entries),
		urlCount: entries.length,
	};
}

export async function writeStaticSitemapXml(options: {
	repoRoot: string;
	outputPath?: string;
	defaultLocale?: string;
	locales?: ReadonlyArray<string>;
}): Promise<{ outputPath: string; urlCount: number }> {
	const outputPath = options.outputPath ?? path.join(options.repoRoot, 'public', 'sitemap-pages.xml');
	const { xml, urlCount } = await generateStaticSitemapXml(options);
	await fs.mkdir(path.dirname(outputPath), { recursive: true });
	await fs.writeFile(outputPath, xml, 'utf8');
	return { outputPath, urlCount };
}
