#!/usr/bin/env tsx

import { writeFile } from 'node:fs/promises';

const FENCE = '```';

function readRequiredEnv(name: string) {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`);
	}

	return value;
}

async function main() {
	const outputPath = process.argv[2] ?? 'pr-body.md';
	const matchedAppstoreCount = readRequiredEnv('MATCHED_APPSTORE_COUNT');
	const matchedAppstoreFiles = readRequiredEnv('MATCHED_APPSTORE_FILES');
	const otherChangedCount = readRequiredEnv('OTHER_CHANGED_COUNT');
	const otherChangedFiles = readRequiredEnv('OTHER_CHANGED_FILES');

	const body = [
		'## Summary',
		'- sync template-derived appstore content',
		'- apply biome formatting to generated files',
		'',
		'## Appstore Changes',
		`- matched files: ${matchedAppstoreCount}`,
		'',
		`${FENCE}text`,
		matchedAppstoreFiles,
		FENCE,
		'',
		'## Other Changes Included',
		`- matched files: ${otherChangedCount}`,
		'',
		`${FENCE}text`,
		otherChangedFiles,
		FENCE,
		'',
	].join('\n');

	await writeFile(outputPath, body, { encoding: 'utf8' });
	console.log(`Wrote PR body to ${outputPath}`);
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exit(1);
});
