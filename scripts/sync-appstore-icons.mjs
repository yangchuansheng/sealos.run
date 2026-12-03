#!/usr/bin/env node

import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(scriptPath), '..');

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const OG_BACKGROUND = { r: 250, g: 250, b: 250, alpha: 1 };

async function writeGitignore(targetDir) {
	await writeFile(path.join(targetDir, '.gitignore'), '*\n!.gitignore\n', {
		encoding: 'utf8',
	});
}

async function countFiles(targetDir) {
	let count = 0;
	const entries = await readdir(targetDir, { withFileTypes: true });

	for (const entry of entries) {
		const entryPath = path.join(targetDir, entry.name);
		if (entry.isDirectory()) {
			count += await countFiles(entryPath);
			continue;
		}

		if (entry.isFile() && entry.name !== '.gitignore') {
			count += 1;
		}
	}

	return count;
}

async function hasLocalAppstoreIconReferences(targetDir) {
	let entries;
	try {
		entries = await readdir(targetDir, { withFileTypes: true });
	} catch (error) {
		if (error?.code === 'ENOENT') {
			return false;
		}

		throw error;
	}

	for (const entry of entries) {
		const entryPath = path.join(targetDir, entry.name);
		if (entry.isDirectory()) {
			if (await hasLocalAppstoreIconReferences(entryPath)) {
				return true;
			}
			continue;
		}

		if (!entry.isFile() || !/\.mdx?$/i.test(entry.name)) {
			continue;
		}

		const content = await readFile(entryPath, { encoding: 'utf8' });
		if (content.includes('/appstore/icons/')) {
			return true;
		}
	}

	return false;
}

async function pruneStaleEntries(sourceDir, targetDir, isRoot = true) {
	const [sourceEntries, targetEntries] = await Promise.all([
		readdir(sourceDir, { withFileTypes: true }),
		readdir(targetDir, { withFileTypes: true }),
	]);
	const sourceMap = new Map(sourceEntries.map((entry) => [entry.name, entry]));

	for (const targetEntry of targetEntries) {
		if (isRoot && targetEntry.name === '.gitignore') {
			continue;
		}
		const sourceEntry = sourceMap.get(targetEntry.name);
		const targetPath = path.join(targetDir, targetEntry.name);
		if (!sourceEntry) {
			await rm(targetPath, { force: true, recursive: true });
			continue;
		}
		if (targetEntry.isDirectory() && sourceEntry.isDirectory()) {
			await pruneStaleEntries(path.join(sourceDir, sourceEntry.name), targetPath, false);
		}
	}
}

async function syncDirectoryInPlace(sourceDir, targetDir) {
	await mkdir(targetDir, { recursive: true });
	await cp(sourceDir, targetDir, { force: true, recursive: true });
	await pruneStaleEntries(sourceDir, targetDir);
	await writeGitignore(targetDir);
}

async function syncOptionalDirectory(sourceDir, targetDir) {
	let sourceStats;
	try {
		sourceStats = await stat(sourceDir);
	} catch (error) {
		if (error?.code === 'ENOENT') {
			await rm(targetDir, { force: true, recursive: true });
			return 0;
		}
		throw error;
	}

	if (!sourceStats.isDirectory()) {
		throw new Error(`appstore directory source is not a directory: ${sourceDir}`);
	}

	await syncDirectoryInPlace(sourceDir, targetDir);
	return countFiles(targetDir);
}

async function syncOgImages(screenshotsDir, ogTargetDir) {
	let entries;
	try {
		entries = await readdir(screenshotsDir, { withFileTypes: true });
	} catch (error) {
		if (error?.code === 'ENOENT') {
			await rm(ogTargetDir, { force: true, recursive: true });
			return 0;
		}
		throw error;
	}

	const screenshotFiles = entries.filter((entry) => entry.isFile() && /\.(?:png|jpe?g|webp|gif)$/i.test(entry.name));

	await mkdir(ogTargetDir, { recursive: true });
	const expectedOgNames = new Set(
		screenshotFiles.map((entry) => `${path.basename(entry.name, path.extname(entry.name))}.jpg`),
	);

	const existingOgEntries = await readdir(ogTargetDir, { withFileTypes: true });
	for (const existing of existingOgEntries) {
		if (existing.name === '.gitignore') {
			continue;
		}
		if (!expectedOgNames.has(existing.name)) {
			await rm(path.join(ogTargetDir, existing.name), { force: true, recursive: true });
		}
	}

	await Promise.all(
		screenshotFiles.map(async (entry) => {
			const slug = path.basename(entry.name, path.extname(entry.name));
			const sourcePath = path.join(screenshotsDir, entry.name);
			const destPath = path.join(ogTargetDir, `${slug}.jpg`);

			const [sourceStat, destStat] = await Promise.all([stat(sourcePath), stat(destPath).catch(() => null)]);
			if (destStat && destStat.mtimeMs >= sourceStat.mtimeMs) {
				return;
			}

			await sharp(sourcePath)
				.resize(OG_WIDTH, OG_HEIGHT, {
					fit: 'contain',
					background: OG_BACKGROUND,
				})
				.flatten({ background: { r: 250, g: 250, b: 250 } })
				.jpeg({ quality: 82 })
				.toFile(destPath);
		}),
	);

	await writeGitignore(ogTargetDir);
	return expectedOgNames.size;
}

export async function syncAppstoreAssets({
	contentRoot = path.join(repoRoot, 'content'),
	publicRoot = path.join(repoRoot, 'public'),
} = {}) {
	const sourceDir = path.join(contentRoot, 'appstore/icons');
	const targetDir = path.join(publicRoot, 'appstore/icons');

	try {
		const sourceStats = await stat(sourceDir);
		if (!sourceStats.isDirectory()) {
			throw new Error(`appstore icons source is not a directory: ${sourceDir}`);
		}
	} catch (error) {
		if (error?.code === 'ENOENT') {
			const hasLocalReferences = await hasLocalAppstoreIconReferences(path.join(contentRoot, 'appstore'));
			if (!hasLocalReferences) {
				return {
					sourceDir,
					targetDir,
					copiedCount: 0,
					screenshotsCount: 0,
					assetsCount: 0,
					ogCount: 0,
					skipped: true,
					reason: 'no local appstore icon references found',
				};
			}

			throw new Error(`appstore icons source does not exist: ${sourceDir}`, {
				cause: error,
			});
		}

		throw error;
	}

	await syncDirectoryInPlace(sourceDir, targetDir);

	const screenshotsSourceDir = path.join(contentRoot, 'appstore/screenshots');
	const screenshotsTargetDir = path.join(publicRoot, 'appstore/screenshots');
	const assetsSourceDir = path.join(contentRoot, 'appstore/assets');
	const assetsTargetDir = path.join(publicRoot, 'appstore/assets');
	const ogTargetDir = path.join(publicRoot, 'appstore/og');

	const [copiedCount, screenshotsCount, assetsCount, ogCount] = await Promise.all([
		countFiles(targetDir),
		syncOptionalDirectory(screenshotsSourceDir, screenshotsTargetDir),
		syncOptionalDirectory(assetsSourceDir, assetsTargetDir),
		syncOgImages(screenshotsSourceDir, ogTargetDir),
	]);

	return {
		sourceDir,
		targetDir,
		copiedCount,
		screenshotsCount,
		assetsCount,
		ogCount,
	};
}

export const syncAppstoreIcons = syncAppstoreAssets;

if (process.argv[1] === scriptPath) {
	syncAppstoreAssets()
		.then(({ copiedCount, screenshotsCount, assetsCount, ogCount, reason, skipped, sourceDir, targetDir }) => {
			if (skipped) {
				console.log(`skipped appstore asset sync: ${reason}`);
				return;
			}

			console.log(
				`synced ${copiedCount} icons (${sourceDir} -> ${targetDir}), ${screenshotsCount} screenshots, ${assetsCount} README assets, ${ogCount} OG images`,
			);
		})
		.catch((error) => {
			console.error(error instanceof Error ? error.message : String(error));
			process.exit(1);
		});
}
