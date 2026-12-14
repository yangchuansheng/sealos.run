import assert from 'node:assert/strict';
import test from 'node:test';
import { loadVibegameInitialUser } from './initial-user.ts';

const session = { uid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'QA Reviewer' };

test('returns no initial user when there is no session', async () => {
	let calls = 0;
	const result = await loadVibegameInitialUser(null, async () => {
		calls += 1;
		return { votedIds: [], remainingVotes: 10 };
	});
	assert.deepEqual(result, { user: null, error: null });
	assert.equal(calls, 0);
});

test('loads the real vote summary for a signed-in visitor', async () => {
	const result = await loadVibegameInitialUser(session, async (accountUid) => {
		assert.equal(accountUid, session.uid);
		return { votedIds: ['qa01'], remainingVotes: 9 };
	});
	assert.deepEqual(result, {
		user: { name: 'QA Reviewer', votedIds: ['qa01'], remainingVotes: 9 },
		error: null,
	});
});

test('preserves identity but marks voting unavailable when the summary read fails', async () => {
	const result = await loadVibegameInitialUser(session, async () => {
		throw new Error('database unavailable');
	});
	assert.deepEqual(result, {
		user: { name: 'QA Reviewer', votedIds: [], remainingVotes: null },
		error: '投票状态暂时无法读取，请稍后重试',
	});
});
