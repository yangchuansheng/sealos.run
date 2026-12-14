import assert from 'node:assert/strict';
import test from 'node:test';
import {
	classifyVibegameVoteFailure,
	createVibegameRefreshQueue,
	resolveVibegameClientSnapshot,
} from './client-state.ts';

const user = { name: 'Player', remainingVotes: 4, votedIds: ['a'] };

test('server snapshots reapply explanatory errors instead of leaving a false ready state', () => {
	const snapshot = resolveVibegameClientSnapshot({
		games: [],
		user,
		initialError: '游戏目录暂时无法读取，请稍后重试',
		votingDisabled: false,
	});
	assert.equal(snapshot.status, 'error');
	assert.equal(snapshot.error, '游戏目录暂时无法读取，请稍后重试');
	assert.deepEqual(snapshot.games, []);
	assert.equal(snapshot.remainingVotes, 4);
});

test('an unavailable vote summary stays unavailable and the freeze is explicit', () => {
	const snapshot = resolveVibegameClientSnapshot({
		games: [],
		user: { ...user, remainingVotes: null },
		initialError: '投票状态暂时无法读取，请稍后重试',
		votingDisabled: true,
	});
	assert.equal(snapshot.remainingVotes, null);
	assert.equal(snapshot.votingClosed, true);
	assert.equal(snapshot.status, 'error');
});

test('terminal vote failures clear pending work while login-required preserves it', () => {
	for (const [status, code] of [
		[403, 'voting_closed'],
		[409, 'daily_limit'],
		[404, 'game_not_found'],
		[429, 'rate_limited'],
		[503, 'unavailable'],
		[0, 'unavailable'],
	] as const) {
		const failure = classifyVibegameVoteFailure(status, code, 'vote');
		assert.equal(failure.clearPending, true, `${status} ${code}`);
		assert.equal(failure.status, 'error');
	}
	const closed = classifyVibegameVoteFailure(403, 'voting_closed', 'vote');
	assert.equal(closed.reason, 'voting_closed');
	assert.equal(closed.votingClosed, true);
	const limit = classifyVibegameVoteFailure(409, 'daily_limit', 'vote');
	assert.equal(limit.remainingVotes, 0);
	const login = classifyVibegameVoteFailure(401, 'login_required', 'vote');
	assert.equal(login.reason, 'login_required');
	assert.equal(login.clearPending, false);
});

test('refresh requests queue behind an active poll and invalidate stale responses', async () => {
	const releases: (() => void)[] = [];
	const stale: boolean[] = [];
	let calls = 0;
	const queue = createVibegameRefreshQueue(async (isStale) => {
		calls += 1;
		await new Promise<void>((resolve) => releases.push(resolve));
		stale.push(isStale());
	});
	const first = queue.refresh();
	queue.invalidate();
	const second = queue.refresh();
	assert.equal(calls, 1);
	releases[0]?.();
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(calls, 2);
	releases[1]?.();
	await Promise.all([first, second]);
	assert.deepEqual(stale, [true, false]);
});
