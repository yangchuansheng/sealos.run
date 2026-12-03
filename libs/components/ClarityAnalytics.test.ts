import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { getClarityScriptUrl, normalizeClarityProjectId } from '../seo/clarity.ts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === 'next/script') {
			return nextResolve('next/script.js', context);
		}
		if (specifier.startsWith('@/')) {
			const basePath = path.join(repoRoot, specifier.slice(2));
			for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`, path.join(basePath, 'index.ts')]) {
				if (existsSync(candidate)) {
					return nextResolve(pathToFileURL(candidate).href, context);
				}
			}
		}
		if (
			specifier.startsWith('./') &&
			context.parentURL?.startsWith('file://') &&
			!context.parentURL.includes(`${path.sep}node_modules${path.sep}`)
		) {
			const parentDir = path.dirname(fileURLToPath(context.parentURL));
			const basePath = path.join(parentDir, specifier);
			for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`]) {
				if (existsSync(candidate)) {
					return nextResolve(pathToFileURL(candidate).href, context);
				}
			}
		}
		return nextResolve(specifier, context);
	},
	load(url, context, nextLoad) {
		if (url.startsWith('file://') && (url.endsWith('.tsx') || url.endsWith('.ts'))) {
			const source = readFileSync(fileURLToPath(url), 'utf8');
			const { outputText } = ts.transpileModule(source, {
				fileName: fileURLToPath(url),
				compilerOptions: {
					jsx: ts.JsxEmit.React,
					module: ts.ModuleKind.ESNext,
					target: ts.ScriptTarget.ES2022,
				},
			});
			return { format: 'module', source: outputText, shortCircuit: true };
		}
		return nextLoad(url, context);
	},
});

const acquisitionHandoff = await import('../utils/acquisition-handoff.ts');
const { ClarityAnalytics } = await import('./ClarityAnalytics.tsx');

test('ClarityAnalytics renders nothing during SSR or when projectId is missing/invalid', () => {
	assert.equal(renderToStaticMarkup(React.createElement(ClarityAnalytics, {})), '');
	assert.equal(renderToStaticMarkup(React.createElement(ClarityAnalytics, { projectId: 'bad/id' })), '');
	assert.equal(renderToStaticMarkup(React.createElement(ClarityAnalytics, { projectId: 'proj_1234' })), '');
});

test('ClarityAnalytics initializes stub, handles granted/unspecified/denied/re-grant transitions and remount denial, and never calls identify', async () => {
	const componentSource = readFileSync(path.join(repoRoot, 'libs/components/ClarityAnalytics.tsx'), 'utf8');
	const componentCode = ts.transpileModule(componentSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;

	const values = new Map<string, string>();
	const windowTarget = new EventTarget() as EventTarget & {
		clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
		dataLayer: unknown[];
		localStorage: {
			getItem: (k: string) => string | null;
			setItem: (k: string, v: string) => void;
			removeItem: (k: string) => void;
		};
		location: { href: string };
	};
	windowTarget.dataLayer = [];
	windowTarget.localStorage = {
		getItem: (k) => values.get(k) ?? null,
		setItem: (k, v) => values.set(k, v),
		removeItem: (k) => values.delete(k),
	};
	windowTarget.location = { href: 'https://sealos.cn/' };

	const readyEvents: string[] = [];
	windowTarget.addEventListener('sealos:clarity-ready', (event) => readyEvents.push(event.type));

	const createRuntime = () => ({
		storage: windowTarget.localStorage,
		href: windowTarget.location.href,
		referrer: '',
		cookie: '',
		writeCookie: () => {},
		consentUpdates: windowTarget.dataLayer,
		analyticsEnabled: false,
		randomId: () => 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643',
	});

	const mountInstance = () => {
		const states: unknown[] = [];
		const refs: Array<{ current: unknown }> = [];
		const effects: Array<{ deps: unknown[] | undefined; cleanup?: () => void }> = [];
		let stateCursor = 0;
		let refCursor = 0;
		let effectCursor = 0;
		let lastRendered: unknown = null;

		const render = () => {
			stateCursor = 0;
			refCursor = 0;
			effectCursor = 0;
			const exports: Record<string, unknown> = {};
			const reactStub = {
				default: {
					useState: (initial: unknown) => {
						const idx = stateCursor++;
						if (!(idx in states)) states[idx] = initial;
						return [
							states[idx],
							(next: unknown) => {
								states[idx] =
									typeof next === 'function'
										? (next as (prev: unknown) => unknown)(states[idx])
										: next;
							},
						];
					},
					useRef: (initial: unknown) => {
						const idx = refCursor++;
						if (!refs[idx]) refs[idx] = { current: initial };
						return refs[idx];
					},
					useEffect: (fn: () => (() => void) | undefined, deps?: unknown[]) => {
						const idx = effectCursor++;
						const prev = effects[idx];
						const changed =
							!prev || !deps || !prev.deps || deps.some((dep, i) => !Object.is(dep, prev.deps?.[i]));
						if (changed) {
							prev?.cleanup?.();
							effects[idx] = { deps, cleanup: fn() ?? undefined };
						}
					},
				},
				useState: undefined as unknown,
				useRef: undefined as unknown,
				useEffect: undefined as unknown,
			};
			reactStub.useState = reactStub.default.useState;
			reactStub.useRef = reactStub.default.useRef;
			reactStub.useEffect = reactStub.default.useEffect;

			const jsxRuntime = {
				jsx: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
				jsxs: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
			};
			const exportsObj: { ClarityAnalytics?: (props: { projectId?: string }) => unknown } = exports;
			vm.runInNewContext(componentCode, {
				exports: exportsObj,
				require: (name: string) => {
					if (name === 'react') return reactStub;
					if (name === 'react/jsx-runtime') return jsxRuntime;
					if (name === 'next/script') return 'NextScript';
					if (name === '@/libs/seo/clarity') {
						return { normalizeClarityProjectId, getClarityScriptUrl };
					}
					if (name === '@/libs/utils/acquisition-handoff') {
						return {
							...acquisitionHandoff,
							createBrowserAcquisitionRuntime: createRuntime,
						};
					}
					throw new Error(`Unexpected require: ${name}`);
				},
				window: windowTarget,
				Event,
			});
			lastRendered = exportsObj.ClarityAnalytics?.({ projectId: 'proj_1234' });
		};

		const unmount = () => {
			for (const effect of effects) effect.cleanup?.();
		};

		return { render, unmount, getRendered: () => lastRendered };
	};

	const previousWindow = (globalThis as { window?: unknown }).window;
	(globalThis as { window?: unknown }).window = windowTarget;
	try {
		const originalPush = windowTarget.dataLayer.push;
		const inst1 = mountInstance();
		inst1.render();
		inst1.render();

		const element = inst1.getRendered() as { type: string; props: Record<string, unknown> } | null;
		assert.equal(element?.type, 'NextScript');
		assert.equal(element?.props['id'], 'microsoft-clarity');
		assert.equal(element?.props['strategy'], 'afterInteractive');
		assert.equal(element?.props['src'], 'https://www.clarity.ms/tag/proj_1234');
		assert.equal('dangerouslySetInnerHTML' in (element?.props ?? {}), false);
		assert.deepEqual(readyEvents, ['sealos:clarity-ready']);

		const readQueue = () =>
			JSON.parse(JSON.stringify((windowTarget.clarity?.q ?? []).map((args) => Array.from(args))));
		assert.deepEqual(readQueue(), [['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }]]);
		assert.equal(
			readQueue().some((args: unknown[]) => args[0] === 'identify'),
			false,
		);

		// Explicit unspecified update must revoke active Clarity collection (Finding 1).
		windowTarget.dataLayer.push(['consent', 'update', { analytics_storage: 'unspecified' }]);
		await Promise.resolve();
		assert.deepEqual(readQueue(), [
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
		]);

		// Re-grant sends consentv2 granted and dispatches sealos:clarity-ready.
		windowTarget.dataLayer.push(['consent', 'update', { analytics_storage: 'granted' }]);
		await Promise.resolve();
		assert.deepEqual(readQueue(), [
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
		]);
		assert.deepEqual(readyEvents, ['sealos:clarity-ready', 'sealos:clarity-ready']);

		// Unmount inst1, switch consent to denied while unmounted, remount inst2 directly into denied (Finding 4).
		inst1.unmount();
		assert.equal(windowTarget.dataLayer.push, originalPush);
		windowTarget.dataLayer.push(['consent', 'update', { analytics_storage: 'denied' }]);

		const inst2 = mountInstance();
		inst2.render();
		assert.deepEqual(readQueue(), [
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
		]);
		inst2.unmount();
		assert.equal(windowTarget.dataLayer.push, originalPush);
	} finally {
		if (previousWindow === undefined) delete (globalThis as { window?: unknown }).window;
		else (globalThis as { window?: unknown }).window = previousWindow;
	}
});
