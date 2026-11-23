import assert from 'node:assert/strict';
import test from 'node:test';
import { returnFocus } from './return-focus.ts';

const listed = ['a', 'b', 'c'];

test('a ready account casts and highlights the stored vote when the work is on this page', () => {
	assert.deepEqual(returnFocus('ready', listed, { projectId: 'b' }), {
		highlightId: 'b',
		castVote: true,
		clearStoredVote: true,
	});
});

test('a ready account casts a stored vote for a work on another page without highlighting', () => {
	assert.deepEqual(returnFocus('ready', listed, { projectId: 'zzz' }), {
		highlightId: null,
		castVote: true,
		clearStoredVote: true,
	});
});

test('a ready account without a stored vote does nothing', () => {
	assert.deepEqual(returnFocus('ready', listed, null), {
		highlightId: null,
		castVote: false,
		clearStoredVote: false,
	});
});

test('an anonymous visitor keeps the stored vote for the retry after a failed sign-in', () => {
	assert.deepEqual(returnFocus('anonymous', listed, { projectId: 'b' }), {
		highlightId: null,
		castVote: false,
		clearStoredVote: false,
	});
	assert.deepEqual(returnFocus('anonymous', undefined, { projectId: 'zzz' }), {
		highlightId: null,
		castVote: false,
		clearStoredVote: false,
	});
});

test('a closed vote or a spent allowance drops the stored vote', () => {
	for (const account of ['unavailable', 'spent'] as const) {
		assert.deepEqual(returnFocus(account, listed, { projectId: 'b' }), {
			highlightId: null,
			castVote: false,
			clearStoredVote: true,
		});
		assert.deepEqual(returnFocus(account, listed, null), {
			highlightId: null,
			castVote: false,
			clearStoredVote: true,
		});
	}
});

test('a stored vote that fails validation counts as absent', () => {
	for (const stored of [{ projectId: '../etc' }, { projectId: '' }, {}]) {
		assert.deepEqual(returnFocus('ready', listed, stored as { projectId: string }), {
			highlightId: null,
			castVote: false,
			clearStoredVote: false,
		});
	}
});
