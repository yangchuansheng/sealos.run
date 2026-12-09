import path from 'node:path';
import { routing } from '../libs/i18n/routing.ts';
import { writeStaticSitemapXml } from '../libs/seo/static-sitemap-builder.ts';

async function main() {
	const repoRoot = path.resolve(import.meta.dirname, '..');
	const { outputPath, urlCount } = await writeStaticSitemapXml({
		repoRoot,
		defaultLocale: routing.defaultLocale,
		locales: routing.locales,
	});
	console.log(`generated ${path.relative(repoRoot, outputPath)} (${urlCount} URLs)`);
}

main().catch((error) => {
	console.error('[generate-sitemap-pages] failed:', error);
	process.exitCode = 1;
});
