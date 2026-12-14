import assert from 'node:assert/strict';
import test from 'node:test';
import { heatScoreOf, rankGames } from './ranking.ts';
import type { VibegamePublicGame } from './types.ts';

function game(id: string, listedAt = '2026-12-01T00:00:00+08:00'): VibegamePublicGame {
	return {
		id,
		name: `Game ${id}`,
		subtitle: '',
		summary: 'Summary',
		url: 'https://game.example/',
		coverUrl: 'https://cdn.example/cover.webp',
		gallery: [],
		author: 'Author',
		authorRole: '',
		category: '动作',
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
		listedAt,
	};
}

test('heat score uses votes*3+playtests and stable tie-break', () => {
	const ranked = rankGames([game('a'), game('b')], { a: 10, b: 5 }, { a: 0, b: 15 });
	assert.deepEqual(
		ranked.map((item) => [item.id, item.votes, item.playtests, item.heatScore, item.popularityRank]),
		[
			['a', 10, 0, 30, 1],
			['b', 5, 15, 30, 2],
		],
	);
	assert.equal(heatScoreOf(2, 7), 13);
});

test('missing counts are zero and ties use votes, listed time, then id', () => {
	const ranked = rankGames(
		[game('late', '2026-12-02T00:00:00+08:00'), game('b'), game('early'), game('a')],
		{ early: 1, late: 1 },
		{},
	);
	assert.deepEqual(
		ranked.map((item) => item.id),
		['early', 'late', 'a', 'b'],
	);
	assert.deepEqual(
		ranked.map((item) => item.popularityRank),
		[1, 2, 3, 4],
	);
});

test('ranking does not mutate the supplied catalog order', () => {
	const games = [game('b'), game('a')];
	rankGames(games, { a: 5 }, {});
	assert.deepEqual(
		games.map((item) => item.id),
		['b', 'a'],
	);
});

test('server-authoritative heat overrides stale local counts for ranking', () => {
	const ranked = rankGames([game('a'), game('b')], { a: 0, b: 2 }, { a: 1, b: 0 }, { a: 10, b: 6 });
	assert.deepEqual(
		ranked.map((item) => [item.id, item.heatScore, item.popularityRank]),
		[
			['a', 10, 1],
			['b', 6, 2],
		],
	);
});
