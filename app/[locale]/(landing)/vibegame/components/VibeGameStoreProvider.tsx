'use client';

import React from 'react';
import { useRouter } from '@/libs/i18n/navigation';
import {
	classifyVibegameVoteFailure,
	createVibegameRefreshQueue,
	resolveVibegameClientSnapshot,
	type VibegameClientUser,
} from '@/libs/vibegame/client-state';
import type { RankedVibegameGame, VibegamePlaytestResult } from '../../../../../libs/vibegame/types';
import { type PhoneLoginConfig, ShowcaseLoginDialog } from '../../showcase/components/ShowcaseLoginDialog';
import { DAILY_VOTE_LIMIT } from '../utils/vibegame.config';
import { cancelVote as cancelVoteRequest, castVote, fetchGames, VibegameApiError } from '../utils/vibegame-api';
import {
	applyPlaytestResult,
	applyVoteResult,
	clearPendingVote,
	readPendingVote,
	shouldRefreshVibegame,
	VIBEGAME_REFRESH_MS,
	writePendingVote,
} from '../utils/vibegame-state';

export type VibeGameUser = VibegameClientUser;

export type VibeGameVoteOutcome = {
	ok: boolean;
	reason?: 'login_required' | 'daily_limit' | 'voting_closed' | 'already_voted' | 'error';
};

type VibeGameStoreContextValue = {
	games: RankedVibegameGame[];
	playEnabled: boolean;
	user: VibeGameUser | null;
	submitFormUrl: string | null;
	votedIds: readonly string[];
	remainingVotes: number | null;
	votingClosed: boolean;
	status: 'ready' | 'refreshing' | 'error';
	error: string | null;
	vote: (gameId: string) => Promise<VibeGameVoteOutcome>;
	cancelVote: (gameId: string) => Promise<VibeGameVoteOutcome>;
	refresh: () => Promise<void>;
	openLogin: (pendingGameId?: string) => boolean;
	closeLogin: () => void;
	loginOpen: boolean;
	pendingVoteGameId: string | null;
	logout: () => Promise<void>;
	applyPlaytest: (result: VibegamePlaytestResult) => void;
};

type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function getSessionStorage(): SessionStorageLike | null {
	try {
		return window.sessionStorage;
	} catch {
		return null;
	}
}

const VibeGameStoreContext = React.createContext<VibeGameStoreContextValue | null>(null);

export function VibeGameStoreProvider({
	initialGames,
	initialUser,
	phoneLogin,
	submitFormUrl,
	initialError,
	votingDisabled = false,
	playEnabled = false,
	children,
}: {
	initialGames: RankedVibegameGame[];
	initialUser: VibeGameUser | null;
	phoneLogin: PhoneLoginConfig | null;
	submitFormUrl: string | null;
	initialError?: string | null;
	votingDisabled?: boolean;
	playEnabled?: boolean;
	children: React.ReactNode;
}) {
	const router = useRouter();
	const [games, setGames] = React.useState(initialGames);
	const [user, setUser] = React.useState(initialUser);
	const [remainingVotes, setRemainingVotes] = React.useState<number | null>(
		initialUser ? initialUser.remainingVotes : DAILY_VOTE_LIMIT,
	);
	const [votedIds, setVotedIds] = React.useState<string[]>(initialUser?.votedIds ?? []);
	const [votingClosed, setVotingClosed] = React.useState(votingDisabled);
	const [status, setStatus] = React.useState<'ready' | 'refreshing' | 'error'>(initialError ? 'error' : 'ready');
	const [error, setError] = React.useState<string | null>(initialError ?? null);
	const [loginOpen, setLoginOpen] = React.useState(false);
	const [pendingVoteGameId, setPendingVoteGameId] = React.useState<string | null>(null);
	const pendingVoteRef = React.useRef<string | null>(null);
	const autoVoteRef = React.useRef(false);
	const userRef = React.useRef(user);
	const remainingVotesRef = React.useRef(remainingVotes);

	React.useEffect(() => {
		userRef.current = user;
		remainingVotesRef.current = remainingVotes;
	}, [remainingVotes, user]);

	React.useEffect(() => {
		const snapshot = resolveVibegameClientSnapshot({
			games: initialGames,
			user: initialUser,
			initialError,
			votingDisabled,
		});
		setGames(snapshot.games);
		setUser(snapshot.user);
		setRemainingVotes(snapshot.remainingVotes);
		setVotedIds(snapshot.votedIds);
		setStatus(snapshot.status);
		setError(snapshot.error);
		setVotingClosed((current) => current || snapshot.votingClosed);
	}, [initialError, initialGames, initialUser, votingDisabled]);

	const showError = React.useCallback((message: string) => {
		setStatus('error');
		setError(message);
	}, []);

	const clearError = React.useCallback(() => {
		setError(null);
		setStatus((current) => (current === 'error' ? 'ready' : current));
	}, []);

	const refreshQueue = React.useMemo(
		() =>
			createVibegameRefreshQueue(async (isStale) => {
				const voteUnavailable = Boolean(userRef.current && remainingVotesRef.current === null);
				if (voteUnavailable) router.refresh();
				else {
					setStatus('refreshing');
					setError(null);
				}
				try {
					const next = await fetchGames();
					if (isStale()) return;
					setGames(next);
					if (!voteUnavailable) setStatus((current) => (current === 'refreshing' ? 'ready' : current));
				} catch (refreshError) {
					console.error('[vibegame] refresh failed', refreshError);
					if (!isStale() && !voteUnavailable) showError('榜单刷新失败，请稍后重试');
				}
			}),
		[router, showError],
	);
	const refresh = refreshQueue.refresh;
	const invalidateRefresh = refreshQueue.invalidate;

	React.useEffect(() => {
		const tick = () => {
			if (shouldRefreshVibegame(document.visibilityState, document.hasFocus())) void refresh();
		};
		const onVisibilityChange = () => tick();
		void refresh();
		const timer = window.setInterval(tick, VIBEGAME_REFRESH_MS);
		document.addEventListener('visibilitychange', onVisibilityChange);
		window.addEventListener('focus', tick);
		return () => {
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', onVisibilityChange);
			window.removeEventListener('focus', tick);
		};
	}, [refresh]);

	React.useEffect(() => {
		const storage = getSessionStorage();
		if (!storage) {
			showError('浏览器阻止了登录状态保存，请允许会话存储后重试');
			return;
		}
		const stored = readPendingVote(storage);
		if (!stored) return;
		pendingVoteRef.current = stored.gameId;
		setPendingVoteGameId(stored.gameId);
		if (!initialUser) setLoginOpen(true);
	}, [initialUser, showError]);

	const clearPending = React.useCallback(
		(gameId?: string) => {
			if (gameId && pendingVoteRef.current !== gameId) return true;
			const storage = getSessionStorage();
			if (!storage || !clearPendingVote(storage)) {
				showError('投票状态已更新，但浏览器未能清除登录待办状态');
				return false;
			}
			pendingVoteRef.current = null;
			setPendingVoteGameId(null);
			return true;
		},
		[showError],
	);

	const openLogin = React.useCallback(
		(pendingGameId?: string) => {
			if (!pendingGameId) clearPending();
			if (pendingGameId) {
				const storage = getSessionStorage();
				if (!storage || !writePendingVote(storage, pendingGameId)) {
					showError('浏览器阻止了登录状态保存，请允许会话存储后重试');
					return false;
				}
			}
			pendingVoteRef.current = pendingGameId ?? null;
			setPendingVoteGameId(pendingGameId ?? null);
			setLoginOpen(true);
			return true;
		},
		[clearPending, showError],
	);

	const closeLogin = React.useCallback(() => {
		clearPending();
		setLoginOpen(false);
	}, [clearPending]);

	const vote = React.useCallback(
		async (gameId: string): Promise<VibeGameVoteOutcome> => {
			if (votingClosed) {
				showError('投票已结束');
				return { ok: false, reason: 'voting_closed' };
			}
			if (!user) {
				openLogin(gameId);
				return { ok: false, reason: 'login_required' };
			}
			if (remainingVotes === null) {
				showError('投票状态暂时无法读取，请稍后重试');
				clearPending(gameId);
				router.refresh();
				void refresh();
				return { ok: false, reason: 'error' };
			}
			if (votedIds.includes(gameId)) {
				if (pendingVoteRef.current === gameId) clearPending(gameId);
				return { ok: false, reason: 'already_voted' };
			}
			if (remainingVotes <= 0) {
				showError('今日 10 票已投完');
				clearPending(gameId);
				return { ok: false, reason: 'daily_limit' };
			}
			clearError();
			try {
				const result = await castVote(gameId);
				invalidateRefresh();
				setGames((current) => applyVoteResult(current, result));
				setRemainingVotes(result.remainingVotes);
				setVotedIds((current) => (result.voted ? [...new Set([...current, gameId])] : current));
				if (pendingVoteRef.current === gameId) clearPending(gameId);
				void refresh();
				return { ok: true };
			} catch (voteError) {
				if (voteError instanceof VibegameApiError && voteError.code === 'login_required') {
					setUser(null);
					setRemainingVotes(DAILY_VOTE_LIMIT);
					setVotedIds([]);
					openLogin(gameId);
					return { ok: false, reason: 'login_required' };
				}
				const failure = classifyVibegameVoteFailure(
					voteError instanceof VibegameApiError ? voteError.status : 0,
					voteError instanceof VibegameApiError ? voteError.code : 'unavailable',
					'vote',
				);
				if (failure.clearPending) clearPending(gameId);
				if (failure.remainingVotes !== undefined) setRemainingVotes(failure.remainingVotes);
				if (failure.votingClosed) setVotingClosed(true);
				showError(failure.message);
				return { ok: false, reason: failure.reason };
			}
		},
		[
			clearError,
			clearPending,
			invalidateRefresh,
			openLogin,
			refresh,
			remainingVotes,
			router,
			showError,
			user,
			votedIds,
			votingClosed,
		],
	);

	const cancelVote = React.useCallback(
		async (gameId: string): Promise<VibeGameVoteOutcome> => {
			if (votingClosed) {
				showError('投票已结束');
				return { ok: false, reason: 'voting_closed' };
			}
			if (!user) {
				openLogin();
				return { ok: false, reason: 'login_required' };
			}
			if (remainingVotes === null) {
				showError('投票状态暂时无法读取，请稍后重试');
				router.refresh();
				void refresh();
				return { ok: false, reason: 'error' };
			}
			clearError();
			try {
				const result = await cancelVoteRequest(gameId);
				invalidateRefresh();
				setGames((current) => applyVoteResult(current, result));
				setRemainingVotes(result.remainingVotes);
				setVotedIds((current) => current.filter((id) => id !== gameId));
				if (pendingVoteRef.current === gameId) clearPending(gameId);
				void refresh();
				return { ok: true };
			} catch (cancelError) {
				if (cancelError instanceof VibegameApiError && cancelError.code === 'login_required') {
					setUser(null);
					setRemainingVotes(DAILY_VOTE_LIMIT);
					setVotedIds([]);
					openLogin();
					return { ok: false, reason: 'login_required' };
				}
				const failure = classifyVibegameVoteFailure(
					cancelError instanceof VibegameApiError ? cancelError.status : 0,
					cancelError instanceof VibegameApiError ? cancelError.code : 'unavailable',
					'cancel',
				);
				if (failure.clearPending) clearPending(gameId);
				if (failure.votingClosed) setVotingClosed(true);
				showError(failure.message);
				return { ok: false, reason: failure.reason };
			}
		},
		[
			clearError,
			clearPending,
			invalidateRefresh,
			openLogin,
			refresh,
			remainingVotes,
			router,
			showError,
			user,
			votingClosed,
		],
	);

	React.useEffect(() => {
		if (!user || !pendingVoteGameId) {
			autoVoteRef.current = false;
			return;
		}
		if (autoVoteRef.current) return;
		autoVoteRef.current = true;
		void vote(pendingVoteGameId);
	}, [pendingVoteGameId, user, vote]);

	const confirmLogin = React.useCallback(() => {
		const url = new URL(window.location.href);
		url.searchParams.delete('authError');
		url.hash = '';
		window.location.assign(
			`/api/showcase/auth/login?returnTo=${encodeURIComponent(`${url.pathname}${url.search}`)}`,
		);
	}, []);

	const completeLogin = React.useCallback(() => {
		setLoginOpen(false);
		router.refresh();
		void refresh();
	}, [refresh, router]);

	const logout = React.useCallback(async () => {
		try {
			const response = await fetch('/api/showcase/auth/logout', { method: 'POST', cache: 'no-store' });
			if (!response.ok) throw new Error(`Logout failed: ${response.status}`);
		} catch (logoutError) {
			console.error('[vibegame] logout failed', logoutError);
			showError('退出登录没成功，请再试一次');
			return;
		}
		clearPending();
		setUser(null);
		setRemainingVotes(DAILY_VOTE_LIMIT);
		setVotedIds([]);
		router.refresh();
	}, [clearPending, router, showError]);

	const applyPlaytest = React.useCallback(
		(result: VibegamePlaytestResult) => {
			invalidateRefresh();
			setGames((current) => applyPlaytestResult(current, result));
		},
		[invalidateRefresh],
	);

	const value = React.useMemo<VibeGameStoreContextValue>(
		() => ({
			games,
			playEnabled,
			user,
			submitFormUrl,
			votedIds,
			remainingVotes,
			votingClosed,
			status,
			error,
			vote,
			cancelVote,
			refresh,
			openLogin,
			closeLogin,
			loginOpen,
			pendingVoteGameId,
			logout,
			applyPlaytest,
		}),
		[
			games,
			playEnabled,
			user,
			submitFormUrl,
			votedIds,
			remainingVotes,
			votingClosed,
			status,
			error,
			vote,
			cancelVote,
			refresh,
			openLogin,
			closeLogin,
			loginOpen,
			pendingVoteGameId,
			logout,
			applyPlaytest,
		],
	);

	return (
		<VibeGameStoreContext.Provider value={value}>
			{children}
			<ShowcaseLoginDialog
				open={loginOpen}
				onLogin={confirmLogin}
				onDismiss={closeLogin}
				onSuccess={completeLogin}
				phoneLogin={phoneLogin}
				description='登录后即可为喜欢的游戏投票，每个账号每天最多 10 票。'
			/>
		</VibeGameStoreContext.Provider>
	);
}

export function useVibeGameStore(): VibeGameStoreContextValue {
	const context = React.useContext(VibeGameStoreContext);
	if (!context) throw new Error('useVibeGameStore must be used inside VibeGameStoreProvider');
	return context;
}
