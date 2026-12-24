import { rehypeCodeDefaultOptions, remarkNpm } from 'fumadocs-core/mdx-plugins';
import { pageSchema } from 'fumadocs-core/source/schema';
import { applyMdxPreset, defineCollections, defineConfig, defineDocs } from 'fumadocs-mdx/config';
import lastModified from 'fumadocs-mdx/plugins/last-modified';
import { z } from 'zod';

const aiproxyModelTypeSchema = z.enum([
	'unknown',
	'chat-completion',
	'text-completion',
	'embedding',
	'moderation',
	'image-generation',
	'text-edit',
	'text-to-speech',
	'speech-to-text',
	'audio-translation',
	'rerank',
	'pdf-parse',
]);

const aiproxyCapabilitySchema = z.enum(['tool_choice', 'vision', 'coder']);

const blogFaqSchema = z.object({
	question: z.string(),
	answer: z.string(),
});

export const docs = defineDocs({
	dir: 'content/docs',
	docs: {
		schema: pageSchema.extend({
			seoTitle: z.string().optional(),
			seoDescription: z.string().optional(),
		}),
	},
});

export const blog = defineDocs({
	dir: 'content/blog',
	docs: {
		schema: pageSchema
			.extend({
				date: z
					.union([z.string(), z.date()])
					.transform((value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value))
					.optional(),
				author: z.string().optional(),
				category: z.string().optional(),
				tags: z.array(z.string()).optional(),
				readingTime: z.coerce.number().int().nonnegative().optional(),
				views: z.coerce.number().int().nonnegative().optional(),
				thumbnail: z.string().optional(),
				featured: z.boolean().optional(),
				faqs: z.array(blogFaqSchema).optional(),
			})
			.loose(),
	},
});

const appstoreInputSchema = z.object({
	key: z.string(),
	description: z.string().default(''),
	type: z.string(),
	default: z.string().optional(),
	required: z.boolean().optional(),
	options: z.array(z.string()).optional(),
});

export const appstore = defineDocs({
	dir: 'content/appstore',
	docs: {
		mdxOptions: applyMdxPreset({
			rehypeCodeOptions: {
				...rehypeCodeDefaultOptions,
				fallbackLanguage: 'plaintext',
			},
			remarkImageOptions: {
				external: false,
				useImport: false,
			},
		}),
		schema: pageSchema.extend({
			category: z.string().min(1),
			templateName: z.string().min(1),
			originalTitle: z.string().optional(),
			github: z.url().optional(),
			website: z.url().optional(),
			youtube: z.url().optional(),
			starsText: z.string().optional(),
			versionText: z.string().optional(),
			trendDeltaText: z.string().optional(),
			thumbnail: z.string().optional(),
			screenshot: z.string().optional(),
			updatedAt: z
				.union([z.string(), z.date()])
				.transform((value) => (value instanceof Date ? value.toISOString() : value))
				.optional(),
			inputs: z.array(appstoreInputSchema).optional(),
			rank: z.coerce.number().int().min(1).max(5).optional(),
		}),
	},
});

export const aiproxyModels = defineCollections({
	type: 'meta',
	dir: 'content/aiproxy-models',
	schema: z.object({
		name: z.string(),
		ownerKey: z.string(),
		type: aiproxyModelTypeSchema,
		contextSize: z.coerce.number().int().positive().optional(),
		maxOutputTokens: z.coerce.number().int().positive().optional(),
		maxInputTokens: z.coerce.number().int().positive().optional(),
		rpm: z.coerce.number().int().nonnegative(),
		inputPrice: z.coerce.number().nonnegative(),
		outputPrice: z.coerce.number().nonnegative(),
		capabilities: z.array(aiproxyCapabilitySchema).default([]),
	}),
});

const githubUserSchema = z.looseObject({
	login: z.string(),
	id: z.coerce.number().int().nonnegative(),
	node_id: z.string().optional(),
	avatar_url: z.url().optional(),
	html_url: z.url().optional(),
	type: z.string().optional(),
	site_admin: z.boolean().optional(),
});

const githubLicenseSchema = z.looseObject({
	key: z.string().optional(),
	name: z.string().optional(),
	spdx_id: z.string().nullable().optional(),
	url: z.url().nullable().optional(),
	node_id: z.string().optional(),
});

const githubRepositorySchema = z.looseObject({
	id: z.coerce.number().int().nonnegative(),
	node_id: z.string(),
	name: z.string(),
	full_name: z.string(),
	requested_repo: z.string().optional(),
	private: z.boolean(),
	owner: githubUserSchema,
	html_url: z.url(),
	description: z.string().nullable().optional(),
	fork: z.boolean().optional(),
	url: z.string().optional(),
	homepage: z.string().nullable().optional(),
	language: z.string().nullable().optional(),
	topics: z.array(z.string()).optional(),
	visibility: z.string().optional(),
	default_branch: z.string().optional(),
	archived: z.boolean().optional(),
	disabled: z.boolean().optional(),
	open_issues_count: z.coerce.number().int().nonnegative().optional(),
	stargazers_count: z.coerce.number().int().nonnegative().optional(),
	watchers_count: z.coerce.number().int().nonnegative().optional(),
	subscribers_count: z.coerce.number().int().nonnegative().optional(),
	forks_count: z.coerce.number().int().nonnegative().optional(),
	network_count: z.coerce.number().int().nonnegative().optional(),
	size: z.coerce.number().int().nonnegative().optional(),
	has_issues: z.boolean().optional(),
	has_projects: z.boolean().optional(),
	has_discussions: z.boolean().optional(),
	has_wiki: z.boolean().optional(),
	has_pages: z.boolean().optional(),
	has_downloads: z.boolean().optional(),
	pushed_at: z.iso.datetime().optional(),
	updated_at: z.iso.datetime().optional(),
	created_at: z.iso.datetime().optional(),
	license: githubLicenseSchema.nullable().optional(),
});

export const githubMetadata = defineCollections({
	type: 'meta',
	dir: 'content/github-metadata',
	schema: githubRepositorySchema,
});

export default defineConfig({
	plugins: [lastModified()],
	mdxOptions: {
		remarkPlugins: [remarkNpm],
	},
});
