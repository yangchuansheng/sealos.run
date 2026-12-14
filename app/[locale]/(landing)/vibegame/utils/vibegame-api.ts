import type {
	RankedVibegameGame,
	VibegamePlaytestResult,
	VibegameVoteResult,
} from '../../../../../libs/vibegame/types.ts';

export class VibegameApiError extends Error {
	readonly status: number;
	readonly code: string;

	constructor(status: number, code: string) {
		super(`Vibe Game request failed: ${status} ${code}`);
		this.name = 'VibegameApiError';
		this.status = status;
		this.code = code;
	}
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
	let response: Response;
	try {
		response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init });
	} catch {
		throw new VibegameApiError(0, 'unavailable');
	}
	let payload: unknown;
	try {
		payload = await response.json();
	} catch {
		throw new VibegameApiError(response.status, 'invalid_response');
	}
	if (!response.ok) {
		const code =
			payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
				? payload.error
				: 'unavailable';
		throw new VibegameApiError(response.status, code);
	}
	return payload as T;
}

export async function fetchGames(): Promise<RankedVibegameGame[]> {
	const payload = await request<{ games?: unknown }>('/api/vibegame/games');
	if (!payload || !Array.isArray(payload.games)) throw new VibegameApiError(200, 'invalid_response');
	return payload.games as RankedVibegameGame[];
}

export async function castVote(gameId: string): Promise<VibegameVoteResult> {
	return request<VibegameVoteResult>('/api/vibegame/votes', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ gameId }),
	});
}

export async function cancelVote(gameId: string): Promise<VibegameVoteResult> {
	return request<VibegameVoteResult>('/api/vibegame/votes', {
		method: 'DELETE',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ gameId }),
	});
}

export async function reportPlaytest(input: {
	gameId: string;
	clientHash: string;
	playtestToken: string;
}): Promise<VibegamePlaytestResult> {
	return request<VibegamePlaytestResult>('/api/vibegame/playtest', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(input),
	});
}
