import assert from 'node:assert/strict';
import test from 'node:test';
import {
	type FeishuRecord,
	parseVibegameRecord,
	readVibegameRecords,
	SourceTableError,
	VIBEGAME_FIELDS,
} from './source-table.ts';

const config = { appId: 'app', appSecret: ['fixture', 'app', 'secret'].join('-'), baseToken: 'base', tableId: 'table' };
const whitelist = Object.entries(VIBEGAME_FIELDS).map(([key, name], index) => ({ key, id: `fld_${key}`, name, index }));
const sensitiveField = { id: 'fld_private', name: '联系微信' };
const metadata = { fields: [...whitelist, sensitiveField], total: whitelist.length + 1 };

function page(recordIds: string[], hasMore: boolean, rev = 1) {
	return {
		fields: whitelist.map((field) => field.name),
		field_id_list: whitelist.map((field) => field.id),
		record_id_list: recordIds,
		data: recordIds.map(() => whitelist.map(() => null)),
		has_more: hasMore,
		rev,
	};
}

function record(overrides: Record<string, unknown> = {}): FeishuRecord {
	return {
		record_id: 'rec1',
		fields: {
			[VIBEGAME_FIELDS.review]: '审核通过',
			[VIBEGAME_FIELDS.listed]: true,
			[VIBEGAME_FIELDS.name]: '星弹',
			[VIBEGAME_FIELDS.subtitle]: '维多利亚炼金柏青哥肉鸽',
			[VIBEGAME_FIELDS.summary]: '一边躲避弹幕，一边押上炼金产物。',
			[VIBEGAME_FIELDS.about]: '第一段。\n\n第二段。\n\n   \n\n第三段。',
			[VIBEGAME_FIELDS.highlights]: '弹幕 | 每轮都有新轨迹\n只有标题\n炼金｜产物会改变关卡',
			[VIBEGAME_FIELDS.cover]: [{ file_token: 'cover1', file_name: 'cover.png', size: 100 }],
			[VIBEGAME_FIELDS.url]: '[开始游戏](https://game.example/play)',
			[VIBEGAME_FIELDS.author]: '阿星',
			[VIBEGAME_FIELDS.authorRole]: '独立游戏创作者 · Godot 爱好者',
			[VIBEGAME_FIELDS.category]: '不存在的分类',
			[VIBEGAME_FIELDS.tags]: ['弹幕', '弹幕', '治愈'],
			[VIBEGAME_FIELDS.aiTools]: 'Claude、Cursor，Claude',
			[VIBEGAME_FIELDS.controlsHint]: '键鼠或触屏均可',
			[VIBEGAME_FIELDS.controls]: 'WASD | 移动\n空格｜跳跃',
			[VIBEGAME_FIELDS.platforms]: [{ name: '桌面浏览器推荐' }, { name: '手机通用' }],
			[VIBEGAME_FIELDS.creatorNote]: '希望你喜欢这台小小的炼金机。',
			[VIBEGAME_FIELDS.awardBadge]: '官方精选',
			[VIBEGAME_FIELDS.socialLinks]: '攻略：[https://example.com/post](https://example.com/post)',
			[VIBEGAME_FIELDS.sortWeight]: 12,
			...overrides,
		},
	};
}

test('requests only the strict public whitelist and follows has_more pages', async (t) => {
	const requested: string[][] = [];
	t.mock.method(globalThis, 'fetch', async (address: string | URL, init: RequestInit) => {
		const url = new URL(address);
		if (url.pathname.endsWith('/tenant_access_token/internal')) {
			return Response.json({ code: 0, tenant_access_token: 'tenant-token' });
		}
		if (url.pathname.endsWith('/fields')) return Response.json({ code: 0, data: metadata });
		if (url.pathname.endsWith('/records')) {
			assert.equal(new Headers(init.headers).get('authorization'), 'Bearer tenant-token');
			requested.push(url.searchParams.getAll('field_id'));
			const offset = Number(url.searchParams.get('offset'));
			return Response.json({ code: 0, data: page([offset === 0 ? 'a' : 'b'], offset === 0) });
		}
		return new Response(null, { status: 404 });
	});

	const rows = await readVibegameRecords(config);
	assert.deepEqual(
		rows.map((row) => row.record_id),
		['a', 'b'],
	);
	assert.equal(requested.length, 2);
	for (const ids of requested) {
		assert.deepEqual([...ids].sort(), whitelist.map((field) => field.id).sort());
		assert.equal(ids.includes(sensitiveField.id), false);
	}
});

test('missing required columns throw SourceTableError before reading records', async (t) => {
	let recordReads = 0;
	const incomplete = {
		fields: whitelist.filter((field) => field.name !== VIBEGAME_FIELDS.name),
		total: whitelist.length - 1,
	};
	t.mock.method(globalThis, 'fetch', async (address: string | URL) => {
		const url = new URL(address);
		if (url.pathname.endsWith('/tenant_access_token/internal')) {
			return Response.json({ code: 0, tenant_access_token: 'tenant-token' });
		}
		if (url.pathname.endsWith('/fields')) return Response.json({ code: 0, data: incomplete });
		recordReads += 1;
		return new Response(null, { status: 404 });
	});

	await assert.rejects(readVibegameRecords(config), (error: unknown) => {
		assert.ok(error instanceof SourceTableError);
		assert.match(error.message, /游戏名称/);
		return true;
	});
	assert.equal(recordReads, 0);
});

test('revision changes between record pages abort the read', async (t) => {
	t.mock.method(globalThis, 'fetch', async (address: string | URL) => {
		const url = new URL(address);
		if (url.pathname.endsWith('/tenant_access_token/internal')) {
			return Response.json({ code: 0, tenant_access_token: 'tenant-token' });
		}
		if (url.pathname.endsWith('/fields')) return Response.json({ code: 0, data: metadata });
		const offset = Number(url.searchParams.get('offset'));
		return Response.json({ code: 0, data: page([offset === 0 ? 'a' : 'b'], offset === 0, offset === 0 ? 1 : 2) });
	});

	await assert.rejects(readVibegameRecords(config), /变化/);
});

test('only approved and explicitly listed rows become visible candidates', () => {
	for (const [review, listed, expected] of [
		['审核通过', true, true],
		['审核通过', false, false],
		['待审核', true, false],
		['审核拒绝', true, false],
	] as const) {
		const parsed = parseVibegameRecord(
			record({ [VIBEGAME_FIELDS.review]: review, [VIBEGAME_FIELDS.listed]: listed }),
		);
		assert.equal(parsed.listed, expected);
	}
});

test('parses optional rich text, blank paragraphs, key-value lines, and deduplicated multi-selects', () => {
	const parsed = parseVibegameRecord(record());
	assert.ok(parsed.listed && 'row' in parsed);
	assert.equal(parsed.row.name, '星弹');
	assert.equal(parsed.row.subtitle, '维多利亚炼金柏青哥肉鸽');
	assert.equal(parsed.row.url, 'https://game.example/play');
	assert.equal(parsed.row.category, '其他');
	assert.deepEqual(parsed.row.aboutParagraphs, ['第一段。', '第二段。', '第三段。']);
	assert.deepEqual(parsed.row.highlights, [
		{ title: '弹幕', detail: '每轮都有新轨迹' },
		{ title: '只有标题', detail: '' },
		{ title: '炼金', detail: '产物会改变关卡' },
	]);
	assert.deepEqual(parsed.row.controls, [
		{ keys: 'WASD', action: '移动' },
		{ keys: '空格', action: '跳跃' },
	]);
	assert.deepEqual(parsed.row.tags, ['弹幕', '治愈']);
	assert.deepEqual(parsed.row.aiTools, ['Claude', 'Cursor']);
	assert.deepEqual(parsed.row.platforms, ['桌面浏览器推荐', '手机通用']);
	assert.deepEqual(parsed.row.socialLinks, ['https://example.com/post']);
	assert.equal(parsed.row.sortWeight, 12);
	assert.deepEqual(parsed.row.cover, { token: 'cover1', name: 'cover.png', size: 100 });
});

test('reads the Feishu attachment name variant used by video cells', () => {
	const parsed = parseVibegameRecord(
		record({ [VIBEGAME_FIELDS.video]: [{ file_token: 'video1', name: 'trailer.mp4', size: 2048 }] }),
	);
	assert.ok(parsed.listed && 'row' in parsed);
	assert.deepEqual(parsed.row.video, { token: 'video1', name: 'trailer.mp4', size: 2048 });
});

test('a row with a missing required value becomes a problem without throwing', () => {
	const parsed = parseVibegameRecord(record({ [VIBEGAME_FIELDS.summary]: '' }));
	assert.ok(parsed.listed && 'problem' in parsed);
	assert.equal(parsed.name, '星弹');
	assert.match(parsed.problem, /一句话简介/);
});
