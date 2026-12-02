import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAppStoreSearchTransition } from './search.ts';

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
