import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import {
	hideVibegameGames,
	listStoredVibegameGames,
	listVisibleVibegameGames,
	upsertVibegameGames,
	type VibegameGameUpsert,
} from './store.ts';

const databaseUrl = process.env['VIBEGAME_TEST_DATABASE_URL'];

function game(overrides: Partial<VibegameGameUpsert> = {}): VibegameGameUpsert {
	return {
		id: 'rec1',
		name: '星弹',
		subtitle: '炼金柏青哥',
		summary: '躲避弹幕，押上炼金产物。',
		url: 'https://game.example/',
		coverUrl: 'https://cdn.example/cover.webp',
		coverToken: 'cover-token',
		gallery: [{ token: 'gallery-token', url: 'https://cdn.example/gallery.webp' }],
		videoUrl: 'https://cdn.example/video.mp4',
		videoToken: 'video-token',
		author: '阿星',
		authorRole: '独立游戏创作者',
		category: '动作',
		tags: ['弹幕'],
		aiTools: ['Claude'],
		controlsHint: '键鼠或触屏',
		controls: [{ keys: 'WASD', action: '移动' }],
		aboutParagraphs: ['第一段。', '第二段。'],
		highlights: [{ title: '炼金', detail: '产物改变关卡' }],
		creatorNote: '希望你喜欢。',
		platforms: ['桌面浏览器推荐'],
		awardBadge: '官方精选',
		socialLinks: ['https://example.com/post'],
		sortWeight: 10,
		embeddable: true,
		embedCheckReason: '',
		embedCheckedAt: new Date('2026-12-09T00:00:00.000Z'),
		...overrides,
	};
}

test(
	'upsert preserves first listing time and hide/repair preserves votes and playtests',
	{ skip: !databaseUrl },
	async () => {
		const db = new pg.Client({ connectionString: databaseUrl });
		await db.connect();
		const schema = `vibegame_store_${process.pid}`;
		try {
			await db.query(`create schema ${schema}`);
			await db.query(`set search_path to ${schema}`);
			await db.query(await readFile('db/vibegame.sql', 'utf8'));

			await upsertVibegameGames(db, [game()]);
			const first = await listVisibleVibegameGames(db);
			assert.equal(first.length, 1);
			assert.equal(first[0]?.name, '星弹');
			assert.deepEqual(first[0]?.gallery, [
				{
					type: 'video',
					src: 'https://cdn.example/video.mp4',
					poster: 'https://cdn.example/cover.webp',
					caption: '实机玩法演示',
				},
				{ type: 'image', src: 'https://cdn.example/gallery.webp', caption: '游戏截图 1' },
			]);
			const listedAt = first[0]?.listedAt;
			assert.ok(listedAt);

			await db.query(
				'insert into vibegame_account_votes (account_uid, game_id, vote_date) values ($1::uuid, $2, current_date)',
				['00000000-0000-4000-8000-000000000001', 'rec1'],
			);
			await db.query(
				"insert into vibegame_playtests (game_id, visitor_hash, play_day, active_seconds) values ($1, 'visitor', current_date, 60)",
				['rec1'],
			);

			await hideVibegameGames(db, ['rec1'], '链接不可嵌入');
			const hidden = await listStoredVibegameGames(db);
			assert.equal(hidden[0]?.hidden, true);
			assert.equal(hidden[0]?.embeddable, false);
			assert.equal(hidden[0]?.embedCheckReason, '链接不可嵌入');
			assert.equal(hidden[0]?.videoToken, 'video-token');
			assert.deepEqual(await listVisibleVibegameGames(db), []);

			await upsertVibegameGames(db, [game({ name: '星弹 Pro', embeddable: true, embedCheckReason: '' })]);
			const repaired = await listStoredVibegameGames(db);
			assert.equal(repaired[0]?.hidden, false);
			assert.equal(repaired[0]?.embeddable, true);
			const visible = await listVisibleVibegameGames(db);
			assert.equal(visible[0]?.name, '星弹 Pro');
			assert.equal(visible[0]?.listedAt, listedAt);
			assert.equal(
				(await db.query('select count(*)::int as count from vibegame_account_votes')).rows[0]?.['count'],
				1,
			);
			assert.equal(
				(await db.query('select count(*)::int as count from vibegame_playtests')).rows[0]?.['count'],
				1,
			);
		} finally {
			await db.query(`drop schema if exists ${schema} cascade`);
			await db.end();
		}
	},
);
