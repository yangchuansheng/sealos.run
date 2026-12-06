import { defaultBlogCatalogReader } from './catalog.ts';
import { readExistingCatalog } from './storage.ts';

/**
 * Checks whether a blog slug is currently published in S3 catalog.json.
 * Uses the 30s ETag-cached singleton reader in production; accepts custom env/fetch overrides for tests.
 */
export async function isPublishedBlogSlug(
	slug: string,
	env?: Record<string, string | undefined>,
	fetchImpl?: typeof fetch,
): Promise<boolean> {
	if (!env && !fetchImpl) {
		const { catalog } = await defaultBlogCatalogReader.getCatalog();
		return catalog.posts.some((post) => post.slug === slug);
	}
	const targetEnv = env ?? process.env;
	const publicBaseUrl = targetEnv['BLOG_S3_PUBLIC_BASE_URL']?.trim().replace(/\/+$/, '');
	if (!publicBaseUrl) {
		throw new Error('BLOG_S3_PUBLIC_BASE_URL is not configured');
	}
	const catalog = await readExistingCatalog({ publicBaseUrl }, fetchImpl ?? fetch);
	if (!catalog) return false;
	return catalog.posts.some((post) => post.slug === slug);
}
