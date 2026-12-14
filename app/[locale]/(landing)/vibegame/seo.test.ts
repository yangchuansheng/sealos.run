import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('Vibe Game plaza declares a canonical URL and share metadata', async () => {
	const source = await readFile('app/[locale]/(landing)/vibegame/page.tsx', 'utf8');
	assert.match(source, /canonical:\s*'\/vibegame'/);
	assert.match(source, /alternates:/);
	assert.match(source, /openGraph:/);
	assert.match(source, /DEFAULT_OG_IMAGE/);
});

test('Vibe Game detail emits cover OG and structured data', async () => {
	const source = await readFile('app/[locale]/(landing)/vibegame/[id]/page.tsx', 'utf8');
	assert.match(source, /canonical:\s*`\/vibegame\/\$\{game\.id\}`/);
	assert.match(source, /images:\s*\[game\.coverUrl\]/);
	assert.match(source, /'@type': 'VideoGame'/);
	assert.match(source, /'@type': 'BreadcrumbList'/);
	assert.match(source, /type='application\/ld\+json'/);
	assert.match(source, /dangerouslySetInnerHTML/);
	assert.match(source, /replace\(\/<\/gu/);
});

test('Vibe Game play pages are noindex but followable', async () => {
	const source = await readFile('app/[locale]/(landing)/vibegame/play/[id]/page.tsx', 'utf8');
	assert.match(source, /robots:\s*\{\s*index:\s*false,\s*follow:\s*true/);
});

test('unconfirmed contest amounts and dates never render template placeholders', async () => {
	const [config, steps, hero, awards] = await Promise.all([
		readFile('app/[locale]/(landing)/vibegame/utils/vibegame.config.ts', 'utf8'),
		readFile('app/[locale]/(landing)/vibegame/components/VibeGameSteps.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/vibegame/sections/VibeGameHero.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/vibegame/sections/AwardsRulesSection.tsx', 'utf8'),
	]);
	for (const source of [config, steps, hero, awards]) {
		assert.doesNotMatch(source, /\[(?:¥[A-Z]+|MM\.DD|N|X)\]/);
	}
});

test('mobile award amounts wrap inside a single-column tier without overflowing', async () => {
	const css = await readFile('app/[locale]/(landing)/showcase/sections/BountySection.module.css', 'utf8');
	const mobile = css.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)?.[1];
	assert.ok(mobile, 'missing mobile award layout rules');
	assert.match(mobile, /\.tier\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/);
	assert.match(mobile, /\.amount,\s*\.topAmount\s*\{[^}]*white-space:\s*normal;/);
	assert.match(mobile, /\.amount,\s*\.topAmount\s*\{[^}]*min-width:\s*0;/);
	assert.match(mobile, /\.amount,\s*\.topAmount\s*\{[^}]*overflow-wrap:\s*anywhere;/);
});
