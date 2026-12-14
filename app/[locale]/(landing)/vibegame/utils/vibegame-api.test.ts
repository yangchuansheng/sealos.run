import assert from 'node:assert/strict';
import test from 'node:test';
import type {
	RankedVibegameGame,
	VibegamePlaytestResult,
	VibegameVoteResult,
} from '../../../../../libs/vibegame/types.ts';
import { cancelVote, castVote, fetchGames, reportPlaytest, VibegameApiError } from './vibegame-api.ts';
import {
	applyPlaytestResult,
	applyVoteResult,
	clearPendingVote,
	PENDING_VOTE_KEY,
	PENDING_VOTE_TTL_MS,
	readPendingVote,
	shouldRefreshVibegame,
	writePendingVote,
} from './vibegame-state.ts';

function game(id: string, overrides: Partial<RankedVibegameGame> = {}): RankedVibegameGame {
	return {
		id,
		name: id,
		subtitle: '',
		summary: '',
		url: `https://${id}.example/`,
		coverUrl: `https://cdn.example/${id}.webp`,
		gallery: [],
		author: 'Author',
		authorRole: '',
		category: '其他',
		tags: [],
		aiTools: [],
		controlsHint: '',
		controls: [],
		aboutParagraphs: [],
		highlights: [],
		creatorNote: '',
		platforms: [],
		awardBadge: '',
		socialLinks: [],
		sortWeight: 0,
		listedAt: '2026-12-01T00:00:00.000Z',
		votes: 0,
		playtests: 0,
		heatScore: 0,
		popularityRank: 1,
		...overrides,
	};
}

function memoryStorage() {
	const values = new Map<string, string>();
	return {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => {
			values.set(key, value);
		},
		removeItem: (key: string) => {
			values.delete(key);
		},
	};
}

test('fetchGames requests the live catalog without cache and maps the payload', async (t) => {
	const calls: { input: RequestInfo | URL; init?: RequestInit }[] = [];
	t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
		calls.push({ input, init });
		return Response.json({ games: [game('g1')], serverTime: '2026-12-09T00:00:00.000Z' });
	});
	const games = await fetchGames();
	assert.equal(games[0]?.id, 'g1');
	assert.equal(calls[0]?.input, '/api/vibegame/games');
	assert.equal(calls[0]?.init?.cache, 'no-store');
});

test('vote, cancel, and playtest clients send the documented requests', async (t) => {
	const calls: { input: RequestInfo | URL; init?: RequestInit }[] = [];
	const voteResult: VibegameVoteResult = {
		gameId: 'g1',
		voted: true,
		votes: 1,
		playtests: 0,
		heatScore: 3,
		popularityRank: 1,
		remainingVotes: 9,
	};
	const playtestResult: VibegamePlaytestResult = {
		gameId: 'g1',
		counted: true,
		alreadyCounted: false,
		playtests: 1,
		heatScore: 4,
		popularityRank: 1,
	};
	t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
		calls.push({ input, init });
		return Response.json(
			init?.method === 'POST' && input === '/api/vibegame/playtest' ? playtestResult : voteResult,
		);
	});
	assert.deepEqual(await castVote('g1'), voteResult);
	assert.equal(calls[0]?.init?.method, 'POST');
	assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { gameId: 'g1' });
	assert.deepEqual(await cancelVote('g1'), voteResult);
	assert.equal(calls[1]?.init?.method, 'DELETE');
	assert.deepEqual(
		await reportPlaytest({ gameId: 'g1', clientHash: 'a'.repeat(64), playtestToken: 'token' }),
		playtestResult,
	);
	assert.equal(calls[2]?.input, '/api/vibegame/playtest');
});

test('API failures preserve status and typed error codes', async (t) => {
	t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'daily_limit' }, { status: 409 }));
	await assert.rejects(castVote('g1'), (error: unknown) => {
		assert.ok(error instanceof VibegameApiError);
		assert.equal(error.status, 409);
		assert.equal(error.code, 'daily_limit');
		return true;
	});
	t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'unavailable' }, { status: 503 }));
	await assert.rejects(fetchGames(), (error: unknown) => {
		assert.ok(error instanceof VibegameApiError);
		assert.equal(error.status, 503);
		assert.equal(error.code, 'unavailable');
		return true;
	});
});

test('vote and playtest results update counts, heat, and all affected ranks', () => {
	const games = [
		game('g1', { popularityRank: 2, listedAt: '2026-12-01T00:00:00.000Z' }),
		game('g2', { votes: 1, heatScore: 3, popularityRank: 1, listedAt: '2026-12-02T00:00:00.000Z' }),
	];
	const voted = applyVoteResult(games, {
		gameId: 'g1',
		voted: true,
		votes: 1,
		playtests: 2,
		heatScore: 5,
		popularityRank: 1,
		remainingVotes: 9,
	});
	assert.deepEqual(
		voted.map(({ id, votes, playtests, heatScore, popularityRank }) => ({
			id,
			votes,
			playtests,
			heatScore,
			popularityRank,
		})),
		[
			{ id: 'g1', votes: 1, playtests: 2, heatScore: 5, popularityRank: 1 },
			{ id: 'g2', votes: 1, playtests: 0, heatScore: 3, popularityRank: 2 },
		],
	);
	const played = applyPlaytestResult(voted, {
		gameId: 'g2',
		counted: true,
		alreadyCounted: false,
		playtests: 3,
		heatScore: 6,
		popularityRank: 1,
	});
	assert.equal(played[0]?.id, 'g2');
	assert.equal(played[0]?.heatScore, 6);
});

test('playtest updates preserve server heat when local vote counts are stale', () => {
	const played = applyPlaytestResult(
		[
			game('g1', { votes: 0, playtests: 0, heatScore: 0, popularityRank: 2 }),
			game('g2', { votes: 2, playtests: 0, heatScore: 6, popularityRank: 1 }),
		],
		{
			gameId: 'g1',
			counted: true,
			alreadyCounted: false,
			playtests: 1,
			heatScore: 10,
			popularityRank: 1,
		},
	);
	assert.deepEqual(
		played.map(({ id, heatScore, popularityRank }) => ({ id, heatScore, popularityRank })),
		[
			{ id: 'g1', heatScore: 10, popularityRank: 1 },
			{ id: 'g2', heatScore: 6, popularityRank: 2 },
		],
	);
});

test('pending votes persist across remounts, expire, and clear after success', () => {
	const storage = memoryStorage();
	assert.equal(writePendingVote(storage, 'g1', 1_000), true);
	assert.equal(storage.getItem(PENDING_VOTE_KEY) !== null, true);
	assert.deepEqual(readPendingVote(storage, 1_001), { gameId: 'g1', exp: 1_000 + PENDING_VOTE_TTL_MS });
	assert.equal(clearPendingVote(storage), true);
	assert.equal(readPendingVote(storage, 1_001), null);
	assert.equal(writePendingVote(storage, 'g1', 1_000), true);
	assert.equal(readPendingVote(storage, 1_001 + PENDING_VOTE_TTL_MS), null);
});

test('blocked session storage fails closed instead of losing the pending vote', () => {
	const storage = {
		getItem: () => {
			throw new Error('blocked');
		},
		setItem: () => {
			throw new Error('blocked');
		},
		removeItem: () => {
			throw new Error('blocked');
		},
	};
	assert.equal(writePendingVote(storage, 'g1', 1_000), false);
	assert.equal(readPendingVote(storage, 1_000), null);
	assert.equal(clearPendingVote(storage), false);
});

test('polling runs only while the page is visible and focused', () => {
	assert.equal(shouldRefreshVibegame('visible', true), true);
	assert.equal(shouldRefreshVibegame('hidden', true), false);
	assert.equal(shouldRefreshVibegame('visible', false), false);
});
