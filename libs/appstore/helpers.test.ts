import assert from 'node:assert/strict';
import test from 'node:test';
import { APPSTORE_CATEGORY_LABELS, APPSTORE_CATEGORY_META } from './constants.ts';
import {
	buildTemplateDeployUrl,
	getRelatedAppStoreTemplates,
	isCanonicalSlug,
	normalizeTemplateSlug,
	stripAppstoreDirectoryPrefix,
} from './helpers.ts';
import type { AppStoreTemplate } from './types.ts';

function makeTemplate(
	overrides: Partial<AppStoreTemplate> & Pick<AppStoreTemplate, 'slug' | 'title'>,
): AppStoreTemplate {
	return {
		slug: overrides.slug,
		templateName: overrides.templateName ?? overrides.title,
		title: overrides.title,
		description: overrides.description ?? `${overrides.title} description`,
		category: overrides.category ?? 'ai',
		inputs: overrides.inputs ?? [],
		starsCount: overrides.starsCount,
	};
}

test('stripAppstoreDirectoryPrefix removes templates/ or trends/ prefixes cleanly', () => {
	assert.equal(stripAppstoreDirectoryPrefix('trends/fastgpt', 'trends'), 'fastgpt');
	assert.equal(stripAppstoreDirectoryPrefix('/trends/lobehub', 'trends'), 'lobehub');
	assert.equal(stripAppstoreDirectoryPrefix('templates/dify', 'templates'), 'dify');
	assert.equal(stripAppstoreDirectoryPrefix('dify', 'templates'), 'dify');
});

test('buildTemplateDeployUrl preserves original mixed-case templateName', () => {
	const url = buildTemplateDeployUrl(
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3D<template_name>',
		'Reactive-Resume',
	);
	assert.equal(url, 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3DReactive-Resume');
});

test('normalizeTemplateSlug and isCanonicalSlug distinguish uppercase and lowercase slugs', () => {
	assert.equal(isCanonicalSlug('Reactive-Resume'), false);
	assert.equal(isCanonicalSlug('reactive-resume'), true);
	assert.equal(normalizeTemplateSlug('Reactive-Resume'), 'reactive-resume');
	assert.equal(normalizeTemplateSlug('  AllinSSL '), 'allinssl');
});

test('getRelatedAppStoreTemplates excludes current, prioritizes same category sorted by starsCount desc, and caps at limit', () => {
	const current = makeTemplate({ slug: 'dify', title: 'Dify', category: 'ai', starsCount: 90000 });
	const templates: AppStoreTemplate[] = [
		current,
		makeTemplate({ slug: 'low-ai', title: 'Low AI', category: 'ai', starsCount: 100 }),
		makeTemplate({ slug: 'fastgpt', title: 'FastGPT', category: 'ai', starsCount: 25000 }),
		makeTemplate({ slug: 'lobehub', title: 'LobeHub', category: 'ai', starsCount: 60000 }),
		makeTemplate({ slug: 'mid-ai', title: 'Mid AI', category: 'ai', starsCount: 5000 }),
		makeTemplate({ slug: 'other-star', title: 'Other Popular', category: 'tool', starsCount: 99999 }),
	];

	const related = getRelatedAppStoreTemplates(templates, current, 4);
	assert.deepEqual(
		related.map((item) => item.slug),
		['lobehub', 'fastgpt', 'mid-ai', 'low-ai'],
	);
	assert.equal(
		related.some((item) => item.slug === 'dify'),
		false,
	);
});

test('APPSTORE_CATEGORY_LABELS covers every non-all category including frontend', () => {
	const expectedSlugs = APPSTORE_CATEGORY_META.filter((item) => item.slug !== 'all').map((item) => item.slug);
	for (const slug of expectedSlugs) {
		assert.ok(slug in APPSTORE_CATEGORY_LABELS, `missing label for category ${slug}`);
		assert.ok(APPSTORE_CATEGORY_LABELS[slug].length > 0);
	}
	assert.equal(APPSTORE_CATEGORY_LABELS.frontend, '前端');
});
