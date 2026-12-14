import assert from 'node:assert/strict';
import test from 'node:test';
import { scheduleVibegameSearchSync, shouldSyncVibegameSearch } from './search.ts';

test('search navigation waits for a pause and only submits the latest draft', async () => {
	const submitted: string[] = [];
	const cancelFirst = scheduleVibegameSearchSync('a', (value) => submitted.push(value), 10);
	const cancelSecond = scheduleVibegameSearchSync('ab', (value) => submitted.push(value), 10);
	cancelFirst();
	await new Promise((resolve) => setTimeout(resolve, 25));
	cancelSecond();
	assert.deepEqual(submitted, ['ab']);
});

test('composition and unchanged drafts do not navigate', () => {
	assert.equal(shouldSyncVibegameSearch({ draft: 'game', urlValue: 'game', composing: false }), false);
	assert.equal(shouldSyncVibegameSearch({ draft: '游', urlValue: '', composing: true }), false);
	assert.equal(shouldSyncVibegameSearch({ draft: '游戏', urlValue: '', composing: false }), true);
});
