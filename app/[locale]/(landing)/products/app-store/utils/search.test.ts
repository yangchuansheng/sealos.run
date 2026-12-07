import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAppStoreSearchUrl, resolveAppStoreSearchTransition } from './search.ts';

test('resolveAppStoreSearchTransition syncs initial mount URL param, query changes, and clears state when q is removed', () => {
	// Initial mount with empty initialQuery reads window URL ?q=
	assert.deepEqual(
		resolveAppStoreSearchTransition({
			hasMounted: false,
			prevInitialQuery: '',
			nextInitialQuery: '',
			mountUrlQuery: 'dify',
		}),
		{
			query: 'dify',
			settledQuery: 'dify',
			activeCategory: null,
			bumpSearchVersion: true,
		},
	);

	// Client navigation from /products/app-store?q=astrbot to /products/app-store clears search state
	assert.deepEqual(
		resolveAppStoreSearchTransition({
			hasMounted: true,
			prevInitialQuery: 'astrbot',
			nextInitialQuery: '',
			mountUrlQuery: '',
		}),
		{
			query: '',
			settledQuery: '',
			activeCategory: 'all',
			bumpSearchVersion: true,
		},
	);

	// Client navigation from ?q=openclaw to ?q=maibot updates to maibot
	assert.deepEqual(
		resolveAppStoreSearchTransition({
			hasMounted: true,
			prevInitialQuery: 'openclaw',
			nextInitialQuery: 'maibot',
			mountUrlQuery: 'maibot',
		}),
		{
			query: 'maibot',
			settledQuery: 'maibot',
			activeCategory: null,
			bumpSearchVersion: true,
		},
	);

	// Unchanged prop on re-render preserves user's active typing
	assert.equal(
		resolveAppStoreSearchTransition({
			hasMounted: true,
			prevInitialQuery: '',
			nextInitialQuery: '',
			mountUrlQuery: '',
		}),
		null,
	);
});

test('buildAppStoreSearchUrl updates and clears ?q= while preserving unrelated query params and hash', () => {
	assert.equal(
		buildAppStoreSearchUrl('https://sealos.cn/products/app-store?q=astrbot&utm_source=bing#templates', '  maibot '),
		'/products/app-store?q=maibot&utm_source=bing#templates',
	);
	assert.equal(
		buildAppStoreSearchUrl('https://sealos.cn/products/app-store?q=astrbot&utm_source=bing#templates', ''),
		'/products/app-store?utm_source=bing#templates',
	);
	assert.equal(
		buildAppStoreSearchUrl('https://sealos.cn/products/app-store?q=astrbot', '   '),
		'/products/app-store',
	);
	assert.equal(buildAppStoreSearchUrl('https://sealos.cn/products/app-store', 'dify'), '/products/app-store?q=dify');
});
