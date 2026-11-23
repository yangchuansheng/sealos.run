'use client';

import React from 'react';
import { useRouter } from '@/libs/i18n/navigation';
import type { VoteSnapshot } from '@/libs/showcase/ranking';
import { returnFocus } from '@/libs/showcase/return-focus';
import { parseVoteRequest } from '@/libs/showcase/vote-request';

export type VoteFailure = { message: string; blocked: boolean };
type OwnVote = { day: string; projectId: string | null; votes?: number };
type PendingVote = { projectId: string; exp: number };

const PENDING_VOTE_KEY = 'showcase_pending_vote';
const PENDING_VOTE_TTL_MS = 10 * 60_000;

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
export function useVotes(serverSnapshot: VoteSnapshot | null, highlightIds?: readonly string[]) {
	const router = useRouter();
	const [own, setOwn] = React.useState<OwnVote | null>(null);
	const [pendingId, setPendingId] = React.useState<string | null>(null);
	const [failures, setFailures] = React.useState<Partial<Record<string, VoteFailure>>>({});
	const [loggingOut, setLoggingOut] = React.useState(false);
	/** True while the "sign in to vote" dialog is open; the pending vote is already stored. */
	const [loginPrompt, setLoginPrompt] = React.useState(false);
	/** The stored vote to scroll to once this page renders it; set once per mount after a sign-in trip. */
	const [highlightId, setHighlightId] = React.useState<string | null>(null);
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

	// A failed sign-in is just "signed out": the callback's authError marker is stripped from
	// the address bar and nothing is displayed — the visitor simply taps the vote again.
	React.useEffect(() => {
		const url = new URL(window.location.href);
		if (!url.searchParams.has('authError')) return;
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

	const askForLogin = (projectId: string) => {
		writePendingVote(projectId);
		setLoginPrompt(true);
	};

	const vote = async (projectId: string) => {
		if (!snapshot || pendingId || snapshot.account === 'spent' || snapshot.account === 'unavailable') return;
		if (snapshot.account === 'anonymous') {
			askForLogin(projectId);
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
				askForLogin(projectId);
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

	/** A cast vote can be taken back; the day's allowance returns and may move to another work. */
	const cancelVote = async (projectId: string) => {
		if (!snapshot || pendingId) return;
		if (snapshot.account !== 'spent' || snapshot.votedProjectId !== projectId) return;
		setPendingId(projectId);
		setFailures((current) => ({ ...current, [projectId]: undefined }));
		try {
			const response = await fetch('/api/showcase/votes', { method: 'DELETE' });
			if (response.status === 429) {
				setFailures((current) => ({
					...current,
					[projectId]: { message: '操作太频繁，请稍后再试', blocked: false },
				}));
				return;
			}
			// 404 means the server had no vote to cancel; the refresh resyncs the buttons either way.
			if (!response.ok && response.status !== 404) {
				throw new Error(`cancel vote request failed: ${response.status}`);
			}
			router.refresh();
		} catch (error) {
			console.error('[showcase] cancel failed', error);
			setFailures((current) => ({
				...current,
				[projectId]: { message: '取消没成功，请再试一次', blocked: false },
			}));
		} finally {
			setPendingId(null);
		}
	};

	React.useEffect(() => {
		if (!serverSnapshot) return;
		if (serverSnapshot.account === 'anonymous') autoVotedRef.current = false;
		const stored = readPendingVote();
		// While anonymous the stored vote is what the visitor is about to cast after signing in, so a
		// data refresh must keep it; only a closed vote or an account that already voted today drops it.
		const focus = returnFocus(serverSnapshot.account, highlightIds, stored);
		if (focus.clearStoredVote) clearPendingVote();
		if (focus.castVote && stored && !autoVotedRef.current) {
			if (stored.exp <= Date.now()) return;
			autoVotedRef.current = true;
			void voteRef.current(stored.projectId);
		}
		if (focus.highlightId) setHighlightId(focus.highlightId);
	}, [serverSnapshot, highlightIds]);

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

	const confirmLogin = () => {
		setLoginPrompt(false);
		login();
	};

	const dismissLogin = () => {
		setLoginPrompt(false);
		clearPendingVote();
	};

	/** The dialog signed the visitor in; the stored pending vote survives so the auto-vote effect completes it. */
	const completeLogin = () => {
		setLoginPrompt(false);
		router.refresh();
	};

	return {
		snapshot,
		pendingId,
		failures,
		vote,
		cancelVote,
		login,
		logout,
		loggingOut,
		highlightId,
		loginPrompt,
		confirmLogin,
		dismissLogin,
		completeLogin,
	};
}
