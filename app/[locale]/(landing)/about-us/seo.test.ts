import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

test('about-us culture and certificate images are pre-encoded webp served directly without runtime optimizer', async () => {
	const sectionFiles = ['./sections/CultureSection.tsx', './sections/CertsSection.tsx'];
	for (const rel of sectionFiles) {
		const src = await fs.readFile(new URL(rel, import.meta.url), 'utf8');
		const imageTags = [...src.matchAll(/<Image\b[\s\S]*?\/>/gu)].map((m) => m[0]);
		assert.ok(imageTags.length > 0, `${rel} must render at least one <Image>`);
		for (const tag of imageTags) {
			assert.ok(tag.includes('unoptimized'), `${rel} must mark static images unoptimized to bypass /_next/image`);
		}
	}

	const indexSrc = await fs.readFile(new URL('./assets/index.ts', import.meta.url), 'utf8');
	const expectedBases = [
		'cert-cma-cnas-report',
		'cert-high-tech-enterprise',
		'cert-innovation-award',
		'cert-mlps-level3',
		'cert-software-copyright',
		'culture-cafeteria',
		'culture-office',
		'culture-park',
	];
	for (const base of expectedBases) {
		assert.ok(indexSrc.includes(`from './${base}.webp'`), `assets/index.ts must export ${base}.webp`);
		const buf = await fs.readFile(new URL(`./assets/${base}.webp`, import.meta.url));
		assert.equal(buf.toString('ascii', 0, 4), 'RIFF', `${base}.webp must have RIFF header`);
		assert.equal(buf.toString('ascii', 8, 12), 'WEBP', `${base}.webp must have WEBP format tag`);
		assert.ok(
			buf.byteLength > 5_000 && buf.byteLength < 600_000,
			`${base}.webp size ${buf.byteLength} must be optimized`,
		);
	}
});
