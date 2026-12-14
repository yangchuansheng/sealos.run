import { rankGames } from '../../../../../libs/vibegame/ranking.ts';
import type {
	RankedVibegameGame,
	VibegamePlaytestResult,
	VibegameVoteResult,
} from '../../../../../libs/vibegame/types.ts';

export const VIBEGAME_REFRESH_MS = 30_000;
export const PENDING_VOTE_KEY = 'vibegame:pending-vote';
export const PENDING_VOTE_TTL_MS = 10 * 60_000;

type PendingVote = { gameId: string; exp: number };
type SessionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function applyVoteResult(
	games: readonly RankedVibegameGame[],
	result: VibegameVoteResult,
): RankedVibegameGame[] {
	const updated = games.map((game) =>
		game.id === result.gameId
			? { ...game, votes: result.votes, playtests: result.playtests, heatScore: result.heatScore }
			: game,
	);
	const heatScores: Record<string, number> = Object.fromEntries(updated.map((game) => [game.id, game.heatScore]));
	heatScores[result.gameId] = result.heatScore;
	return rankGames(
		updated,
		Object.fromEntries(updated.map((game) => [game.id, game.votes])),
		Object.fromEntries(updated.map((game) => [game.id, game.playtests])),
		heatScores,
	);
}

export function applyPlaytestResult(
	games: readonly RankedVibegameGame[],
	result: VibegamePlaytestResult,
): RankedVibegameGame[] {
	const updated = games.map((game) =>
		game.id === result.gameId ? { ...game, playtests: result.playtests, heatScore: result.heatScore } : game,
	);
	const heatScores: Record<string, number> = Object.fromEntries(updated.map((game) => [game.id, game.heatScore]));
	heatScores[result.gameId] = result.heatScore;
	return rankGames(
		updated,
		Object.fromEntries(updated.map((game) => [game.id, game.votes])),
		Object.fromEntries(updated.map((game) => [game.id, game.playtests])),
		heatScores,
	);
}

export function shouldRefreshVibegame(visibilityState: DocumentVisibilityState, hasFocus: boolean): boolean {
	return visibilityState === 'visible' && hasFocus;
}

export function readPendingVote(storage: SessionStorage, now = Date.now()): PendingVote | null {
	try {
		const value: unknown = JSON.parse(storage.getItem(PENDING_VOTE_KEY) ?? 'null');
		if (!value || typeof value !== 'object') return null;
		const { gameId, exp } = value as { gameId?: unknown; exp?: unknown };
		if (typeof gameId !== 'string' || !/^[A-Za-z0-9]{1,64}$/.test(gameId)) return null;
		if (typeof exp !== 'number' || !Number.isInteger(exp) || exp <= now) return null;
		return { gameId, exp };
	} catch {
		return null;
	}
}

export function writePendingVote(storage: SessionStorage, gameId: string, now = Date.now()): boolean {
	if (!/^[A-Za-z0-9]{1,64}$/.test(gameId)) return false;
	try {
		storage.setItem(PENDING_VOTE_KEY, JSON.stringify({ gameId, exp: now + PENDING_VOTE_TTL_MS }));
		return true;
	} catch {
		return false;
	}
}

export function clearPendingVote(storage: SessionStorage): boolean {
	try {
		storage.removeItem(PENDING_VOTE_KEY);
		return true;
	} catch {
		return false;
	}
}
