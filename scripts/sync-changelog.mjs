#!/usr/bin/env node
/**
 * Sync formal Sealos releases from `sealox/sealox-releases` into
 * `libs/changelog/releases-snapshot.ts`.
 *
 * Usage:
 *   node scripts/sync-changelog.mjs
 *   node scripts/sync-changelog.mjs --input /tmp/sealox-releases-raw.json
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = path.join(repoRoot, 'libs/changelog/releases-snapshot.ts');

const inputFlagIndex = process.argv.indexOf('--input');
const inputFile = inputFlagIndex >= 0 ? process.argv[inputFlagIndex + 1] : undefined;

const rawJson = inputFile
	? fs.readFileSync(inputFile, 'utf8')
	: execFileSync('gh', ['api', 'repos/sealox/sealox-releases/releases?per_page=100'], {
			encoding: 'utf8',
			maxBuffer: 20 * 1024 * 1024,
		});

const releases = JSON.parse(rawJson);
if (!Array.isArray(releases)) {
	throw new Error('Expected GitHub releases API array');
}

function normalizeLegacyDesktopWording(markdown) {
	return markdown
		.replace(/安装身份统一为\s*Sealos\s+Desktop/g, '安装身份统一为 Sealos')
		.replace(/统计\s+Desktop\s+新用户/g, '统计新用户');
}

function toCstDate(isoString) {
	const ts = Date.parse(isoString);
	if (Number.isNaN(ts)) return '';
	// Format in Asia/Shanghai (+08:00) so Beijing release dates match OSS manifests.
	const cst = new Date(ts + 8 * 60 * 60 * 1000);
	return cst.toISOString().slice(0, 10);
}

const entries = releases
	.filter((r) => !r.draft && !r.prerelease && typeof r.tag_name === 'string' && typeof r.body === 'string')
	.filter((r) => /^#{2,3}\s+/m.test(r.body))
	.map((r) => {
		const version = r.tag_name.replace(/^v/i, '').trim();
		return {
			version,
			tag: `v${version}`,
			publishedAt: toCstDate(r.published_at || r.created_at || ''),
			markdown: normalizeLegacyDesktopWording(r.body.replace(/\r\n/g, '\n').trim()),
		};
	})
	.filter((entry) => entry.version && entry.publishedAt);

const fileContent = `// Generated from official sealox/sealox-releases formal releases via \`node scripts/sync-changelog.mjs\`.
// Runtime SSR merges live Hangzhou OSS \`latest-release-notes.md\` and incremental patch notes on top of this archive.

export interface ChangelogReleaseSnapshot {
	version: string;
	tag: string;
	publishedAt: string;
	markdown: string;
}

export const CHANGELOG_RELEASES_SNAPSHOT: readonly ChangelogReleaseSnapshot[] = ${JSON.stringify(entries, null, '\t')} as const;
`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, fileContent, 'utf8');
console.log(`Wrote ${entries.length} formal releases to ${path.relative(repoRoot, outputPath)}`);
