import { create, insert, search } from '@orama/orama';
import { stopwords as englishStopwords } from '@orama/stopwords/english';
import { stopwords as mandarinStopwords } from '@orama/stopwords/mandarin';
import { createCaseInsensitiveMandarinTokenizer } from '../search/mandarin-tokenizer.ts';
import { resolveKnownBlogCategory } from './schema.ts';

const combinedStopwords = [...mandarinStopwords, ...englishStopwords];

export type BlogSearchCatalogEntry = {
	slug: string;
	title: string;
	description: string;
	url: string;
	category: string;
	categorySlug: string;
	tags?: readonly string[];
};

export type BlogSearchHit = {
	id: string;
	url: string;
	title: string;
	description: string;
	locale: string;
	category: string;
	categorySlug: string;
	score: number;
};

export type BlogSearchIndexDeps = {
	loadCatalog: () => Promise<{ version: string; posts: readonly BlogSearchCatalogEntry[] }>;
	onBuild?: (version: string) => void;
};

type BlogSearchSchema = {
	id: 'string';
	title: 'string';
	description: 'string';
	tags: 'string';
	url: 'string';
	category: 'string';
	categorySlug: 'string';
};

async function createBlogOramaDb(posts: readonly BlogSearchCatalogEntry[]) {
	const db = await create<BlogSearchSchema>({
		schema: {
			id: 'string',
			title: 'string',
			description: 'string',
			tags: 'string',
			url: 'string',
			category: 'string',
			categorySlug: 'string',
		},
		components: {
			tokenizer: createCaseInsensitiveMandarinTokenizer({
				language: 'mandarin',
				stopWords: combinedStopwords,
			}),
		},
	});

	for (const post of posts) {
		const normalizedUrl = post.url.startsWith('/') ? post.url : `/blog/${post.slug}`;
		const resolvedSlug = post.categorySlug || resolveKnownBlogCategory(post.category)?.slug || '';
		await insert(db, {
			id: normalizedUrl,
			title: post.title,
			description: post.description ?? '',
			tags: (post.tags ?? []).join(' '),
			url: normalizedUrl,
			category: post.category ?? '',
			categorySlug: resolvedSlug,
		});
	}

	return db;
}

type BuiltIndex = {
	version: string;
	db: Awaited<ReturnType<typeof createBlogOramaDb>>;
	posts: readonly BlogSearchCatalogEntry[];
};

export function createVersionedBlogSearchIndex(deps: BlogSearchIndexDeps) {
	let current: BuiltIndex | null = null;
	let inFlight: { id: number; version: string; promise: Promise<BuiltIndex> } | null = null;
	let nextBuildId = 0;

	async function ensureIndex(): Promise<BuiltIndex> {
		const { version, posts } = await deps.loadCatalog();
		if (current && current.version === version) {
			return current;
		}
		if (inFlight && inFlight.version === version) {
			return inFlight.promise;
		}

		const buildId = ++nextBuildId;
		const buildPromise = (async (): Promise<BuiltIndex> => {
			const db = await createBlogOramaDb(posts);
			deps.onBuild?.(version);
			const built: BuiltIndex = { version, db, posts };
			if (inFlight?.id === buildId) {
				current = built;
			}
			return built;
		})();

		inFlight = { id: buildId, version, promise: buildPromise };
		try {
			return await buildPromise;
		} finally {
			if (inFlight?.id === buildId) {
				inFlight = null;
			}
		}
	}

	return {
		async search(params: {
			query: string;
			locale: string;
			category?: string | null;
			limit?: number;
		}): Promise<BlogSearchHit[]> {
			const term = params.query.trim();
			if (!term) return [];

			const { db } = await ensureIndex();
			const where: Record<string, string> = {};
			const rawCategory = params.category?.trim();
			if (rawCategory) {
				const known = resolveKnownBlogCategory(rawCategory);
				where['categorySlug'] = known ? known.slug : rawCategory.toLowerCase();
			}

			const results = await search(db, {
				term,
				properties: ['title', 'description', 'tags'],
				threshold: 0,
				limit: params.limit ?? 20,
				boost: {
					title: 2,
					tags: 1.5,
					description: 1,
				},
				...(Object.keys(where).length > 0 ? { where } : {}),
			});

			return results.hits.map((hit) => ({
				id: hit.document.id,
				url: hit.document.url,
				title: hit.document.title,
				description: hit.document.description,
				locale: params.locale,
				category: hit.document.category,
				categorySlug: hit.document.categorySlug,
				score: hit.score,
			}));
		},

		async debugSnapshot(): Promise<{ version: string; posts: readonly BlogSearchCatalogEntry[] }> {
			const built = await ensureIndex();
			return { version: built.version, posts: built.posts };
		},
	};
}
