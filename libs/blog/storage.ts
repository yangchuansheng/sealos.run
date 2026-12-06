import { createHash } from 'node:crypto';
import { AwsClient } from 'aws4fetch';
import sharp from 'sharp';
import { type BlogCatalog, type BlogPostSnapshot, blogCatalogSchema, blogPostSnapshotSchema } from './schema.ts';

export const BLOG_CATALOG_KEY = 'blog/catalog.json';
export const BLOG_POST_KEY = (slug: string) => `blog/posts/${encodeURIComponent(slug)}.json`;

export type BlogStorageConfig = {
	endpoint: string;
	bucket: string;
	accessKey: string;
	secretKey: string;
	publicBaseUrl: string;
};

const STORAGE_ENV_KEYS = [
	'BLOG_S3_ENDPOINT',
	'BLOG_S3_BUCKET',
	'BLOG_S3_ACCESS_KEY',
	'BLOG_S3_SECRET_KEY',
	'BLOG_S3_PUBLIC_BASE_URL',
] as const;

export function readBlogStorageConfig(
	env: Record<string, string | undefined> = process.env,
): BlogStorageConfig | { missing: string[] } {
	const missing = STORAGE_ENV_KEYS.filter((key) => !env[key]?.trim());
	if (missing.length > 0) {
		return { missing: [...missing] };
	}
	return {
		endpoint: env['BLOG_S3_ENDPOINT']!.trim().replace(/\/+$/, ''),
		bucket: env['BLOG_S3_BUCKET']!.trim(),
		accessKey: env['BLOG_S3_ACCESS_KEY']!.trim(),
		secretKey: env['BLOG_S3_SECRET_KEY']!.trim(),
		publicBaseUrl: env['BLOG_S3_PUBLIC_BASE_URL']!.trim().replace(/\/+$/, ''),
	};
}

export function blogImageObjectKey(fileToken: string, ext: 'png' | 'jpg' | 'webp'): string {
	const digest = createHash('sha256').update(fileToken).digest('hex');
	return `blog/images/${digest}.${ext}`;
}

/**
 * HEAD-check a previously published image URL so cached-snapshot reuse can detect out-of-band
 * deletions (lifecycle rules, bucket cleanup) or CDN base changes and fall back to re-upload
 * instead of republishing dead URLs forever.
 */
export async function blogImageExists(
	config: BlogStorageConfig,
	url: string,
	fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
	const base = config.publicBaseUrl;
	if (!url.startsWith(`${base}/`)) return false;
	const key = url.slice(base.length + 1);
	if (!key.startsWith('blog/images/')) return false;
	return headObject(config, key, fetchImpl);
}

function createS3Client(config: BlogStorageConfig): AwsClient {
	return new AwsClient({
		accessKeyId: config.accessKey,
		secretAccessKey: config.secretKey,
		service: 's3',
		region: 'us-east-1',
	});
}

async function headObject(config: BlogStorageConfig, key: string, fetchImpl: typeof fetch): Promise<boolean> {
	const client = createS3Client(config);
	const signed = await client.sign(`${config.endpoint}/${config.bucket}/${key}`, {
		method: 'HEAD',
	});
	const response = await fetchImpl(signed.url, {
		method: 'HEAD',
		headers: signed.headers,
		cache: 'no-store',
		redirect: 'error',
		signal: AbortSignal.timeout(15_000),
	});
	if (response.status === 200) return true;
	if (response.status === 404) return false;
	throw new Error(`对象存储检查失败（${key}, HTTP ${response.status}）`);
}

async function putObject(
	config: BlogStorageConfig,
	key: string,
	body: Uint8Array<ArrayBuffer>,
	contentType: string,
	cacheControl: string,
	fetchImpl: typeof fetch,
): Promise<void> {
	const client = createS3Client(config);
	const signed = await client.sign(`${config.endpoint}/${config.bucket}/${key}`, {
		method: 'PUT',
		headers: { 'content-type': contentType, 'cache-control': cacheControl },
		body,
	});
	const response = await fetchImpl(signed.url, {
		method: 'PUT',
		headers: signed.headers,
		body,
		cache: 'no-store',
		redirect: 'error',
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) {
		throw new Error(`对象存储写入失败（${key}, HTTP ${response.status}）`);
	}
}

export async function ensureBlogImageUploaded(
	config: BlogStorageConfig,
	params: { fileToken: string; buffer: Buffer; contentType: string; isCover?: boolean },
	fetchImpl: typeof fetch = fetch,
): Promise<{ url: string; width: number; height: number }> {
	const lowerType = params.contentType.toLowerCase();
	if (lowerType.includes('svg')) {
		throw new Error(
			params.isCover ? '封面图不支持 SVG，请使用 PNG/JPEG/WebP 位图' : '正文图片不支持 SVG，请使用位图格式',
		);
	}
	const metadata = await sharp(params.buffer).metadata();
	if (metadata.format === 'svg') {
		throw new Error(
			params.isCover ? '封面图不支持 SVG，请使用 PNG/JPEG/WebP 位图' : '正文图片不支持 SVG，请使用位图格式',
		);
	}

	const needsRotate = typeof metadata.orientation === 'number' && metadata.orientation > 1;
	let ext: 'png' | 'jpg' | 'webp';
	let uploadType: string;
	let uploadBuffer: Buffer;
	if (metadata.format === 'png') {
		ext = 'png';
		uploadType = 'image/png';
		uploadBuffer = needsRotate ? await sharp(params.buffer).rotate().png().toBuffer() : params.buffer;
	} else if (metadata.format === 'jpeg') {
		ext = 'jpg';
		uploadType = 'image/jpeg';
		uploadBuffer = needsRotate ? await sharp(params.buffer).rotate().jpeg().toBuffer() : params.buffer;
	} else if (metadata.format === 'webp') {
		ext = 'webp';
		uploadType = 'image/webp';
		uploadBuffer = needsRotate ? await sharp(params.buffer).rotate().webp().toBuffer() : params.buffer;
	} else {
		ext = 'png';
		uploadType = 'image/png';
		uploadBuffer = await sharp(params.buffer).rotate().png().toBuffer();
	}

	const finalMeta = uploadBuffer === params.buffer ? metadata : await sharp(uploadBuffer).metadata();
	const width = finalMeta.width;
	const height = finalMeta.height;
	if (!width || !height || width < 1 || height < 1) {
		throw new Error(`无法读取图片尺寸（token=${params.fileToken}）`);
	}

	const key = blogImageObjectKey(params.fileToken, ext);
	const exists = await headObject(config, key, fetchImpl);
	if (!exists) {
		await putObject(
			config,
			key,
			new Uint8Array(uploadBuffer),
			uploadType,
			'public, max-age=31536000, immutable',
			fetchImpl,
		);
	}
	return {
		url: `${config.publicBaseUrl}/${key}`,
		width,
		height,
	};
}

export async function readExistingCatalog(
	config: Pick<BlogStorageConfig, 'publicBaseUrl'>,
	fetchImpl: typeof fetch = fetch,
): Promise<BlogCatalog | null> {
	const response = await fetchImpl(`${config.publicBaseUrl}/${BLOG_CATALOG_KEY}`, {
		method: 'GET',
		cache: 'no-store',
		redirect: 'error',
		signal: AbortSignal.timeout(10_000),
	});
	if (response.status === 404) return null;
	if (!response.ok) {
		throw new Error(`博客目录读取失败（HTTP ${response.status}）`);
	}
	const parsed = blogCatalogSchema.safeParse(await response.json());
	if (!parsed.success) {
		throw new Error(`博客目录 JSON 格式非法：${parsed.error.message}`);
	}
	return parsed.data;
}

export async function readExistingPostSnapshot(
	config: Pick<BlogStorageConfig, 'publicBaseUrl'>,
	slug: string,
	fetchImpl: typeof fetch = fetch,
): Promise<BlogPostSnapshot | null> {
	const response = await fetchImpl(`${config.publicBaseUrl}/${BLOG_POST_KEY(slug)}`, {
		method: 'GET',
		cache: 'no-store',
		redirect: 'error',
		signal: AbortSignal.timeout(10_000),
	});
	if (response.status === 404) return null;
	if (!response.ok) {
		throw new Error(`博客文章快照读取失败（${slug}, HTTP ${response.status}）`);
	}
	const parsed = blogPostSnapshotSchema.safeParse(await response.json());
	if (!parsed.success) {
		throw new Error(`博客文章快照格式非法（${slug}）：${parsed.error.message}`);
	}
	return parsed.data;
}

export async function publishBlogPostSnapshot(
	config: BlogStorageConfig,
	snapshot: BlogPostSnapshot,
	fetchImpl: typeof fetch = fetch,
): Promise<void> {
	const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
	await putObject(
		config,
		BLOG_POST_KEY(snapshot.slug),
		bytes,
		'application/json; charset=utf-8',
		'no-store',
		fetchImpl,
	);
}

export async function publishBlogCatalog(
	config: BlogStorageConfig,
	catalog: BlogCatalog,
	fetchImpl: typeof fetch = fetch,
): Promise<void> {
	const bytes = new TextEncoder().encode(JSON.stringify(catalog));
	await putObject(config, BLOG_CATALOG_KEY, bytes, 'application/json; charset=utf-8', 'no-store', fetchImpl);
}
