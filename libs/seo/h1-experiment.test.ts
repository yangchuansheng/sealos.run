import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import {
	computeH1MidBlockIndex,
	getH1AppStoreVariant,
	getH1BlogVariant,
	H1_APPSTORE_VARIANTS,
	H1_BLOG_VARIANTS,
} from './h1-experiment.ts';
import { getH4AppStoreSeoOverride, H4_APPSTORE_SEO_OVERRIDES } from './h4-experiment.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

describe('H1 download conversion A/B experiment', () => {
	test('maintains 1:1 stratified split across Top 20 blog posts and Top 30 app-store templates', () => {
		const blogEntries = Object.entries(H1_BLOG_VARIANTS);
		const appEntries = Object.entries(H1_APPSTORE_VARIANTS);
		assert.equal(blogEntries.length, 20);
		assert.equal(appEntries.length, 30);

		const blogExpB = blogEntries.filter(([, v]) => v === 'h1_exp_b').length;
		const appExpB = appEntries.filter(([, v]) => v === 'h1_exp_b').length;
		assert.equal(blogExpB, 10);
		assert.equal(appExpB, 15);

		assert.equal(getH1BlogVariant('deepseek-peak-valley-pricing-night-batch-cost'), 'h1_exp_b');
		assert.equal(getH1BlogVariant('deepseek-harness-blue-whale-guide'), 'h1_ctrl_a');
		assert.equal(getH1BlogVariant('__proto__'), undefined);
		assert.equal(getH1BlogVariant('unassigned-post'), undefined);

		assert.equal(getH1AppStoreVariant('tick-stock-panel'), 'h1_exp_b');
		assert.equal(getH1AppStoreVariant('crossdesk'), 'h1_ctrl_a');
		assert.equal(getH1AppStoreVariant('constructor'), undefined);
	});

	test('references existing App Store template markdown files', () => {
		const templatesDir = path.join(repoRoot, 'content/appstore/templates');
		for (const slug of Object.keys(H1_APPSTORE_VARIANTS)) {
			assert.equal(
				fs.existsSync(path.join(templatesDir, `${slug}.md`)),
				true,
				`missing template markdown for H1 slug: ${slug}`,
			);
		}
	});

	test('computeH1MidBlockIndex skips short posts and targets ~25% depth otherwise', () => {
		assert.equal(computeH1MidBlockIndex(0), null);
		assert.equal(computeH1MidBlockIndex(3), null);
		assert.equal(computeH1MidBlockIndex(4), 2);
		assert.equal(computeH1MidBlockIndex(10), 2);
		assert.equal(computeH1MidBlockIndex(20), 5);
		assert.equal(computeH1MidBlockIndex(40), 10);
	});
});

describe('H4 CTR experiment overrides', () => {
	test('defines non-empty Chinese SEO overrides matching existing App Store templates', () => {
		const templatesDir = path.join(repoRoot, 'content/appstore/templates');
		const overrideSlugs = Object.keys(H4_APPSTORE_SEO_OVERRIDES);
		assert.equal(overrideSlugs.length, 13);

		for (const slug of overrideSlugs) {
			assert.equal(fs.existsSync(path.join(templatesDir, `${slug}.md`)), true, `missing template: ${slug}`);
			const override = getH4AppStoreSeoOverride(slug);
			assert.ok(override && override.title.length >= 20, `invalid title for ${slug}`);
			assert.ok(
				override && override.description.length >= 50 && override.description.length <= 160,
				`invalid description for ${slug}`,
			);
			assert.equal(
				/Sealos Desktop|桌面端|桌面版|体验金/i.test(`${override.title}${override.description}`),
				false,
			);
		}
		assert.equal(getH4AppStoreSeoOverride('toString'), undefined);
	});
});
