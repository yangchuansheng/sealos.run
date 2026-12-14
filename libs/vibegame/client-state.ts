import type { RankedVibegameGame } from './types.ts';

export type VibegameClientUser = {
	name: string | null;
	remainingVotes: number | null;
	votedIds: string[];
};

export function resolveVibegameClientSnapshot({
	games,
	user,
	initialError,
	votingDisabled,
}: {
	games: RankedVibegameGame[];
	user: VibegameClientUser | null;
	initialError?: string | null;
	votingDisabled: boolean;
}) {
	const error = initialError ?? null;
	return {
		games,
		user,
		remainingVotes: user ? user.remainingVotes : 10,
		votedIds: user?.votedIds ?? [],
		status: error ? ('error' as const) : ('ready' as const),
		error,
		votingClosed: votingDisabled,
	};
}

export type VibegameVoteFailure = {
	reason: 'login_required' | 'daily_limit' | 'voting_closed' | 'error';
	message: string;
	clearPending: boolean;
	status: 'error';
	remainingVotes?: number;
	votingClosed?: boolean;
};

export function classifyVibegameVoteFailure(
	status: number,
	code: string,
	action: 'vote' | 'cancel',
): VibegameVoteFailure {
	if (status === 401 || code === 'login_required') {
		return { reason: 'login_required', message: '', clearPending: false, status: 'error' };
	}
	if (code === 'voting_closed') {
		return {
			reason: 'voting_closed',
			message: '投票已结束',
			clearPending: true,
			status: 'error',
			votingClosed: true,
		};
	}
	if (code === 'daily_limit' && action === 'vote') {
		return {
			reason: 'daily_limit',
			message: '今日 10 票已投完',
			clearPending: true,
			status: 'error',
			remainingVotes: 0,
		};
	}
	const message =
		code === 'game_not_found'
			? '游戏已下架，无法投票'
			: code === 'rate_limited'
				? '操作太频繁，请稍后重试'
				: action === 'vote'
					? '投票没成功，请再试一次'
					: '取消点赞没成功，请再试一次';
	return { reason: 'error', message, clearPending: true, status: 'error' };
}

export function createVibegameRefreshQueue(task: (isStale: () => boolean) => Promise<void>) {
	let running: Promise<void> | null = null;
	let queued = false;
	let revision = 0;

	const start = () => {
		const promise = (async () => {
			do {
				queued = false;
				const startedAt = revision;
				await task(() => startedAt !== revision);
			} while (queued);
		})();
		running = promise;
		const clear = () => {
			if (running === promise) running = null;
		};
		void promise.then(clear, clear);
		return promise;
	};

	return {
		refresh() {
			if (running) {
				queued = true;
				return running;
			}
			return start();
		},
		invalidate() {
			revision += 1;
		},
	};
}
