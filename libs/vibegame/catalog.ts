import { createHash } from 'node:crypto';
import { AwsClient } from 'aws4fetch';
import { z } from 'zod';
import type { VibegameConfig } from './config.ts';
import { VIBEGAME_CATEGORIES, type VibegameMediaSlide, type VibegamePublicGame } from './types.ts';

export const VIBEGAME_CATALOG_KEY = 'vibegame/catalog.json';
const CATALOG_KEY_PATTERN = /^vibegame\/(?:catalog\.json|catalogs\/[a-f0-9]{64}\.json)$/;
export class VibegameCatalogNotFoundError extends Error {}
export class VibegameUnavailableError extends Error {}
const httpsUrl = z.url({ protocol: /^https$/ });
const webUrl = z.url({ protocol: /^https?$/ });
const mediaSlide = z.discriminatedUnion('type', [
	z
		.object({
			type: z.literal('video'),
			src: httpsUrl,
			poster: httpsUrl,
			caption: z.string(),
			duration: z.string().optional(),
		})
		.strict(),
	z.object({ type: z.literal('image'), src: httpsUrl, caption: z.string() }).strict(),
]);
const game = z
	.object({
		id: z.string().min(1),
		name: z.string().min(1),
		subtitle: z.string(),
		summary: z.string(),
		url: httpsUrl,
		coverUrl: httpsUrl,
		gallery: z.array(mediaSlide),
		author: z.string(),
		authorRole: z.string(),
		category: z.enum(VIBEGAME_CATEGORIES),
		tags: z.array(z.string()),
		aiTools: z.array(z.string()),
		controlsHint: z.string(),
		controls: z.array(z.object({ keys: z.string(), action: z.string() }).strict()),
		aboutParagraphs: z.array(z.string()),
		highlights: z.array(z.object({ title: z.string(), detail: z.string() }).strict()),
		creatorNote: z.string(),
		platforms: z.array(z.string()),
		awardBadge: z.string(),
		socialLinks: z.array(webUrl),
		sortWeight: z.number().int(),
		listedAt: z.string().min(1),
	})
	.strict();
const catalog = z.object({ version: z.literal(1), games: z.array(game) }).strict();

export function buildVibegameGallery(
	videoUrl: string,
	coverUrl: string,
	images: readonly { token: string; url: string }[],
): VibegameMediaSlide[] {
	const slides: VibegameMediaSlide[] = [];
	if (videoUrl) slides.push({ type: 'video', src: videoUrl, poster: coverUrl, caption: '实机玩法演示' });
	for (const [index, image] of images.entries()) {
		slides.push({ type: 'image', src: image.url, caption: `游戏截图 ${index + 1}` });
	}
	return slides;
}

export function encodeVibegameCatalog(games: readonly VibegamePublicGame[]): Uint8Array<ArrayBuffer> {
	return new TextEncoder().encode(JSON.stringify(catalog.parse({ version: 1, games })));
}

export async function readVibegameCatalog(
	config: { s3PublicBaseUrl: string },
	key = VIBEGAME_CATALOG_KEY,
): Promise<VibegamePublicGame[]> {
	if (!CATALOG_KEY_PATTERN.test(key)) throw new VibegameUnavailableError('Vibe Game 目录标识无效');
	let response: Response;
	try {
		response = await fetch(`${config.s3PublicBaseUrl}/${key}`, {
			cache: 'no-store',
			redirect: 'error',
			signal: AbortSignal.timeout(5000),
		});
	} catch (error) {
		throw new VibegameUnavailableError(error instanceof Error ? error.message : 'Vibe Game 目录读取失败');
	}
	if (response.status === 404) throw new VibegameCatalogNotFoundError('Vibe Game 目录不存在');
	if (!response.ok) throw new VibegameUnavailableError(`Vibe Game 目录读取失败（HTTP ${response.status}）`);
	try {
		return catalog.parse(await response.json()).games;
	} catch (error) {
		throw new VibegameUnavailableError(error instanceof Error ? error.message : 'Vibe Game 目录解析失败');
	}
}

export async function publishVibegameCatalog(
	config: Pick<VibegameConfig, 'storage'>,
	games: readonly VibegamePublicGame[],
): Promise<string> {
	const body = encodeVibegameCatalog(games);
	const key = `vibegame/catalogs/${createHash('sha256').update(body).digest('hex')}.json`;
	const client = new AwsClient({
		accessKeyId: config.storage.accessKey,
		secretAccessKey: config.storage.secretKey,
		service: 's3',
		region: 'us-east-1',
	});
	const signed = await client.sign(`${config.storage.endpoint}/${config.storage.bucket}/${key}`, {
		method: 'PUT',
		headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
		body,
	});
	const response = await fetch(signed.url, {
		method: 'PUT',
		headers: signed.headers,
		body,
		redirect: 'error',
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) throw new Error(`Vibe Game 目录发布失败（HTTP ${response.status}）`);
	return key;
}
