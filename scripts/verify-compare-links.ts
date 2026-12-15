import { COMPARE_PAGES } from '../libs/compare/registry.ts';
import { SITE_URL } from '../libs/seo/site.ts';

const targets = new Set<string>();
for (const entry of COMPARE_PAGES) {
	for (const link of [...entry.migration.resourceLinks, ...(entry.relatedReads ?? [])]) {
		if (link.href.startsWith('/blog/')) targets.add(link.href);
	}
}

async function main() {
	let failures = 0;
	for (const target of [...targets].sort()) {
		try {
			const response = await fetch(`${SITE_URL}${target}`, {
				method: 'HEAD',
				redirect: 'follow',
				signal: AbortSignal.timeout(20_000),
			});
			console.log(`${response.status} ${target}`);
			if (response.status !== 200) failures += 1;
		} catch (error) {
			failures += 1;
			console.error(`ERROR ${target}`, error instanceof Error ? error.message : error);
		}
	}

	if (failures > 0) process.exitCode = 1;
}

void main();
