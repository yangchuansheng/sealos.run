'use client';

import React from 'react';
import { useRouter } from '@/libs/i18n/navigation';
import type { VoteSnapshot } from '@/libs/showcase/ranking';
import { parseVoteRequest } from '@/libs/showcase/vote-request';

export type VoteFailure = { message: string; blocked: boolean };
type OwnVote = { day: string; projectId: string | null; votes?: number };
type AuthErrorCode = 'expired' | 'failed';
type PendingVote = { projectId: string; exp: number };

const PENDING_VOTE_KEY = 'showcase_pending_vote';
const PENDING_VOTE_TTL_MS = 10 * 60_000;
const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
	expired: '登录已过期，请重新登录',
	failed: '登录未完成，请重试',
};

/** Mirrors `parseAuthError`; `libs/showcase/auth.ts` imports `node:crypto` and stays server-only. */
function authErrorCode(value: string | null): AuthErrorCode | null {
	return value === 'expired' || value === 'failed' ? value : null;
}

function readPendingVote(): PendingVote | null {
	try {
		const value: unknown = JSON.parse(window.sessionStorage.getItem(PENDING_VOTE_KEY) ?? 'null');
		if (!value || typeof value !== 'object') return null;
		const { projectId, exp } = value as { projectId?: unknown; exp?: unknown };
		const vote = parseVoteRequest({ projectId });
		if (!vote || typeof exp !== 'number' || !Number.isInteger(exp)) return null;
		return { projectId: vote.projectId, exp };
	} catch {
		return null;
	}
}

/** Some browsers block session storage; voting and login must keep working without it. */
function writePendingVote(projectId: string) {
	try {
		window.sessionStorage.setItem(
			PENDING_VOTE_KEY,
			JSON.stringify({ projectId, exp: Date.now() + PENDING_VOTE_TTL_MS }),
		);
	} catch {
		return;
	}
}

function clearPendingVote() {
	try {
		window.sessionStorage.removeItem(PENDING_VOTE_KEY);
	} catch {
		return;
	}
}

/** The server is authoritative; optimistic state is scoped to the same activity day. */
export function useVotes(serverSnapshot: VoteSnapshot | null) {
	const router = useRouter();
	const [own, setOwn] = React.useState<OwnVote | null>(null);
	const [pendingId, setPendingId] = React.useState<string | null>(null);
	const [failures, setFailures] = React.useState<Partial<Record<string, VoteFailure>>>({});
	const [authError, setAuthError] = React.useState<string | null>(null);
	const [loggingOut, setLoggingOut] = React.useState(false);
	const autoVotedRef = React.useRef(false);
	const activeOwn =
		own && serverSnapshot && own.day === serverSnapshot.day && serverSnapshot.account === 'ready' ? own : null;
	const snapshot: VoteSnapshot | null = serverSnapshot && {
		...serverSnapshot,
		counts:
			activeOwn?.projectId && activeOwn.votes !== undefined
				? {
						...serverSnapshot.counts,
						[activeOwn.projectId]: Math.max(
							activeOwn.votes,
							serverSnapshot.counts[activeOwn.projectId] ?? 0,
						),
					}
				: serverSnapshot.counts,
		account: activeOwn ? 'spent' : serverSnapshot.account,
		votedProjectId: activeOwn ? activeOwn.projectId : serverSnapshot.votedProjectId,
	};

	React.useEffect(() => {
		if (serverSnapshot?.account === 'spent' || serverSnapshot?.account === 'anonymous') setOwn(null);
	}, [serverSnapshot?.account]);

	React.useEffect(() => {
		if (!serverSnapshot) return;
		const timer = window.setTimeout(() => {
			setOwn(null);
			setFailures({});
			router.refresh();
		}, serverSnapshot.nextResetInMs + 250);
		const refreshOnReturn = () => {
			if (document.visibilityState === 'visible') router.refresh();
		};
		document.addEventListener('visibilitychange', refreshOnReturn);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener('visibilitychange', refreshOnReturn);
		};
	}, [router, serverSnapshot]);

	React.useEffect(() => {
		const url = new URL(window.location.href);
		const code = authErrorCode(url.searchParams.get('authError'));
		if (!code) return;
		setAuthError(AUTH_ERROR_MESSAGES[code]);
		url.searchParams.delete('authError');
		window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
	}, []);

	const login = () => {
		const url = new URL(window.location.href);
		url.searchParams.delete('authError');
		url.hash = '';
		window.location.assign(
			`/api/showcase/auth/login?returnTo=${encodeURIComponent(`${url.pathname}${url.search}`)}`,
		);
	};

	const vote = async (projectId: string) => {
		if (!snapshot || pendingId || snapshot.account === 'spent' || snapshot.account === 'unavailable') return;
		if (snapshot.account === 'anonymous') {
			writePendingVote(projectId);
			login();
			return;
		}
		setPendingId(projectId);
		setFailures((current) => ({ ...current, [projectId]: undefined }));
		try {
			const response = await fetch('/api/showcase/votes', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ projectId }),
			});
			if (response.status === 401) {
				writePendingVote(projectId);
				login();
				return;
			}
			if (response.status === 409) {
				const result: { projectId?: unknown } = await response.json();
				setOwn({
					day: snapshot.day,
					projectId: typeof result.projectId === 'string' ? result.projectId : null,
				});
				router.refresh();
				return;
			}
			if (response.status === 429) {
				setFailures((current) => ({
					...current,
					[projectId]: { message: '操作太频繁，请稍后再试', blocked: false },
				}));
				return;
			}
			if (!response.ok) {
				if (response.status === 503 || response.status === 404) router.refresh();
				throw new Error(`vote request failed: ${response.status}`);
			}
			const result: { projectId: string; votes: number } = await response.json();
			setOwn({ day: snapshot.day, projectId: result.projectId, votes: result.votes });
			router.refresh();
		} catch (error) {
			console.error('[showcase] vote failed', error);
			setFailures((current) => ({
				...current,
				[projectId]: { message: '投票没成功，请再试一次', blocked: false },
			}));
		} finally {
			setPendingId(null);
		}
	};

	const voteRef = React.useRef(vote);
	React.useEffect(() => {
		voteRef.current = vote;
	});

	React.useEffect(() => {
		if (!serverSnapshot) return;
		if (serverSnapshot.account === 'anonymous') autoVotedRef.current = false;
		if (serverSnapshot.account !== 'ready') {
			clearPendingVote();
			return;
		}
		if (autoVotedRef.current) return;
		const pending = readPendingVote();
		if (!pending) return;
		clearPendingVote();
		if (pending.exp <= Date.now()) return;
		autoVotedRef.current = true;
		void voteRef.current(pending.projectId);
	}, [serverSnapshot]);

	const logout = async () => {
		if (loggingOut) return;
		setLoggingOut(true);
		try {
			await fetch('/api/showcase/auth/logout', { method: 'POST' });
		} catch (error) {
			console.error('[showcase] logout failed', error);
		} finally {
			setOwn(null);
			setFailures({});
			setLoggingOut(false);
			router.refresh();
		}
	};

	const dismissAuthError = () => setAuthError(null);

	return { snapshot, pendingId, failures, vote, login, logout, loggingOut, authError, dismissAuthError };
}
