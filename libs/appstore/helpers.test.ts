import assert from 'node:assert/strict';
import test from 'node:test';
import { APPSTORE_CATEGORY_LABELS, APPSTORE_CATEGORY_META } from './constants.ts';
import {
	APPSTORE_JSONLD_ITEM_LIMIT,
	APPSTORE_PAGE_SIZE,
	buildAppStoreItemListJsonLd,
	buildTemplateDeployUrl,
	getRelatedAppStoreTemplates,
	isCanonicalSlug,
	normalizeTemplateSlug,
	packAppStoreDirectory,
	packAppStoreTemplates,
	stripAppstoreDirectoryPrefix,
	toAppStoreListItem,
	unpackAppStoreTemplates,
} from './helpers.ts';
import type { AppStoreTemplate } from './types.ts';

function makeTemplate(
	overrides: Partial<AppStoreTemplate> & Pick<AppStoreTemplate, 'slug' | 'title'>,
): AppStoreTemplate {
	return {
		slug: overrides.slug,
		templateName: overrides.templateName ?? overrides.title,
		title: overrides.title,
		originalTitle: overrides.originalTitle,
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

test('toAppStoreListItem keeps only list-view fields and omits undefined optional keys', () => {
	const full: AppStoreTemplate = {
		slug: 'dify',
		templateName: 'Dify',
		title: 'Dify',
		description: 'LLM 应用开发平台',
		category: 'ai',
		github: 'https://github.com/langgenius/dify',
		website: 'https://dify.ai',
		youtube: 'https://youtube.com/watch?v=123',
		starsText: '90k',
		starsCount: 90000,
		forksText: '13k',
		licenseText: 'Apache-2.0',
		updatedAt: '2026-12-01T00:00:00Z',
		versionText: 'v1.0.0',
		trendDeltaText: '+1k',
		thumbnail: '/appstore/icons/dify.png',
		screenshot: '/appstore/screenshots/dify.png',
		inputs: [{ key: 'API_KEY', description: 'API key', type: 'string', required: true }],
	};

	const compact = toAppStoreListItem(full);
	assert.deepEqual(compact, {
		slug: 'dify',
		title: 'Dify',
		description: 'LLM 应用开发平台',
		category: 'ai',
		github: 'https://github.com/langgenius/dify',
		starsText: '90k',
		versionText: 'v1.0.0',
		thumbnail: '/appstore/icons/dify.png',
	});
	assert.equal('inputs' in compact, false);
	assert.equal('screenshot' in compact, false);
	assert.equal('website' in compact, false);
	assert.equal('starsCount' in compact, false);

	const minimal = toAppStoreListItem(makeTemplate({ slug: 'minimal', title: 'Minimal' }));
	assert.deepEqual(Object.keys(minimal).sort(), ['category', 'description', 'slug', 'title']);
});

test('packAppStoreTemplates preserves the original English title as a search alias', () => {
	const template = makeTemplate({
		slug: 'monkeyai',
		title: '百智办公',
		originalTitle: 'MonkeyAI',
	});
	const packed = packAppStoreTemplates([template]);
	assert.equal(packed[0]?.[8], 'MonkeyAI');
	assert.deepEqual(unpackAppStoreTemplates(packed), [toAppStoreListItem(template)]);
});

test('buildAppStoreItemListJsonLd matches numberOfItems to capped itemListElement length', () => {
	const templates = Array.from({ length: 120 }, (_, index) => ({
		slug: `app-${index + 1}`,
		title: `App ${index + 1}`,
	}));

	const itemList = buildAppStoreItemListJsonLd(templates, 'https://sealos.cn', '/products/app-store');
	assert.equal(APPSTORE_JSONLD_ITEM_LIMIT, 50);
	assert.equal(itemList['@type'], 'ItemList');
	assert.equal(itemList.numberOfItems, 50);
	assert.equal(itemList.itemListElement.length, 50);
	assert.deepEqual(itemList.itemListElement[0], {
		'@type': 'ListItem',
		position: 1,
		name: 'App 1',
		url: 'https://sealos.cn/products/app-store/app-1',
	});
	assert.deepEqual(itemList.itemListElement[49], {
		'@type': 'ListItem',
		position: 50,
		name: 'App 50',
		url: 'https://sealos.cn/products/app-store/app-50',
	});

	const smallList = buildAppStoreItemListJsonLd(templates.slice(0, 3), 'https://sealos.cn', '/products/app-store');
	assert.equal(smallList.numberOfItems, 3);
	assert.equal(smallList.itemListElement.length, 3);
});

test('packAppStoreTemplates and unpackAppStoreTemplates round-trip cleanly and cut RSC payload size', () => {
	const full: AppStoreTemplate = {
		slug: 'dify',
		templateName: 'Dify',
		title: 'Dify',
		description: 'LLM 应用开发平台',
		category: 'ai',
		github: 'https://github.com/langgenius/dify',
		starsText: '90k',
		versionText: 'v1.0.0',
		thumbnail: '/appstore/icons/dify.png',
		inputs: [],
	};
	const sparse: AppStoreTemplate = {
		slug: 'sparse',
		templateName: 'Sparse',
		title: 'Sparse App',
		description: 'Only github and thumbnail',
		category: 'tool',
		github: 'https://gitlab.com/org/sparse',
		thumbnail: '/custom/icons/sparse.png',
		inputs: [],
	};
	const sentinelCollision: AppStoreTemplate = {
		slug: 'edge-app',
		templateName: 'EdgeApp',
		title: 'Edge App',
		description: 'Values starting with sentinel chars must round-trip losslessly',
		category: 'tool',
		github: '~custom-git-ref',
		thumbnail: '=literal-thumb.png',
		inputs: [],
	};
	const altIcon: AppStoreTemplate = {
		slug: 'alt-app',
		templateName: 'AltApp',
		title: 'Alt App',
		description: 'Icon under /appstore/icons with non-slug basename and ! prefix test',
		category: 'tool',
		github: '!bang-git-ref',
		thumbnail: '/appstore/icons/shared-logo.svg',
		inputs: [],
	};
	const minimal = makeTemplate({ slug: 'minimal', title: 'Minimal' });
	const templates = [full, sparse, sentinelCollision, altIcon, minimal];

	const packed = packAppStoreTemplates(templates);
	const unpacked = unpackAppStoreTemplates(packed);

	assert.deepEqual(unpacked, templates.map(toAppStoreListItem));
	assert.equal(packed[0]?.[4], '~langgenius/dify', 'standard GitHub URL should compress common prefix');
	assert.equal(packed[0]?.[7], '=png', 'slug-matching appstore icon path should compress to extension sentinel');
	assert.equal(packed[1]?.[4], 'https://gitlab.com/org/sparse', 'non-GitHub URL should remain verbatim');
	assert.equal(packed[1]?.[7], '/custom/icons/sparse.png', 'non-standard icon path should remain verbatim');
	assert.equal(packed[2]?.[4], '!~custom-git-ref', 'literal leading ~ should be escaped without collision');
	assert.equal(packed[2]?.[7], '!=literal-thumb.png', 'literal leading = should be escaped without collision');
	assert.equal(packed[3]?.[4], '!!bang-git-ref', 'literal leading ! should be escaped without collision');
	assert.equal(packed[3]?.[7], '~shared-logo.svg', 'non-slug /appstore/icons/ path should compress directory prefix');
	assert.equal(packed[4]?.length, 4, 'minimal row should trim trailing empty optional slots');

	const objectBytes = Buffer.byteLength(JSON.stringify(templates.map(toAppStoreListItem)));
	const tupleBytes = Buffer.byteLength(JSON.stringify(packed));
	assert.ok(
		tupleBytes < objectBytes * 0.72,
		`expected packed tuples (${tupleBytes}B) < 72% of objects (${objectBytes}B)`,
	);

	assert.equal(APPSTORE_PAGE_SIZE, 16);
	assert.deepEqual(packAppStoreDirectory(templates), [
		['dify', 'Dify'],
		['sparse', 'Sparse App'],
		['edge-app', 'Edge App'],
		['alt-app', 'Alt App'],
		['minimal', 'Minimal'],
	]);
});
