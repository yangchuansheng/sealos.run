import assert from 'node:assert/strict';
import test from 'node:test';
import type { ParsedVibegameRecord, VibegameSourceRow } from './source-table.ts';
import { planVibegameSync } from './sync-plan.ts';

function row(id: string): VibegameSourceRow {
	return {
		id,
		name: `游戏 ${id}`,
		subtitle: '',
		summary: '简介',
		url: 'https://game.example/',
		author: '作者',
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
		cover: { token: `cover-${id}`, name: 'cover.png' },
		gallery: [],
	};
}

const visible = (id: string): ParsedVibegameRecord => ({ id, listed: true, row: row(id) });
const hidden = (id: string): ParsedVibegameRecord => ({ id, listed: false });
const problem = (id: string): ParsedVibegameRecord => ({ id, listed: true, name: `游戏 ${id}`, problem: '缺少简介' });
const stored = (...ids: string[]) => ids.map((id) => ({ id, hidden: false }));

test('an empty source blocks non-force sync and force hides instead of deleting', () => {
	const blocked = planVibegameSync([], stored('a', 'b'), { force: false });
	assert.ok(blocked.blocked);
	const forced = planVibegameSync([], stored('a', 'b'), { force: true });
	assert.equal(forced.blocked, null);
	assert.deepEqual(forced.hides, ['a', 'b']);
	assert.deepEqual(forced.deletes, []);
});

test('mass removal needs at least three games and more than half of visible games', () => {
	const twoOfFour = planVibegameSync(
		[hidden('a'), hidden('b'), visible('c'), visible('d')],
		stored('a', 'b', 'c', 'd'),
		{
			force: false,
		},
	);
	assert.equal(twoOfFour.blocked, null);
	assert.deepEqual(twoOfFour.hides, ['a', 'b']);

	const threeOfFour = planVibegameSync(
		[hidden('a'), hidden('b'), hidden('c'), visible('d')],
		stored('a', 'b', 'c', 'd'),
		{
			force: false,
		},
	);
	assert.ok(threeOfFour.blocked);

	const forced = planVibegameSync([hidden('a'), hidden('b'), hidden('c'), visible('d')], stored('a', 'b', 'c', 'd'), {
		force: true,
	});
	assert.equal(forced.blocked, null);
	assert.deepEqual(forced.hides, ['a', 'b', 'c']);
});

test('single-row problems do not pollute normal upserts and are reported separately', () => {
	const plan = planVibegameSync([problem('bad'), visible('good')], stored('bad'), { force: false });
	assert.equal(plan.blocked, null);
	assert.deepEqual(
		plan.upserts.map((game) => game.id),
		['good'],
	);
	assert.deepEqual(plan.problems, [{ id: 'bad', name: '游戏 bad', problem: '缺少简介' }]);
	assert.deepEqual(plan.hides, ['bad']);
	assert.deepEqual(plan.deletes, []);
});

test('row parse problems are hidden without tripping the mass-takedown breaker', () => {
	const plan = planVibegameSync(
		[problem('a'), problem('b'), problem('c'), visible('d'), visible('e')],
		stored('a', 'b', 'c', 'd', 'e'),
		{ force: false },
	);
	assert.equal(plan.blocked, null);
	assert.deepEqual(
		plan.upserts.map((game) => game.id),
		['d', 'e'],
	);
	assert.deepEqual(plan.hides, ['a', 'b', 'c']);
	assert.equal(plan.problems.length, 3);
});

test('rows missing from Feishu are hidden and history is never deleted', () => {
	const plan = planVibegameSync([visible('a')], [...stored('a', 'b'), { id: 'c', hidden: true }], { force: false });
	assert.ok(plan.blocked === null);
	assert.deepEqual(plan.hides, ['b']);
	assert.deepEqual(plan.deletes, []);
	assert.deepEqual(
		plan.upserts.map((game) => game.id),
		['a'],
	);
});
