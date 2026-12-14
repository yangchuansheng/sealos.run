import assert from 'node:assert/strict';
import test from 'node:test';
import { filterAndSortGames, paginateGames } from './filters.ts';
import type { RankedVibegameGame, VibegamePublicGame } from './types.ts';

function game(id: string, overrides: Partial<VibegamePublicGame> & Partial<RankedVibegameGame>): RankedVibegameGame {
	const base: VibegamePublicGame = {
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
		listedAt: '2026-12-01T00:00:00+08:00',
	};
	return { ...base, ...overrides, votes: 0, playtests: 0, heatScore: 0, popularityRank: 1, ...overrides };
}

const games: RankedVibegameGame[] = [
	game('a', {
		name: 'Star Bullet',
		author: 'Ann',
		category: '动作',
		tags: ['弹幕'],
		aiTools: ['Claude'],
		sortWeight: 10,
		listedAt: '2026-12-01T00:00:00+08:00',
		votes: 5,
		playtests: 100,
		heatScore: 115,
		popularityRank: 2,
	}),
	game('b', {
		name: 'Prism Shift',
		author: 'Ben',
		category: '益智',
		tags: ['光路'],
		aiTools: ['DeepSeek'],
		sortWeight: 30,
		listedAt: '2026-12-03T00:00:00+08:00',
		votes: 10,
		playtests: 50,
		heatScore: 80,
		popularityRank: 3,
	}),
	game('c', {
		name: ['Tiny', 'Reef'].join(' '),
		author: 'Cid',
		category: '动作',
		tags: ['治愈'],
		aiTools: ['Cursor'],
		sortWeight: 20,
		listedAt: '2026-12-02T00:00:00+08:00',
		votes: 7,
		playtests: 200,
		heatScore: 221,
		popularityRank: 1,
	}),
	game('d', {
		name: 'Boss Radar',
		author: 'Ann',
		category: '模拟',
		tags: ['整活'],
		aiTools: ['Claude', 'Cursor'],
		sortWeight: 0,
		listedAt: '2026-12-04T00:00:00+08:00',
		votes: 1,
		playtests: 300,
		heatScore: 303,
		popularityRank: 4,
	}),
];

const ids = (items: readonly RankedVibegameGame[]) => items.map((item) => item.id);

test('each plaza tab applies its documented ordering', () => {
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'hot', category: '全部', query: '' })), ['c', 'a', 'b', 'd']);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'featured', category: '全部', query: '' })), [
		'b',
		'c',
		'a',
		'd',
	]);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'latest', category: '全部', query: '' })), [
		'd',
		'b',
		'c',
		'a',
	]);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'plays', category: '全部', query: '' })), [
		'd',
		'c',
		'a',
		'b',
	]);
});

test('category and keyword filters compose without mutating global ranks', () => {
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'hot', category: '动作', query: '' })), ['c', 'a']);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'hot', category: '全部', query: '  ANN  ' })), ['a', 'd']);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'hot', category: '全部', query: 'claude' })), ['a', 'd']);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'hot', category: '全部', query: '光路' })), ['b']);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'hot', category: '全部', query: '动作' })), ['c', 'a']);
	assert.deepEqual(ids(filterAndSortGames(games, { tab: 'hot', category: '全部', query: '不存在' })), []);
});

test('pagination clamps stale pages and keeps item order', () => {
	const sorted = filterAndSortGames(games, { tab: 'hot', category: '全部', query: '' });
	const first = paginateGames(sorted, 1, 2);
	const second = paginateGames(sorted, 2, 2);
	assert.deepEqual(ids(first.items), ['c', 'a']);
	assert.deepEqual(ids(second.items), ['b', 'd']);
	assert.equal(first.pageCount, 2);
	assert.deepEqual(ids(paginateGames(sorted, 99, 2).items), ['b', 'd']);
	assert.deepEqual(ids(paginateGames(sorted, 0, 2).items), ['c', 'a']);
	assert.deepEqual(paginateGames([], 1, 2).items, []);
});
