import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { registerTsxTestHooks } from '../../scripts/register-tsx-hooks.ts';

test('#181 payg hero and meta copy must separate paused compute billing from retained storage billing', async () => {
	// HeroSection.tsx imports `next/image`, which cannot resolve under `node --test` ESM
	// (next's exports map only exposes `next/image.js` for import) and registerTsxTestHooks
	// only stubs navigation/svg/css. Assert the same keyword contract against the shipped
	// source instead of renderToStaticMarkup.
	const heroSource = await fs.readFile(
		path.join(import.meta.dirname, './(landing)/pricing/payg/sections/HeroSection.tsx'),
		'utf8',
	);
	assert.equal(
		heroSource.includes('暂停不计费'),
		false,
		'payg hero must not claim blanket "paused means never billed"',
	);
	assert.ok(heroSource.includes('计算按运行时长计费'), 'payg hero highlights must state compute bills by runtime');
	assert.ok(heroSource.includes('存储卷'), 'payg hero must disclose that retained storage volumes may still bill');
	assert.ok(heroSource.includes("href='/docs/billing'"), 'payg hero must link the billing docs');
	assert.ok(
		heroSource.includes("href='/downloads?from=/pricing/payg'"),
		'payg hero must keep the unified download CTA',
	);
	assert.ok(
		heroSource.includes('首次下载登录并完成实名，赠 ¥10 余额'),
		'payg hero must keep the unified ¥10 reward copy',
	);
	assert.ok(heroSource.includes('/products/app-store'), 'payg hero must keep the app-store secondary CTA');

	const pageSource = await fs.readFile(path.join(import.meta.dirname, './(landing)/pricing/payg/page.tsx'), 'utf8');
	assert.equal(
		pageSource.includes('暂停不计费'),
		false,
		'payg meta description must not claim blanket "paused means never billed"',
	);
	assert.ok(pageSource.includes('CPU'), 'payg meta description must keep the CPU price hook');
	assert.ok(pageSource.includes('在线计算器'), 'payg meta description must keep the online calculator hook');
});

test('#202 locale layout must keep exactly one Next-managed viewport declaration without zoom limits', async () => {
	const layoutSource = await fs.readFile(path.join(import.meta.dirname, './layout.tsx'), 'utf8');

	assert.equal(
		layoutSource.includes("name='viewport'"),
		false,
		'layout must not hand-write a viewport meta tag in <head>',
	);
	assert.equal(
		layoutSource.includes('name="viewport"'),
		false,
		'layout must not hand-write a viewport meta tag in <head>',
	);
	assert.ok(layoutSource.includes('export const viewport'), 'layout must export the Next viewport config');
	assert.ok(layoutSource.includes('initialScale: 1'), 'viewport must declare initialScale 1');
	assert.equal(layoutSource.includes('maximumScale'), false, 'viewport must not limit maximum zoom');
	assert.equal(layoutSource.includes('minimumScale'), false, 'viewport must not pin minimum scale');
	assert.equal(layoutSource.includes('userScalable'), false, 'viewport must not disable pinch zoom');
	assert.equal(layoutSource.includes('user-scalable'), false, 'viewport must not disable pinch zoom');
	assert.equal(layoutSource.includes('shrink-to-fit'), false, 'viewport must not declare shrink-to-fit');
	assert.ok(
		layoutSource.includes("name='applicable-device'") && layoutSource.includes("content='pc,mobile'"),
		'layout must keep the applicable-device meta for Baidu',
	);

	const globalNotFoundSource = await fs.readFile(path.join(import.meta.dirname, '../global-not-found.tsx'), 'utf8');
	assert.equal(
		globalNotFoundSource.includes("name='viewport'"),
		false,
		'global-not-found must not duplicate Next viewport meta',
	);
	assert.equal(
		globalNotFoundSource.includes('name="viewport"'),
		false,
		'global-not-found must not duplicate Next viewport meta',
	);
});

test('#207 app-store detail H1 must avoid single-character orphan lines on mobile', async (t) => {
	const hooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => hooks.deregister());

	const { AppDetailHero } = await import('./(landing)/products/app-store/[slug]/components/AppDetailHero.tsx');
	const printguardTemplate = {
		slug: 'printguard',
		templateName: 'dify',
		title: 'PrintGuard',
		description: '开源大模型应用开发平台',
		category: 'ai' as const,
		inputs: [],
	};
	const heroHtml = renderToStaticMarkup(
		React.createElement(AppDetailHero, {
			template: printguardTemplate,
			isCircuitBroken: false,
		}),
	);

	const h1OpeningTag = heroHtml.match(/<h1[^>]*>/)?.[0] ?? '';
	assert.ok(h1OpeningTag.length > 0, 'app detail hero must render an H1');
	assert.ok(h1OpeningTag.includes('text-pretty'), 'H1 must enable text-wrap: pretty to avoid short orphan lines');
	assert.ok(h1OpeningTag.includes('sm:text-4xl'), 'H1 must keep the responsive text scale');
	assert.ok(heroHtml.includes('PrintGuard 一键云端部署'), 'H1 must keep the unified deployment title copy');
});
