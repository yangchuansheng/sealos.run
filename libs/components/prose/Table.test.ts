import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { registerTsxTestHooks } from '../../../scripts/register-tsx-hooks.ts';

describe('prose Table', () => {
	let tsxHooks: ReturnType<typeof registerTsxTestHooks> | undefined;

	before(() => {
		tsxHooks = registerTsxTestHooks();
	});

	after(() => {
		tsxHooks?.deregister();
	});

	test('prose Table wrapper enables horizontal scrolling instead of clipping wide Markdown tables', async () => {
		const { Table } = await import('./Table.tsx');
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
});
