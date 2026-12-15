import { readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRootUrl = `${pathToFileURL(repoRoot).href}/`;
const NEXT_INTL_NAVIGATION_URL = pathToFileURL(path.join(repoRoot, 'libs/i18n/navigation.ts')).href;
const STUB_SCHEME = 'tsx-test-stub:';
const NEXT_NAVIGATION_STUB_URL = `${STUB_SCHEME}next/navigation`;
const NEXT_INTL_NAVIGATION_STUB_URL = `${STUB_SCHEME}libs/i18n/navigation`;
const SVG_STUB_PREFIX = `${STUB_SCHEME}svg/`;
const CSS_STUB_PREFIX = `${STUB_SCHEME}css/`;

const NAVIGATION_STUB_SOURCE = [
	"import React from 'react';",
	'export function Link({ href, children, ...props }) {',
	"	return React.createElement('a', { href: String(href), ...props }, children);",
	'}',
	"export function usePathname() { return '/'; }",
].join('\n');

const NEXT_NAVIGATION_STUB_SOURCE = [
	'export function useSearchParams() {',
	'	return new URLSearchParams();',
	'}',
].join('\n');

const SVG_STUB_SOURCE = "export default { src: 'data:image/svg+xml,', width: 16, height: 16 };";
const CSS_STUB_SOURCE =
	"export default new Proxy({}, { get: (target, prop) => (typeof prop === 'symbol' || prop in target ? Reflect.get(target, prop) : String(prop)) });";

function splitSpecifierSuffix(specifier: string): { pathPart: string; suffix: string } {
	const suffixIndex = specifier.search(/[?#]/);
	if (suffixIndex === -1) {
		return { pathPart: specifier, suffix: '' };
	}
	return {
		pathPart: specifier.slice(0, suffixIndex),
		suffix: specifier.slice(suffixIndex),
	};
}

function getCandidatePaths(basePath: string): string[] {
	if (basePath.endsWith('.js')) {
		const stem = basePath.slice(0, -3);
		return [basePath, `${stem}.ts`, `${stem}.tsx`];
	}
	if (basePath.endsWith('.jsx')) {
		const stem = basePath.slice(0, -4);
		return [basePath, `${stem}.tsx`, `${stem}.ts`];
	}
	return [
		basePath,
		`${basePath}.ts`,
		`${basePath}.tsx`,
		path.join(basePath, 'index.ts'),
		path.join(basePath, 'index.tsx'),
	];
}

function decodeRelativeFilePath(relativePath: string, baseUrl: string): string | null {
	try {
		return fileURLToPath(new URL(relativePath, baseUrl));
	} catch {
		return null;
	}
}

export interface TsxTestHooksOptions {
	stubNavigation?: boolean;
	stubSvg?: boolean;
	stubCss?: boolean;
}

export function registerTsxTestHooks(options: TsxTestHooksOptions = {}) {
	const { stubNavigation = false, stubSvg = false, stubCss = false } = options;
	const candidateCache = new Map<string, string | null>();

	function resolveCandidateFile(basePath: string): string | null {
		if (candidateCache.has(basePath)) {
			return candidateCache.get(basePath) ?? null;
		}
		let resolved: string | null = null;
		for (const candidate of getCandidatePaths(basePath)) {
			if (statSync(candidate, { throwIfNoEntry: false })?.isFile()) {
				resolved = candidate;
				break;
			}
		}
		candidateCache.set(basePath, resolved);
		return resolved;
	}

	function toStubUrl(fileUrl: string, suffix: string): string | null {
		if (stubNavigation && fileUrl === NEXT_INTL_NAVIGATION_URL) {
			return `${NEXT_INTL_NAVIGATION_STUB_URL}${suffix}`;
		}
		if (stubSvg && fileUrl.endsWith('.svg')) {
			return `${SVG_STUB_PREFIX}${encodeURIComponent(fileUrl)}${suffix}`;
		}
		if (stubCss && fileUrl.endsWith('.css')) {
			return `${CSS_STUB_PREFIX}${encodeURIComponent(fileUrl)}${suffix}`;
		}
		return null;
	}

	return registerHooks({
		resolve(specifier, context, nextResolve) {
			const effectiveContext = context.parentURL?.startsWith(STUB_SCHEME)
				? { ...context, parentURL: repoRootUrl }
				: context;
			const { pathPart, suffix } = splitSpecifierSuffix(specifier);
			if (stubNavigation && pathPart === 'next/navigation') {
				return { url: `${NEXT_NAVIGATION_STUB_URL}${suffix}`, shortCircuit: true };
			}
			if (pathPart.startsWith('@/')) {
				const basePath = decodeRelativeFilePath(`./${pathPart.slice(2)}`, repoRootUrl);
				const resolved = basePath ? resolveCandidateFile(basePath) : null;
				if (resolved) {
					const fileUrl = pathToFileURL(resolved).href;
					const stubUrl = toStubUrl(fileUrl, suffix);
					if (stubUrl) {
						return { url: stubUrl, shortCircuit: true };
					}
					return nextResolve(`${fileUrl}${suffix}`, effectiveContext);
				}
			}
			if (
				(pathPart.startsWith('./') || pathPart.startsWith('../')) &&
				effectiveContext.parentURL?.startsWith('file://') &&
				!effectiveContext.parentURL.includes('/node_modules/')
			) {
				const basePath = decodeRelativeFilePath(pathPart, effectiveContext.parentURL);
				const resolved = basePath ? resolveCandidateFile(basePath) : null;
				if (resolved) {
					const fileUrl = pathToFileURL(resolved).href;
					const stubUrl = toStubUrl(fileUrl, suffix);
					if (stubUrl) {
						return { url: stubUrl, shortCircuit: true };
					}
					return nextResolve(`${fileUrl}${suffix}`, effectiveContext);
				}
			}
			const resolved = nextResolve(specifier, effectiveContext);
			if (resolved.url.startsWith('file://')) {
				const resolvedParts = splitSpecifierSuffix(resolved.url);
				const stubUrl = toStubUrl(resolvedParts.pathPart, resolvedParts.suffix);
				if (stubUrl) {
					return { url: stubUrl, shortCircuit: true };
				}
			}
			return resolved;
		},
		load(url, context, nextLoad) {
			if (url.startsWith(STUB_SCHEME)) {
				const { pathPart } = splitSpecifierSuffix(url);
				if (stubNavigation && pathPart === NEXT_NAVIGATION_STUB_URL) {
					return { format: 'module', source: NEXT_NAVIGATION_STUB_SOURCE, shortCircuit: true };
				}
				if (stubNavigation && pathPart === NEXT_INTL_NAVIGATION_STUB_URL) {
					return { format: 'module', source: NAVIGATION_STUB_SOURCE, shortCircuit: true };
				}
				if (stubSvg && pathPart.startsWith(SVG_STUB_PREFIX)) {
					return { format: 'module', source: SVG_STUB_SOURCE, shortCircuit: true };
				}
				if (stubCss && pathPart.startsWith(CSS_STUB_PREFIX)) {
					return { format: 'module', source: CSS_STUB_SOURCE, shortCircuit: true };
				}
				return nextLoad(url, context);
			}
			if (url.startsWith('file://')) {
				const { pathPart } = splitSpecifierSuffix(url);
				if (pathPart.endsWith('.tsx')) {
					const filePath = fileURLToPath(pathPart);
					const source = readFileSync(filePath, 'utf8');
					const { outputText } = ts.transpileModule(source, {
						fileName: filePath,
						compilerOptions: {
							jsx: ts.JsxEmit.ReactJSX,
							module: ts.ModuleKind.ESNext,
							target: ts.ScriptTarget.ES2022,
						},
					});
					return { format: 'module', source: outputText, shortCircuit: true };
				}
			}
			return nextLoad(url, context);
		},
	});
}
