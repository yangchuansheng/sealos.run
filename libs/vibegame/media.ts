import { createHash } from 'node:crypto';
import { AwsClient } from 'aws4fetch';
import sharp from 'sharp';
import type { VibegameConfig } from './config.ts';
import {
	callVibegameApi,
	getVibegameTenantToken,
	type VibegameAttachment,
	type VibegameFeishuConfig,
} from './source-table.ts';

const API = 'https://open.feishu.cn/open-apis';
const TIMEOUT_MS = 20_000;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;

export async function toVibegameImage(source: Buffer): Promise<Buffer> {
	return sharp(source, { limitInputPixels: MAX_IMAGE_PIXELS })
		.rotate()
		.resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
		.webp({ quality: 82 })
		.toBuffer();
}

export type ExistingVibegameMedia = {
	coverToken: string;
	coverUrl: string;
	gallery: { token: string; url: string }[];
	videoToken: string;
	videoUrl: string;
};

export async function storeVibegameMedia(
	config: Pick<VibegameConfig, 'feishu' | 'storage'>,
	gameId: string,
	{
		cover,
		gallery,
		video,
	}: { cover: VibegameAttachment; gallery?: VibegameAttachment[]; video?: VibegameAttachment },
	existing?: ExistingVibegameMedia,
): Promise<{ coverUrl: string; gallery: { token: string; url: string }[]; videoUrl: string }> {
	if (!cover.token) throw new Error('封面附件缺失');
	if (video) {
		if (!/\.mp4$/i.test(video.name)) throw new Error('实机视频只接受 MP4');
		if (video.size !== undefined && video.size > MAX_VIDEO_BYTES) throw new Error('实机视频超过 50MB');
	}

	const coverUrl = existing?.coverToken === cover.token ? existing.coverUrl : '';
	const existingGallery = new Map(existing?.gallery.map((image) => [image.token, image.url]) ?? []);
	const missingGallery = (gallery ?? []).filter((image) => !existingGallery.has(image.token));
	const videoUrl = video && existing?.videoToken === video.token ? existing.videoUrl : '';
	const token =
		coverUrl && missingGallery.length === 0 && (!video || videoUrl)
			? ''
			: await getVibegameTenantToken(config.feishu);

	const storedCoverUrl = coverUrl || (await storeImage(config, gameId, token, cover, 'covers'));
	const storedGallery: { token: string; url: string }[] = [];
	for (const image of gallery ?? []) {
		storedGallery.push({
			token: image.token,
			url: existingGallery.get(image.token) ?? (await storeImage(config, gameId, token, image, 'gallery')),
		});
	}

	let storedVideoUrl = videoUrl;
	if (video && !storedVideoUrl) {
		const bytes = await downloadVibegameAttachment(config.feishu, token, gameId, video, MAX_VIDEO_BYTES);
		const key = mediaKey('videos', gameId, video.token, 'mp4');
		await putObject(config, key, new Uint8Array(bytes), 'video/mp4');
		storedVideoUrl = `${config.storage.publicBaseUrl}/${key}`;
	}

	return { coverUrl: storedCoverUrl, gallery: storedGallery, videoUrl: storedVideoUrl };
}

async function storeImage(
	config: Pick<VibegameConfig, 'feishu' | 'storage'>,
	gameId: string,
	token: string,
	image: VibegameAttachment,
	directory: 'covers' | 'gallery',
): Promise<string> {
	const source = await downloadVibegameAttachment(config.feishu, token, gameId, image, MAX_IMAGE_BYTES);
	const encoded = await toVibegameImage(source);
	const key = mediaKey(directory, gameId, image.token, 'webp');
	await putObject(config, key, new Uint8Array(encoded), 'image/webp');
	return `${config.storage.publicBaseUrl}/${key}`;
}

function mediaKey(
	directory: 'covers' | 'gallery' | 'videos',
	gameId: string,
	fileToken: string,
	extension: string,
): string {
	const digest = createHash('sha256').update(fileToken).digest('hex');
	return `vibegame/${directory}/${encodeURIComponent(gameId)}-${digest}.${extension}`;
}

export async function downloadVibegameAttachment(
	config: VibegameFeishuConfig,
	token: string,
	recordId: string,
	attachment: VibegameAttachment,
	maxBytes: number,
): Promise<Buffer> {
	const table = `/base/v3/bases/${encodeURIComponent(config.baseToken)}/tables/${encodeURIComponent(config.tableId)}`;
	const body = await callVibegameApi(`${table}/get_attachments`, {
		method: 'POST',
		headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
		body: JSON.stringify({ record_id_list: [recordId] }),
	});
	const extra = attachmentExtra(body['data'], recordId, attachment.token);
	if (!extra) throw new Error('飞书附件授权信息缺失');

	const url = new URL(`${API}/drive/v1/medias/${encodeURIComponent(attachment.token)}/download`);
	url.searchParams.set('extra', extra);
	const response = await fetch(url, {
		headers: { authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok || !response.body) throw new Error(`飞书附件下载失败（${response.status}）`);

	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > maxBytes) {
			await reader.cancel();
			throw new Error(`飞书附件超过 ${maxBytes} 字节`);
		}
		chunks.push(value);
	}
	return Buffer.concat(chunks);
}

function attachmentExtra(data: unknown, recordId: string, fileToken: string): string | null {
	if (!data || typeof data !== 'object') return null;
	const attachments = (data as Record<string, unknown>)['attachments'];
	if (!attachments || typeof attachments !== 'object') return null;
	const fields = (attachments as Record<string, unknown>)[recordId];
	if (!fields || typeof fields !== 'object') return null;
	for (const files of Object.values(fields)) {
		if (!Array.isArray(files)) continue;
		for (const file of files) {
			if (!file || typeof file !== 'object') continue;
			const entry = file as Record<string, unknown>;
			if (entry['file_token'] === fileToken && typeof entry['extra_info'] === 'string' && entry['extra_info']) {
				return entry['extra_info'];
			}
		}
	}
	return null;
}

async function putObject(
	config: Pick<VibegameConfig, 'feishu' | 'storage'>,
	key: string,
	body: Uint8Array<ArrayBuffer>,
	type: string,
): Promise<void> {
	const client = new AwsClient({
		accessKeyId: config.storage.accessKey,
		secretAccessKey: config.storage.secretKey,
		service: 's3',
		region: 'us-east-1',
	});
	const signed = await client.sign(`${config.storage.endpoint}/${config.storage.bucket}/${key}`, {
		method: 'PUT',
		headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' },
		body,
	});
	const response = await fetch(signed.url, {
		method: 'PUT',
		headers: signed.headers,
		body,
		redirect: 'error',
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) throw new Error(`对象存储写入失败（HTTP ${response.status}）`);
}
