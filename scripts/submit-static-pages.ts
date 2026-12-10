#!/usr/bin/env tsx

import { existsSync, realpathSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isValidIndexNowKey } from '../libs/seo/indexnow.ts';
import {
	extractSitemapLocUrls,
	notifySearchEnginesForUrls,
	type SearchPushEnv,
	type SearchPushOptions,
	type SearchPushReport,
} from '../libs/seo/search-push.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
export const DEFAULT_STATIC_SITEMAP_PATH = path.join(REPO_ROOT, 'public/sitemap-pages.xml');

export type StaticPagesPushCliArgs = {
	sitemapPath: string;
	dryRun: boolean;
	limit?: number;
	baiduLimit?: number;
	bingLimit?: number;
};

function parsePositiveIntegerFlag(raw: string | undefined, label: string): number {
	if (!raw || !/^\d+$/u.test(raw.trim())) {
		throw new Error(`${label} must be a positive integer, received: ${String(raw)}`);
	}
	const value = Number.parseInt(raw.trim(), 10);
	if (!Number.isSafeInteger(value) || value <= 0) {
		throw new Error(`${label} must be a positive integer, received: ${String(raw)}`);
	}
	return value;
}

function parseOptionalEnvLimit(raw: string | undefined, label: string): number | undefined {
	if (raw === undefined || raw.trim() === '') {
		return undefined;
	}
	return parsePositiveIntegerFlag(raw, label);
}

export function parseStaticPagesPushArgs(
	argv: ReadonlyArray<string>,
	env: SearchPushEnv = process.env,
): StaticPagesPushCliArgs {
	let sitemapPath = DEFAULT_STATIC_SITEMAP_PATH;
	let dryRun = false;
	let limit: number | undefined;
	let baiduLimit: number | undefined;
	let bingLimit: number | undefined;

	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === '--dry-run') {
			dryRun = true;
			continue;
		}
		if (arg === '--sitemap') {
			const next = argv[++i];
			if (!next) {
				throw new Error('--sitemap requires a file path');
			}
			sitemapPath = path.resolve(next);
			continue;
		}
		if (arg === '--limit') {
			limit = parsePositiveIntegerFlag(argv[++i], '--limit');
			continue;
		}
		if (arg === '--baidu-limit') {
			baiduLimit = parsePositiveIntegerFlag(argv[++i], '--baidu-limit');
			continue;
		}
		if (arg === '--bing-limit') {
			bingLimit = parsePositiveIntegerFlag(argv[++i], '--bing-limit');
			continue;
		}
		throw new Error(`Unknown argument: ${arg}`);
	}

	return {
		sitemapPath,
		dryRun,
		limit,
		baiduLimit: baiduLimit ?? parseOptionalEnvLimit(env['BAIDU_SUBMIT_LIMIT'], 'BAIDU_SUBMIT_LIMIT'),
		bingLimit: bingLimit ?? parseOptionalEnvLimit(env['BING_SUBMIT_LIMIT'], 'BING_SUBMIT_LIMIT'),
	};
}

export type StaticPagesPushSummary = {
	sitemapPath: string;
	totalSitemapUrls: number;
	selectedUrls: number;
	dryRun: boolean;
	configuredChannels: {
		indexNow: boolean;
		bingWebmaster: boolean;
		baidu: boolean;
	};
	report?: Omit<SearchPushReport, 'urls'>;
};

export async function submitStaticSitemapPages(input: {
	sitemapPath?: string;
	dryRun?: boolean;
	limit?: number;
	baiduLimit?: number;
	bingLimit?: number;
	env?: SearchPushEnv;
	fetchImpl?: typeof fetch;
}): Promise<StaticPagesPushSummary> {
	const sitemapPath = input.sitemapPath ?? DEFAULT_STATIC_SITEMAP_PATH;
	const env = input.env ?? process.env;
	const fetchImpl = input.fetchImpl ?? fetch;

	let xml: string;
	try {
		xml = await fs.readFile(sitemapPath, 'utf8');
	} catch (error) {
		const code = (error as NodeJS.ErrnoException)?.code;
		if (code === 'ENOENT') {
			throw new Error(
				`Static sitemap file not found at ${sitemapPath}. Run "pnpm generate:sitemap-pages" first.`,
			);
		}
		throw error;
	}

	const allUrls = extractSitemapLocUrls(xml);
	if (allUrls.length === 0) {
		throw new Error(`No canonical site URLs found in ${sitemapPath}`);
	}

	const selectedUrls = input.limit !== undefined ? allUrls.slice(0, input.limit) : allUrls;
	const indexNowKey = env['INDEXNOW_KEY']?.trim();
	const configuredChannels = {
		indexNow: Boolean(indexNowKey && isValidIndexNowKey(indexNowKey)),
		bingWebmaster: Boolean(env['BING_WEBMASTER_API_KEY']?.trim()),
		baidu: Boolean(env['BAIDU_PUSH_TOKEN']?.trim()),
	};

	if (input.dryRun) {
		return {
			sitemapPath,
			totalSitemapUrls: allUrls.length,
			selectedUrls: selectedUrls.length,
			dryRun: true,
			configuredChannels,
		};
	}

	const options: SearchPushOptions = {
		...(input.baiduLimit !== undefined ? { baiduMaxUrls: input.baiduLimit } : {}),
		...(input.bingLimit !== undefined ? { bingWebmasterMaxUrls: input.bingLimit } : {}),
	};
	const report = await notifySearchEnginesForUrls(selectedUrls, env, fetchImpl, options);
	return {
		sitemapPath,
		totalSitemapUrls: allUrls.length,
		selectedUrls: selectedUrls.length,
		dryRun: false,
		configuredChannels,
		report: {
			indexNow: report.indexNow,
			bingWebmaster: report.bingWebmaster,
			baidu: report.baidu,
		},
	};
}

function isDirectExecution(moduleUrl: string, entryPath: string | undefined): boolean {
	if (!entryPath) return false;
	const modulePath = fileURLToPath(moduleUrl);
	if (existsSync(entryPath)) {
		return realpathSync(modulePath) === realpathSync(entryPath);
	}
	return moduleUrl === pathToFileURL(path.resolve(entryPath)).href;
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
	Promise.resolve()
		.then(() => submitStaticSitemapPages(parseStaticPagesPushArgs(process.argv.slice(2))))
		.then((summary) => {
			console.log(JSON.stringify(summary, null, 2));
			if (!summary.dryRun && summary.report) {
				const statuses = [
					summary.report.indexNow.status,
					summary.report.bingWebmaster.status,
					summary.report.baidu.status,
				];
				const hasFailure = statuses.includes('failed');
				const allSkipped = statuses.every((status) => status === 'skipped');
				if (hasFailure || allSkipped) {
					process.exitCode = 1;
				}
			}
		})
		.catch((error) => {
			console.error(error instanceof Error ? error.message : String(error));
			process.exitCode = 1;
		});
}
