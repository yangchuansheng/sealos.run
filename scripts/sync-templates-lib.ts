import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { dump, load } from 'js-yaml';

export type TemplateSpecField = {
	type: string;
	value: string;
};

export type TemplateInput = {
	type?: string;
	default?: string | number | boolean;
	description?: string;
	required?: boolean;
	options?: unknown[];
};

export type TemplateNormalizedInput = {
	key: string;
	description: string;
	type: string;
	default?: string;
	required?: boolean;
	options?: string[];
};

export type TemplateSpec = {
	author?: string;
	categories?: string[];
	defaults?: Record<string, TemplateSpecField>;
	description?: string;
	draft?: boolean;
	gitRepo?: string;
	icon?: string;
	i18n?: {
		zh?: {
			description?: string;
			inputs?: Record<string, Partial<TemplateInput>>;
			title?: string;
		};
	};
	inputs?: Record<string, TemplateInput>;
	readme?: string;
	screenshots?: string[];
	templateType: string;
	title: string;
	url?: string;
	youtube?: string;
};

export type TemplateManifest = {
	apiVersion?: string;
	kind?: string;
	metadata?: {
		name?: string;
	};
	spec: TemplateSpec;
};

export type AppstorePageSchema = {
	title: string;
	originalTitle?: string;
	templateName: string;
	description: string;
	category: string;
	github?: string;
	website?: string;
	youtube?: string;
	versionText?: string;
	trendDeltaText?: string;
	thumbnail?: string;
	screenshot?: string;
	updatedAt?: string;
	inputs?: TemplateNormalizedInput[];
};

export type TemplateOverride = {
	updatedAt?: string;
	icon?: string;
	readme_replacements?: Array<{ find: string; replace: string }>;
};

export type IconManifestEntry = {
	contentType?: string;
	error?: string;
	file?: string;
	localSource?: string;
	path?: string;
	sha256?: string;
	source: string;
	status: 'copied' | 'downloaded' | 'failed' | 'skipped';
};

export type IconManifest = Record<string, IconManifestEntry>;

export async function mapWithConcurrency<T, R>(
	items: readonly T[],
	concurrency: number,
	mapper: (item: T, index: number) => Promise<R> | R,
): Promise<R[]> {
	if (!Number.isInteger(concurrency) || concurrency < 1) {
		throw new Error('concurrency must be a positive integer');
	}

	const results = new Array<R>(items.length);
	let nextIndex = 0;
	const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
		while (true) {
			const index = nextIndex;
			nextIndex += 1;
			if (index >= items.length) {
				return;
			}
			results[index] = await mapper(items[index] as T, index);
		}
	});

	await Promise.all(workers);
	return results;
}

export type TrendPageSchema = AppstorePageSchema & {
	rank: number;
	trendDeltaText: string;
};

export function applyReadmeReplacements(
	readme: string,
	slug: string,
	replacements: TemplateOverride['readme_replacements'],
): string {
	let result = readme;
	for (const { find, replace } of replacements ?? []) {
		if (!find) {
			throw new Error(`readme replacement find value is empty for template ${slug}`);
		}
		if (!result.includes(find)) {
			throw new Error(`readme replacement target not found for template ${slug}: ${find}`);
		}
		result = result.replaceAll(find, replace);
	}
	return result;
}

export function resolveTemplateUpdatedAt(override?: TemplateOverride): string | undefined {
	const updatedAt = override?.updatedAt;
	if (updatedAt === undefined) {
		return undefined;
	}
	const parsed = new Date(updatedAt);
	if (
		!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u.test(updatedAt) ||
		Number.isNaN(parsed.getTime()) ||
		parsed.toISOString().replace(/\.\d{3}Z$/u, 'Z') !== updatedAt
	) {
		throw new Error(`updatedAt override must be a valid UTC ISO timestamp: ${updatedAt}`);
	}
	return updatedAt;
}

export function serializeIconManifest(manifest: IconManifest): string {
	const portableManifest = Object.fromEntries(
		Object.entries(manifest)
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([slug, entry]) => {
				const { localSource: _localSource, ...portableEntry } = entry;
				return [slug, portableEntry];
			}),
	);
	return `${JSON.stringify(portableManifest, null, '\t')}\n`;
}

export function assertTemplateIconsAvailable(templates: Array<{ slug: string }>, manifest: IconManifest): void {
	const unavailable = templates
		.filter(({ slug }) => {
			const icon = manifest[slug];
			return (icon?.status !== 'downloaded' && icon?.status !== 'copied') || !icon.path;
		})
		.map(({ slug }) => slug);
	if (unavailable.length > 0) {
		throw new Error(`published templates have no usable icon: ${unavailable.join(', ')}`);
	}
}

const CJK_RE = /[一-鿿]/u;
const SEALOS_POSITIONING_PREDICATE_RE =
	/(\bSealos(?:\*\*|\]\([^)]+\))?\s*是)\s*(?:(?:一个|一款)\s*)?(?:(?:构建[在于]|运行[在于]|搭建[在于]|基于)\s*(?:Kubernetes|K8s)\s*(?:之?上|构建|打造)?的\s*)?(?:(?:开源|新一代|智能|云原生)的?\s*)?(?:AI\s*(?:辅助|驱动|赋能|原生)?的?\s*)?云操作系统/giu;
const SEALOS_POSITIONING_NOUN_RE =
	/(\bSealos(?:\*\*|\]\([^)]+\))?)\s*(?:(?:开源|新一代|智能|云原生)的?\s*)?(?:AI\s*(?:辅助|驱动|赋能|原生)?的?\s*)?云操作系统/giu;

export function normalizeTemplatePositioningCopy(text: string): string {
	return text
		.replace(SEALOS_POSITIONING_PREDICATE_RE, '$1极低运维门槛的应用上线平台')
		.replace(SEALOS_POSITIONING_NOUN_RE, '$1 应用上线平台');
}

export function normalizeHttpUrl(input?: string): string | undefined {
	if (!input) {
		return undefined;
	}

	const trimmed = input.trim();
	if (!trimmed) {
		return undefined;
	}

	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
			return undefined;
		}
		return parsed.toString();
	} catch {
		return undefined;
	}
}

export function normalizeGitHubUrl(input?: string): string | undefined {
	if (!input) {
		return undefined;
	}

	const trimmed = input.trim();
	if (!trimmed) {
		return undefined;
	}

	const scpLikeMatch = trimmed.match(/^git@github\.com:(.+)$/u);
	const candidate = scpLikeMatch ? `https://github.com/${scpLikeMatch[1]}` : trimmed;
	const directRepoMatch = candidate.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/u);
	if (directRepoMatch) {
		const [, owner, repo] = directRepoMatch;
		if (!owner || !repo) {
			return undefined;
		}
		return `https://github.com/${owner}/${repo}`;
	}

	let parsedUrl: URL;
	try {
		parsedUrl = new URL(candidate);
	} catch {
		return undefined;
	}

	const hostname = parsedUrl.hostname.toLowerCase();
	if (hostname !== 'github.com' && hostname !== 'www.github.com') {
		return undefined;
	}

	const [owner, repoWithOptionalSuffix] = parsedUrl.pathname.split('/').filter(Boolean);
	const repo = repoWithOptionalSuffix?.replace(/\.git$/u, '');
	if (!owner || !repo) {
		return undefined;
	}

	return `https://github.com/${owner}/${repo}`;
}

function assertTemplateSpec(manifestPath: string, manifest: unknown): TemplateManifest {
	if (!manifest || typeof manifest !== 'object') {
		throw new Error(`template manifest must be an object: ${manifestPath}`);
	}

	const typedManifest = manifest as TemplateManifest;
	if (!typedManifest.spec) {
		throw new Error(`template manifest is missing spec: ${manifestPath}`);
	}

	if (!typedManifest.spec.title || !typedManifest.spec.templateType) {
		throw new Error(`template spec is missing required fields: ${manifestPath}`);
	}

	return typedManifest;
}

function isTemplateManifestDocument(manifest: unknown): manifest is TemplateManifest {
	if (!manifest || typeof manifest !== 'object') {
		return false;
	}

	const candidate = manifest as { kind?: unknown };
	return candidate.kind === 'Template';
}

export function parseTemplateManifest(manifestPath: string, source: string): TemplateManifest | null {
	const documents = source
		.split(/^---\s*$/mu)
		.map((documentSource) => documentSource.trim())
		.filter((documentSource) => documentSource.length > 0);

	for (const documentSource of documents) {
		let parsed: unknown;
		try {
			parsed = load(documentSource);
		} catch {
			continue;
		}
		if (isTemplateManifestDocument(parsed)) {
			return assertTemplateSpec(manifestPath, parsed);
		}
	}

	return null;
}

export function isPublishedTemplate(manifest: TemplateManifest): boolean {
	return manifest.spec.draft !== true;
}

export function resolveTemplateIdentifiers(
	manifestPath: string,
	manifest: TemplateManifest,
): { slug: string; templateName: string } {
	const fileSlug = path.basename(manifestPath).replace(/\.ya?ml$/u, '');
	const dirSlug = fileSlug === 'index' ? path.basename(path.dirname(manifestPath)) : fileSlug;
	const rawName = manifest.metadata?.name?.trim() || dirSlug.trim();

	if (!rawName || rawName === '.' || rawName === '..' || rawName.includes('/') || rawName.includes('\\')) {
		throw new Error(`invalid template identifier "${rawName}" in ${manifestPath}`);
	}

	return {
		slug: rawName.toLowerCase(),
		templateName: rawName,
	};
}

function cleanMarkdownParagraph(paragraph: string): string {
	return paragraph
		.replace(/!\[[^\]]*\]\([^)]+\)/gu, '')
		.replace(/\[([^\]]+)\]\([^)]+\)/gu, '$1')
		.replace(/<[^>]+>/gu, ' ')
		.replace(/`([^`]+)`/gu, '$1')
		.replace(/(\*\*|__|\*|_|~~)/gu, '')
		.replace(/\s+/gu, ' ')
		.trim();
}

function isIgnorableReadmeLine(trimmed: string): boolean {
	if (!trimmed) return true;
	if (/^#{1,6}\s/u.test(trimmed)) return true;
	if (/^[-*_]{3,}$/u.test(trimmed)) return true;
	if (/^>/u.test(trimmed)) return true;
	if (/^\|/u.test(trimmed)) return true;
	if (/^<!--[\s\S]*-->$/u.test(trimmed)) return true;
	if (/^<[^>]+>$/u.test(trimmed)) return true;
	if (/^(?:!\[[^\]]*\]\([^)]+\)\s*)+$/u.test(trimmed)) return true;
	if (/^(?:\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)\s*)+$/u.test(trimmed)) return true;
	return false;
}

function extractFirstChineseParagraph(readmeZh?: string): string | undefined {
	if (!readmeZh) {
		return undefined;
	}

	const withoutFrontmatter = readmeZh.replace(/^---\s*\n[\s\S]*?\n---\s*(?:\n|$)/u, '');
	const lines = withoutFrontmatter.split(/\r?\n/u);
	let inFence = false;
	let buffer: string[] = [];

	const flushParagraph = (): string | undefined => {
		if (buffer.length === 0) {
			return undefined;
		}
		const cleaned = cleanMarkdownParagraph(buffer.join(' '));
		buffer = [];
		if (cleaned && CJK_RE.test(cleaned)) {
			return cleaned;
		}
		return undefined;
	};

	for (const line of lines) {
		const trimmed = line.trim();
		if (/^(```|~~~)/u.test(trimmed)) {
			const match = flushParagraph();
			if (match) return match;
			inFence = !inFence;
			continue;
		}
		if (inFence) {
			continue;
		}
		if (isIgnorableReadmeLine(trimmed)) {
			const match = flushParagraph();
			if (match) return match;
			continue;
		}
		buffer.push(trimmed);
	}

	return flushParagraph();
}

export function resolveTemplateTitle(spec: TemplateSpec): string {
	return spec.i18n?.zh?.title?.trim() || spec.title;
}

export function resolveChineseDescription({
	spec,
	readmeZh,
	slug,
}: {
	spec: TemplateSpec;
	readmeZh?: string;
	slug: string;
}): string {
	const zhI18nDesc = spec.i18n?.zh?.description?.replace(/\s+/gu, ' ').trim();
	if (zhI18nDesc && CJK_RE.test(zhI18nDesc)) {
		return normalizeTemplatePositioningCopy(zhI18nDesc);
	}

	const specDesc = spec.description?.replace(/\s+/gu, ' ').trim();
	if (specDesc && CJK_RE.test(specDesc)) {
		return normalizeTemplatePositioningCopy(specDesc);
	}

	const readmeSummary = extractFirstChineseParagraph(readmeZh);
	if (readmeSummary) {
		return normalizeTemplatePositioningCopy(readmeSummary);
	}

	if (specDesc) {
		return normalizeTemplatePositioningCopy(specDesc);
	}

	throw new Error(`missing description for template: ${slug}`);
}

export function resolveTemplateCategory({
	slug,
	specCategories,
	validCategories,
	categoryOverrides,
}: {
	slug: string;
	specCategories?: string[];
	validCategories: readonly string[];
	categoryOverrides: Record<string, string>;
}): string {
	const validSet = new Set(validCategories);
	const override = categoryOverrides[slug] ?? categoryOverrides[slug.toLowerCase()];
	if (override) {
		const normalizedOverride = override.trim().toLowerCase();
		if (!validSet.has(normalizedOverride)) {
			throw new Error(`unknown override category "${normalizedOverride}" for template: ${slug}`);
		}
		return normalizedOverride;
	}

	const primary = specCategories?.[0]?.trim().toLowerCase();
	if (!primary) {
		throw new Error(`missing category for template: ${slug}`);
	}
	if (!validSet.has(primary)) {
		throw new Error(`unknown category "${primary}" for template: ${slug}`);
	}
	return primary;
}

export function mergeTemplateInputs(
	inputs?: Record<string, TemplateInput>,
	zhInputs?: Record<string, Partial<TemplateInput>>,
): TemplateNormalizedInput[] | undefined {
	if (!inputs) {
		return undefined;
	}

	const entries = Object.entries(inputs);
	if (entries.length === 0) {
		return undefined;
	}

	return entries.map(([key, def]) => {
		const zh = zhInputs?.[key];
		const description = normalizeTemplatePositioningCopy(
			(zh?.description?.trim() || def.description?.trim() || '').replace(/\s+/gu, ' '),
		);
		const type = String(def.type || 'string');
		const rawDefault = zh?.default ?? def.default;
		const defaultStr =
			rawDefault !== undefined && rawDefault !== null && String(rawDefault) !== ''
				? String(rawDefault)
				: undefined;
		const required = typeof def.required === 'boolean' ? def.required : undefined;
		const rawOptions = zh?.options ?? def.options;
		const options = Array.isArray(rawOptions) && rawOptions.length > 0 ? rawOptions.map(String) : undefined;

		return {
			key,
			description,
			type,
			...(defaultStr !== undefined ? { default: defaultStr } : {}),
			...(required !== undefined ? { required } : {}),
			...(options !== undefined ? { options } : {}),
		};
	});
}

function parseHtmlAttributes(attrsText: string): Record<string, string> {
	const attrs: Record<string, string> = {};
	const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gu;
	for (const match of attrsText.matchAll(attrRegex)) {
		const name = match[1]?.toLowerCase();
		const value = match[2] ?? match[3] ?? match[4] ?? '';
		if (name) {
			attrs[name] = value;
		}
	}
	return attrs;
}

function convertHtmlMediaOutsideFences(markdown: string): string {
	const lines = markdown.split(/\r?\n/u);
	let inFence = false;
	const processed: string[] = [];

	for (const line of lines) {
		const trimmed = line.trim();
		if (/^(```|~~~)/u.test(trimmed)) {
			inFence = !inFence;
			processed.push(line);
			continue;
		}
		if (inFence) {
			processed.push(line);
			continue;
		}

		let nextLine = line.replace(/<img\b([^>]*)>/giu, (_full, attrsText: string) => {
			const attrs = parseHtmlAttributes(attrsText);
			const src = attrs['src']?.trim();
			if (!src) {
				return '';
			}
			const alt = (attrs['alt'] ?? '').replace(/[[\]]/gu, '').trim();
			return `![${alt}](${src})`;
		});

		nextLine = nextLine.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/giu, (full, attrsText: string, inner: string) => {
			const attrs = parseHtmlAttributes(attrsText);
			const href = attrs['href']?.trim();
			if (!href) {
				return full;
			}
			const label = inner.replace(/\s+/gu, ' ').trim();
			if (!label) {
				return href;
			}
			return `[${label}](${href})`;
		});

		processed.push(nextLine);
	}

	return processed.join('\n');
}

function splitMarkdownTarget(rawInner: string): { target: string; titleSuffix: string } {
	const trimmed = rawInner.trim();
	const bracketMatch = trimmed.match(/^<([^>]+)>(\s+["'][^"']*["'])?$/u);
	if (bracketMatch?.[1]) {
		return {
			target: bracketMatch[1].trim(),
			titleSuffix: bracketMatch[2] ?? '',
		};
	}

	const spaceMatch = trimmed.match(/^(\S+)(\s+["'][\s\S]*["'])?$/u);
	if (spaceMatch?.[1]) {
		return {
			target: spaceMatch[1].trim(),
			titleSuffix: spaceMatch[2] ?? '',
		};
	}

	return { target: trimmed, titleSuffix: '' };
}

const UPSTREAM_TEMPLATE_RAW_URL_RE =
	/^https:\/\/raw\.githubusercontent\.com\/labring-actions\/templates\/[^/]+\/template\/([^/]+)\/(.+)$/iu;

function extractUpstreamTemplateRelativePath(rawTarget: string, slug: string, templateDir: string): string | undefined {
	const match = rawTarget.match(UPSTREAM_TEMPLATE_RAW_URL_RE);
	if (!match?.[1] || !match[2]) {
		return undefined;
	}
	const dirName = match[1].toLowerCase();
	const templateBaseName = path.basename(templateDir).toLowerCase();
	if (dirName !== slug.toLowerCase() && dirName !== templateBaseName) {
		return undefined;
	}
	return match[2];
}

async function resolveAndCopyRelativeAsset({
	rawTarget,
	slug,
	templateDir,
	assetsOutputDir,
	screenshotRoutePath,
}: {
	rawTarget: string;
	slug: string;
	templateDir: string;
	assetsOutputDir: string;
	screenshotRoutePath?: string;
}): Promise<string> {
	const upstreamRelativePath = extractUpstreamTemplateRelativePath(rawTarget, slug, templateDir);
	const effectiveTarget = upstreamRelativePath ?? rawTarget;

	if (
		!effectiveTarget ||
		/^(?:https?:|data:|mailto:|#)/iu.test(effectiveTarget) ||
		effectiveTarget.startsWith('/appstore/')
	) {
		return effectiveTarget;
	}

	if (effectiveTarget.startsWith('/')) {
		return effectiveTarget;
	}

	const pathWithoutHashQuery = effectiveTarget.split(/[?#]/u)[0] ?? effectiveTarget;
	let decodedPath = pathWithoutHashQuery;
	try {
		decodedPath = decodeURIComponent(pathWithoutHashQuery);
	} catch {
		decodedPath = pathWithoutHashQuery;
	}

	const rootResolved = path.resolve(templateDir);
	const resolved = path.resolve(rootResolved, decodedPath);
	const prefix = rootResolved.endsWith(path.sep) ? rootResolved : `${rootResolved}${path.sep}`;
	if (resolved !== rootResolved && !resolved.startsWith(prefix)) {
		throw new Error(`path traversal blocked in ${slug}: ${rawTarget}`);
	}

	if (screenshotRoutePath && /^website-screenshot\.(?:png|jpe?g|webp|gif)$/iu.test(path.basename(resolved))) {
		return screenshotRoutePath;
	}

	const stats = await stat(resolved).catch(() => null);
	if (!stats?.isFile()) {
		throw new Error(`missing relative asset in ${slug}: ${rawTarget}`);
	}

	const relPosix = path.relative(rootResolved, resolved).split(path.sep).join('/');
	const destPath = path.join(assetsOutputDir, slug, ...relPosix.split('/'));
	await mkdir(path.dirname(destPath), { recursive: true });
	await copyFile(resolved, destPath);
	return `/appstore/assets/${slug}/${relPosix}`;
}

function resolveRepoRelativeLink({
	rawTarget,
	slug,
	templateDir,
	repoRootDir,
	repoBlobBaseUrl,
}: {
	rawTarget: string;
	slug: string;
	templateDir: string;
	repoRootDir?: string;
	repoBlobBaseUrl?: string;
}): string {
	const pathWithoutHashQuery = rawTarget.split(/[?#]/u)[0] ?? rawTarget;
	const suffix = rawTarget.slice(pathWithoutHashQuery.length);
	let decodedPath = pathWithoutHashQuery;
	try {
		decodedPath = decodeURIComponent(pathWithoutHashQuery);
	} catch {
		decodedPath = pathWithoutHashQuery;
	}

	const templateRootResolved = path.resolve(templateDir);
	const resolved = path.resolve(templateRootResolved, decodedPath);
	const templatePrefix = templateRootResolved.endsWith(path.sep)
		? templateRootResolved
		: `${templateRootResolved}${path.sep}`;
	if (resolved === templateRootResolved || resolved.startsWith(templatePrefix)) {
		return rawTarget;
	}

	if (repoRootDir && repoBlobBaseUrl) {
		const repoRootResolved = path.resolve(repoRootDir);
		const repoPrefix = repoRootResolved.endsWith(path.sep) ? repoRootResolved : `${repoRootResolved}${path.sep}`;
		if (resolved === repoRootResolved || resolved.startsWith(repoPrefix)) {
			const relPosix = path.relative(repoRootResolved, resolved).split(path.sep).join('/');
			const normalizedBase = repoBlobBaseUrl.replace(/\/+$/u, '');
			return `${normalizedBase}/${relPosix}${suffix}`;
		}
	}

	throw new Error(`unresolvable relative link in ${slug}: ${rawTarget}`);
}

const SEALOS_CONSOLE_HOST_RE = /^(?:cloud|os)\.sealos\.io$/iu;
const SEALOS_WEB_HOST_RE = /^(?:www\.)?sealos\.(?:io|run)$/iu;

function normalizeGuideMarkdownLinkTarget({
	rawTarget,
	slug,
	templateDir,
	repoRootDir,
	repoBlobBaseUrl,
}: {
	rawTarget: string;
	slug: string;
	templateDir: string;
	repoRootDir?: string;
	repoBlobBaseUrl?: string;
}): string {
	if (
		!rawTarget ||
		rawTarget.startsWith('#') ||
		rawTarget.startsWith('/appstore/') ||
		rawTarget.startsWith('/products/') ||
		/^(?:mailto:|data:|tel:)/iu.test(rawTarget)
	) {
		return rawTarget;
	}

	const candidate = /^(?:cloud|os)\.sealos\.io(?:\/|[?#]|$)/iu.test(rawTarget) ? `https://${rawTarget}` : rawTarget;

	if (/^https?:\/\//iu.test(candidate)) {
		let parsed: URL;
		try {
			parsed = new URL(candidate);
		} catch {
			return rawTarget;
		}
		const hostname = parsed.hostname.toLowerCase();
		if (SEALOS_CONSOLE_HOST_RE.test(hostname)) {
			const hadTrailingSlash = parsed.pathname === '/' && candidate.endsWith('/');
			const pathname =
				parsed.pathname === '/' && !parsed.search && !parsed.hash && !hadTrailingSlash ? '' : parsed.pathname;
			return `https://cloud.sealos.run${pathname}${parsed.search}${parsed.hash}`;
		}
		if (SEALOS_WEB_HOST_RE.test(hostname)) {
			const appMatch = parsed.pathname.match(/^\/(?:appstore|products\/app-store)(?:\/([^/]+))?\/?$/iu);
			if (appMatch) {
				const rawSlug = appMatch[1]?.toLowerCase();
				const mappedSlug = rawSlug === 'lobe-chat' ? 'lobehub' : rawSlug;
				const basePath = mappedSlug ? `/products/app-store/${mappedSlug}` : '/products/app-store';
				return `${basePath}${parsed.search}${parsed.hash}`;
			}
			if (/^\/docs(?:\/docs)?\/(?:user-guide|guides)\/templates\/?$/iu.test(parsed.pathname)) {
				return `https://sealos.cn/docs/guides/appstore${parsed.search}${parsed.hash}`;
			}
			return `https://sealos.cn${parsed.pathname}${parsed.search}${parsed.hash}`;
		}
		return rawTarget;
	}

	if (rawTarget.startsWith('/')) {
		return rawTarget;
	}

	return resolveRepoRelativeLink({
		rawTarget,
		slug,
		templateDir,
		repoRootDir,
		repoBlobBaseUrl,
	});
}

function rewriteInlineMarkdownLinks({
	line,
	slug,
	templateDir,
	repoRootDir,
	repoBlobBaseUrl,
}: {
	line: string;
	slug: string;
	templateDir: string;
	repoRootDir?: string;
	repoBlobBaseUrl?: string;
}): string {
	const linkMatches = [...line.matchAll(/(?<!!)\[((?:!\[[^\]]*\]\([^)]*\)|[^\]])+)\]\(([^)]+)\)/gu)];
	let rebuilt = '';
	let lastIndex = 0;

	for (const match of linkMatches) {
		const matchIndex = match.index ?? 0;
		rebuilt += line.slice(lastIndex, matchIndex);
		const label = match[1] ?? '';
		const rawInner = match[2] ?? '';
		const { target, titleSuffix } = splitMarkdownTarget(rawInner);
		const rewrittenTarget = normalizeGuideMarkdownLinkTarget({
			rawTarget: target,
			slug,
			templateDir,
			repoRootDir,
			repoBlobBaseUrl,
		});
		rebuilt += `[${label}](${rewrittenTarget}${titleSuffix})`;
		lastIndex = matchIndex + match[0].length;
	}

	rebuilt += line.slice(lastIndex);
	return rebuilt.replace(
		/点击\s*\*\*Deploy Now(?:\s*\/\s*立即部署|（立即部署）)?\*\*(?:（立即部署）)?/gu,
		'点击 **在 Sealos 一键部署**',
	);
}

export async function normalizeMarkdownAndAssets({
	markdown,
	slug,
	templateDir,
	assetsOutputDir,
	screenshotRoutePath,
	repoRootDir,
	repoBlobBaseUrl,
}: {
	markdown: string;
	slug: string;
	templateDir: string;
	assetsOutputDir: string;
	screenshotRoutePath?: string;
	repoRootDir?: string;
	repoBlobBaseUrl?: string;
}): Promise<string> {
	const withoutTopHeading = markdown
		.trimStart()
		.replace(/^#\s+[^\r\n]+(?:\r?\n)+/u, '')
		.trimStart();

	const withConvertedHtml = convertHtmlMediaOutsideFences(withoutTopHeading);
	const lines = withConvertedHtml.split(/\r?\n/u);
	let inFence = false;
	const outputLines: string[] = [];

	for (const line of lines) {
		const trimmed = line.trim();
		if (/^(```|~~~)/u.test(trimmed)) {
			inFence = !inFence;
			outputLines.push(line);
			continue;
		}
		if (inFence) {
			outputLines.push(line);
			continue;
		}

		const imageMatches = [...line.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/gu)];
		let withLocalizedImages = line;
		if (imageMatches.length > 0) {
			let rebuilt = '';
			let lastIndex = 0;
			for (const match of imageMatches) {
				const matchIndex = match.index ?? 0;
				rebuilt += line.slice(lastIndex, matchIndex);
				const alt = match[1] ?? '';
				const rawInner = match[2] ?? '';
				const { target, titleSuffix } = splitMarkdownTarget(rawInner);
				const rewrittenTarget = await resolveAndCopyRelativeAsset({
					rawTarget: target,
					slug,
					templateDir,
					assetsOutputDir,
					screenshotRoutePath,
				});
				rebuilt += `![${alt}](${rewrittenTarget}${titleSuffix})`;
				lastIndex = matchIndex + match[0].length;
			}
			rebuilt += line.slice(lastIndex);
			withLocalizedImages = rebuilt;
		}

		outputLines.push(
			normalizeTemplatePositioningCopy(
				rewriteInlineMarkdownLinks({
					line: withLocalizedImages,
					slug,
					templateDir,
					repoRootDir,
					repoBlobBaseUrl,
				}),
			),
		);
	}

	return `${outputLines.join('\n').trim()}\n`;
}

function stripUndefinedEntries(record: Record<string, unknown>): Record<string, unknown> {
	return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}

export function renderAppstoreMarkdown(frontmatter: AppstorePageSchema | TrendPageSchema, body: string): string {
	const cleaned = stripUndefinedEntries(frontmatter);
	const yaml = dump(cleaned, { lineWidth: -1, noRefs: true }).trimEnd();
	const trimmedBody = body.trim();
	return `---\n${yaml}\n---\n\n${trimmedBody ? `${trimmedBody}\n` : ''}`;
}
