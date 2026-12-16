import assert from 'node:assert/strict';
import test from 'node:test';
import { filterNavLinks } from './nav-links.ts';

const links = [
	{ href: '/products', textI18nKey: 'products' },
	{ href: '/vibegame', textI18nKey: 'vibegame', feature: 'vibegame' as const },
	{ href: '/downloads', textI18nKey: 'downloads' },
];

test('disabled Vibe Game navigation removes only the marked contest link', () => {
	assert.deepEqual(filterNavLinks(links, false), [links[0], links[2]]);
});

test('enabled Vibe Game navigation preserves the configured order', () => {
	assert.deepEqual(filterNavLinks(links, true), links);
});

test('unmarked navigation links remain visible when Vibe Game is disabled', () => {
	assert.deepEqual(filterNavLinks([{ href: '/products' }], false), [{ href: '/products' }]);
});
