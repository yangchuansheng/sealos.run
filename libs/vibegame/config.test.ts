import assert from 'node:assert/strict';
import test from 'node:test';
import { SITE_URL } from '../seo/site.ts';
import {
	isVibegameEnabled,
	isVibegamePlayEnabled,
	loadVibegameConfig,
	loadVibegamePlaytestOrigins,
	loadVibegameReadConfig,
	loadVibegameStorageConfig,
} from './config.ts';

const fixtureBaseToken = ['fixture', 'base', 'token'].join('-');
const fixtureAppSecret = ['fixture', 'app', 'secret'].join('-');
const fixtureVibegameAppSecret = ['fixture', 'vibegame', 'app', 'secret'].join('-');
const fixtureAccessKey = ['fixture', 'access', 'key'].join('-');
const fixtureStorageSecret = ['fixture', 'storage', 'secret'].join('-');
const fixtureSyncSecret = ['fixture', 'sync', 'secret'].join('-');

const baseEnv: Record<string, string | undefined> = {
	VIBEGAME_FEISHU_BASE_TOKEN: fixtureBaseToken,
	VIBEGAME_FEISHU_TABLE_ID: 'vibegame-table',
	FEISHU_APP_ID: 'feishu-app',
	FEISHU_APP_SECRET: fixtureAppSecret,
	SHOWCASE_DATABASE_URL: 'postgres://showcase-db',
	SHOWCASE_S3_ENDPOINT: 'https://s3.example/',
	SHOWCASE_S3_BUCKET: 'showcase-bucket',
	SHOWCASE_S3_ACCESS_KEY: 'showcase-access',
	SHOWCASE_S3_SECRET_KEY: 'showcase-secret',
	SHOWCASE_S3_PUBLIC_BASE_URL: 'https://cdn.example/',
};

test('uses approved showcase and Feishu fallbacks without falling back to the showcase table', () => {
	const config = loadVibegameConfig({ ...baseEnv });
	assert.equal(config.databaseUrl, 'postgres://showcase-db');
	assert.deepEqual(config.feishu, {
		appId: 'feishu-app',
		appSecret: fixtureAppSecret,
		baseToken: fixtureBaseToken,
		tableId: 'vibegame-table',
	});
	assert.equal(config.storage.endpoint, 'https://s3.example');
	assert.equal(config.storage.publicBaseUrl, 'https://cdn.example');
	assert.equal(config.s3PublicBaseUrl, 'https://cdn.example');
	assert.equal(config.formUrl, '');
	assert.equal(config.syncSecret, '');
	assert.equal(config.alertChatId, undefined);
});

test('VIBEGAME values override shared infrastructure values', () => {
	const config = loadVibegameConfig({
		...baseEnv,
		VIBEGAME_DATABASE_URL: 'postgres://vibegame-db',
		VIBEGAME_FEISHU_APP_ID: 'vibegame-app',
		VIBEGAME_FEISHU_APP_SECRET: fixtureVibegameAppSecret,
		VIBEGAME_S3_ENDPOINT: 'https://vibegame-s3.example/',
		VIBEGAME_S3_BUCKET: 'vibegame-bucket',
		VIBEGAME_S3_ACCESS_KEY: fixtureAccessKey,
		VIBEGAME_S3_SECRET_KEY: fixtureStorageSecret,
		VIBEGAME_S3_PUBLIC_BASE_URL: 'https://vibegame-cdn.example/',
		VIBEGAME_FEISHU_FORM_URL: 'https://form.example/vibegame',
		VIBEGAME_SYNC_SECRET: fixtureSyncSecret,
		VIBEGAME_ALERT_CHAT_ID: 'oc_alert',
		VIBEGAME_SYNC_ENABLED: '1',
		VIBEGAME_VOTING_DISABLED: '1',
	});
	assert.equal(config.databaseUrl, 'postgres://vibegame-db');
	assert.equal(config.feishu.appId, 'vibegame-app');
	assert.equal(config.feishu.appSecret, fixtureVibegameAppSecret);
	assert.equal(config.storage.bucket, 'vibegame-bucket');
	assert.equal(config.storage.accessKey, fixtureAccessKey);
	assert.equal(config.storage.secretKey, fixtureStorageSecret);
	assert.equal(config.s3PublicBaseUrl, 'https://vibegame-cdn.example');
	assert.equal(config.formUrl, 'https://form.example/vibegame');
	assert.equal(config.syncSecret, fixtureSyncSecret);
	assert.equal(config.alertChatId, 'oc_alert');
	assert.equal(config.syncEnabled, true);
	assert.equal(config.votingDisabled, true);
});

test('never borrows the showcase Base or table id', () => {
	assert.throws(
		() =>
			loadVibegameConfig({
				...baseEnv,
				VIBEGAME_FEISHU_BASE_TOKEN: undefined,
				VIBEGAME_FEISHU_TABLE_ID: undefined,
				SHOWCASE_FEISHU_BASE_TOKEN: 'showcase-base',
				SHOWCASE_FEISHU_TABLE_ID: 'showcase-table',
			}),
		/VIBEGAME_FEISHU_BASE_TOKEN|VIBEGAME_FEISHU_TABLE_ID/,
	);
});

test('fails clearly when shared database or storage configuration is absent', () => {
	assert.throws(() => loadVibegameConfig({ ...baseEnv, SHOWCASE_DATABASE_URL: undefined }), /DATABASE_URL/);
	assert.throws(() => loadVibegameConfig({ ...baseEnv, SHOWCASE_S3_BUCKET: undefined }), /S3_BUCKET/);
});

test('public read configuration does not require Feishu or object write credentials', () => {
	const read = loadVibegameReadConfig({
		SHOWCASE_DATABASE_URL: 'postgresql://db.example/vibegame',
		SHOWCASE_S3_PUBLIC_BASE_URL: 'https://cdn.example/',
	});
	assert.equal(read.databaseUrl, 'postgresql://db.example/vibegame');
	assert.equal(read.s3PublicBaseUrl, 'https://cdn.example');
	assert.throws(
		() => loadVibegameReadConfig({ SHOWCASE_DATABASE_URL: 'postgresql://db.example/vibegame' }),
		/S3_PUBLIC_BASE_URL/,
	);
});

test('playtest origins keep the canonical site available without Showcase auth configuration', () => {
	assert.deepEqual(
		loadVibegamePlaytestOrigins({
			NODE_ENV: 'production',
			SHOWCASE_VOTING_DISABLED: '1',
			SHOWCASE_AUTH_CALLBACK_URL: 'not-a-url',
		}),
		[new URL(SITE_URL).origin],
	);
});

test('Vibe Game stays enabled unless VIBEGAME_ENABLED is exactly 0', () => {
	for (const value of [undefined, '', '1', 'false', 'true', 'yes', ' 0 ']) {
		assert.equal(isVibegameEnabled({ VIBEGAME_ENABLED: value }), true);
	}
	assert.equal(isVibegameEnabled({ VIBEGAME_ENABLED: '0' }), false);
});

test('game play is disabled unless VIBEGAME_PLAY_ENABLED is exactly 1', () => {
	assert.equal(isVibegamePlayEnabled({}), false);
	for (const value of [undefined, '', '0', 'false', 'true', 'yes', ' 1 ']) {
		assert.equal(isVibegamePlayEnabled({ VIBEGAME_PLAY_ENABLED: value }), false);
	}
	assert.equal(isVibegamePlayEnabled({ VIBEGAME_PLAY_ENABLED: '1' }), true);
});

test('cover configuration only requires object storage settings', () => {
	const storage = loadVibegameStorageConfig({
		SHOWCASE_S3_ENDPOINT: 'https://objects.example/',
		SHOWCASE_S3_BUCKET: 'bucket',
		SHOWCASE_S3_ACCESS_KEY: 'access',
		SHOWCASE_S3_SECRET_KEY: ['fixture', 'secret'].join('-'),
		SHOWCASE_S3_PUBLIC_BASE_URL: 'https://cdn.example/',
	});
	assert.equal(storage.bucket, 'bucket');
	assert.equal(storage.publicBaseUrl, 'https://cdn.example');
});
