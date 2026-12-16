import { SITE_URL } from '../seo/site.ts';
import type { StorageConfig } from '../showcase/covers.ts';

export type VibegameConfig = {
	databaseUrl: string;
	feishu: { appId: string; appSecret: string; baseToken: string; tableId: string };
	formUrl: string;
	syncEnabled: boolean;
	syncSecret: string;
	votingDisabled: boolean;
	alertChatId?: string;
	storage: StorageConfig;
	s3PublicBaseUrl: string;
};

export type VibegameReadConfig = { databaseUrl: string; s3PublicBaseUrl: string };

export class VibegameConfigError extends Error {
	readonly missing: string[];

	constructor(missing: string[]) {
		super(`Vibe Game 配置缺失：${missing.join(', ')}`);
		this.name = 'VibegameConfigError';
		this.missing = missing;
	}
}

type Env = Record<string, string | undefined>;

export function isVibegameEnabled(env: Env = process.env): boolean {
	return env['VIBEGAME_ENABLED'] !== '0';
}

export function isVibegamePlayEnabled(env: Env = process.env): boolean {
	return env['VIBEGAME_PLAY_ENABLED'] === '1';
}

export function loadVibegamePlaytestOrigins(env: Env = process.env): string[] {
	const origins = new Set([new URL(SITE_URL).origin]);
	const allowLocalHttp = env['NODE_ENV'] !== 'production';
	for (const value of (env['SHOWCASE_AUTH_CALLBACK_URL'] ?? '').split(/[\s,]+/).filter(Boolean)) {
		try {
			const url = new URL(value);
			if (
				url.protocol === 'https:' ||
				(allowLocalHttp &&
					url.protocol === 'http:' &&
					['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname))
			) {
				origins.add(url.origin);
			}
		} catch {
			// Invalid callback entries never expand the playtest origin allowlist.
		}
	}
	return [...origins];
}

function clean(value: string | undefined): string {
	return value?.trim() ?? '';
}

function withoutTrailingSlash(value: string): string {
	return value.replace(/\/+$/, '');
}

export function resolveVibegameDatabaseUrl(env: Env = process.env): string {
	const value = clean(env['VIBEGAME_DATABASE_URL']) || clean(env['SHOWCASE_DATABASE_URL']);
	if (!value) throw new VibegameConfigError(['VIBEGAME_DATABASE_URL or SHOWCASE_DATABASE_URL']);
	return value;
}

export function loadVibegameStorageConfig(env: Env = process.env): StorageConfig {
	const missing: string[] = [];
	const storage = readStorageConfig(env, missing);
	if (missing.length) throw new VibegameConfigError(missing);
	return storage;
}

export function loadVibegameReadConfig(env: Env = process.env): VibegameReadConfig {
	const databaseUrl = resolveVibegameDatabaseUrl(env);
	const publicBaseUrl = clean(env['VIBEGAME_S3_PUBLIC_BASE_URL']) || clean(env['SHOWCASE_S3_PUBLIC_BASE_URL']);
	if (!publicBaseUrl) throw new VibegameConfigError(['VIBEGAME_S3_PUBLIC_BASE_URL or SHOWCASE_S3_PUBLIC_BASE_URL']);
	return { databaseUrl, s3PublicBaseUrl: withoutTrailingSlash(publicBaseUrl) };
}

function readStorageConfig(env: Env, missing: string[]): StorageConfig {
	const endpoint = clean(env['VIBEGAME_S3_ENDPOINT']) || clean(env['SHOWCASE_S3_ENDPOINT']);
	const bucket = clean(env['VIBEGAME_S3_BUCKET']) || clean(env['SHOWCASE_S3_BUCKET']);
	const accessKey = clean(env['VIBEGAME_S3_ACCESS_KEY']) || clean(env['SHOWCASE_S3_ACCESS_KEY']);
	const secretKey = clean(env['VIBEGAME_S3_SECRET_KEY']) || clean(env['SHOWCASE_S3_SECRET_KEY']);
	const publicBaseUrl = clean(env['VIBEGAME_S3_PUBLIC_BASE_URL']) || clean(env['SHOWCASE_S3_PUBLIC_BASE_URL']);
	if (!endpoint) missing.push('VIBEGAME_S3_ENDPOINT or SHOWCASE_S3_ENDPOINT');
	if (!bucket) missing.push('VIBEGAME_S3_BUCKET or SHOWCASE_S3_BUCKET');
	if (!accessKey) missing.push('VIBEGAME_S3_ACCESS_KEY or SHOWCASE_S3_ACCESS_KEY');
	if (!secretKey) missing.push('VIBEGAME_S3_SECRET_KEY or SHOWCASE_S3_SECRET_KEY');
	if (!publicBaseUrl) missing.push('VIBEGAME_S3_PUBLIC_BASE_URL or SHOWCASE_S3_PUBLIC_BASE_URL');
	return {
		endpoint: withoutTrailingSlash(endpoint),
		bucket,
		accessKey,
		secretKey,
		publicBaseUrl: withoutTrailingSlash(publicBaseUrl),
	};
}

export function loadVibegameConfig(env: Env = process.env): VibegameConfig {
	const missing: string[] = [];
	const databaseUrl = clean(env['VIBEGAME_DATABASE_URL']) || clean(env['SHOWCASE_DATABASE_URL']);
	if (!databaseUrl) missing.push('VIBEGAME_DATABASE_URL or SHOWCASE_DATABASE_URL');

	const appId = clean(env['VIBEGAME_FEISHU_APP_ID']) || clean(env['FEISHU_APP_ID']);
	const appSecret = clean(env['VIBEGAME_FEISHU_APP_SECRET']) || clean(env['FEISHU_APP_SECRET']);
	const baseToken = clean(env['VIBEGAME_FEISHU_BASE_TOKEN']);
	const tableId = clean(env['VIBEGAME_FEISHU_TABLE_ID']);
	if (!appId) missing.push('VIBEGAME_FEISHU_APP_ID or FEISHU_APP_ID');
	if (!appSecret) missing.push('VIBEGAME_FEISHU_APP_SECRET or FEISHU_APP_SECRET');
	if (!baseToken) missing.push('VIBEGAME_FEISHU_BASE_TOKEN');
	if (!tableId) missing.push('VIBEGAME_FEISHU_TABLE_ID');

	const storage = readStorageConfig(env, missing);
	if (missing.length) throw new VibegameConfigError(missing);

	return {
		databaseUrl,
		feishu: { appId, appSecret, baseToken, tableId },
		formUrl: clean(env['VIBEGAME_FEISHU_FORM_URL']),
		syncEnabled: env['VIBEGAME_SYNC_ENABLED'] === '1',
		syncSecret: clean(env['VIBEGAME_SYNC_SECRET']),
		votingDisabled: env['VIBEGAME_VOTING_DISABLED'] === '1',
		alertChatId: clean(env['VIBEGAME_ALERT_CHAT_ID']) || undefined,
		storage,
		s3PublicBaseUrl: storage.publicBaseUrl,
	};
}
