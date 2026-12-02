import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith('@/')) {
			const basePath = path.join(repoRoot, specifier.slice(2));
			for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`, path.join(basePath, 'index.ts')]) {
				if (existsSync(candidate)) {
					return nextResolve(pathToFileURL(candidate).href, context);
				}
			}
		}
		return nextResolve(specifier, context);
	},
	load(url, context, nextLoad) {
		if (url.startsWith('file://') && url.endsWith('.tsx')) {
			const source = readFileSync(fileURLToPath(url), 'utf8');
			const { outputText } = ts.transpileModule(source, {
				fileName: fileURLToPath(url),
				compilerOptions: {
					jsx: ts.JsxEmit.ReactJSX,
					module: ts.ModuleKind.ESNext,
					target: ts.ScriptTarget.ES2022,
				},
			});
			return { format: 'module', source: outputText, shortCircuit: true };
		}
		return nextLoad(url, context);
	},
});

const { Table } = await import('./Table.tsx');

test('prose Table wrapper enables horizontal scrolling instead of clipping wide Markdown tables', () => {
	const html = renderToStaticMarkup(
		React.createElement(
			Table,
			null,
			React.createElement(
				'tbody',
				null,
				React.createElement('tr', null, React.createElement('td', null, 'cell')),
			),
		),
	);
	assert.ok(html.includes('overflow-x-auto'), `expected overflow-x-auto in: ${html}`);
	assert.equal(html.includes('overflow-hidden'), false, `unexpected overflow-hidden in: ${html}`);
});
