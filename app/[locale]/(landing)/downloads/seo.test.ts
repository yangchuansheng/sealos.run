import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatUnitPriceCny, unitPricesByRegion } from '../../../../libs/pricing/payg-prices.ts';
import { registerTsxTestHooks } from '../../../../scripts/register-tsx-hooks.ts';

test('homepage faq answers state billing units and public prices, plus source/image deploy entry paths', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const { faqs } = await import('./utils/download.config.tsx');

	assert.equal(faqs.length, 5, 'faqs must keep exactly 5 entries to map onto the 5 number icons');
	for (const [question] of faqs) {
		assert.equal(typeof question, 'string');
		assert.ok((question as string).length > 0, 'every faq question must be a non-empty string');
	}

	const faqSource = await fs.readFile(path.join(import.meta.dirname, 'sections/DownloadContent.tsx'), 'utf8');
	const arrayMatch = faqSource.match(/const featureIcons = \[([^\]]*)\]/u);
	assert.ok(arrayMatch, 'featureIcons array must exist');
	const iconNames = [...(arrayMatch[1] ?? '').matchAll(/Number0\dIcon/gu)].map((m) => m[0]);
	assert.deepEqual(iconNames, ['Number01Icon', 'Number02Icon', 'Number03Icon', 'Number04Icon', 'Number05Icon']);

	assert.ok(String(faqs[0][0]).includes('最小计费单位'), 'first faq must answer the smallest billing unit');
	assert.ok(String(faqs[1][0]).includes('优惠'), 'second faq must cover the new-user reward');
	assert.ok(String(faqs[2][0]).includes('成本'), 'third faq must cover cost control');
	assert.ok(String(faqs[3][0]).includes('付款'), 'fourth faq must cover payment methods');
	assert.ok(
		String(faqs[4][0]).includes('源码') && String(faqs[4][0]).includes('镜像'),
		'fifth faq must split the source-repo vs image deploy paths',
	);

	const rewardAnswer = faqs[1][1];
	assert.equal(typeof rewardAnswer, 'string');
	assert.ok(rewardAnswer.includes('¥') && rewardAnswer.includes('10'), 'reward faq must keep the ¥10 credit copy');
	assert.ok(rewardAnswer.includes('实名'), 'reward faq must keep the real-name verification condition');
	assert.equal(
		rewardAnswer.includes('暂停不计费'),
		false,
		'reward faq must not promise unconditional pause-free billing',
	);

	const hzh = unitPricesByRegion.hzh;
	const billingAnswerHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, faqs[0][1]));
	assert.ok(billingAnswerHtml.includes('href="/pricing/payg"'), 'billing faq must link the payg pricing page');
	assert.ok(billingAnswerHtml.includes('href="/docs/billing"'), 'billing faq must link the billing docs');
	assert.ok(billingAnswerHtml.includes('text-brand'), 'faq links must use the brand link style');
	assert.ok(billingAnswerHtml.includes('核/小时'), 'billing faq must state the CPU unit');
	assert.ok(billingAnswerHtml.includes('GiB/小时'), 'billing faq must state the memory/storage units');
	assert.ok(billingAnswerHtml.includes('个/小时'), 'billing faq must state the public port unit');
	assert.ok(billingAnswerHtml.includes('M'), 'billing faq must state the network traffic unit');
	assert.ok(billingAnswerHtml.includes('存储'), 'billing faq must cover storage');
	assert.ok(billingAnswerHtml.includes('端口'), 'billing faq must cover public ports');
	assert.ok(billingAnswerHtml.includes('出网'), 'billing faq must cover outbound traffic');
	assert.equal(
		billingAnswerHtml.includes('每 MiB'),
		false,
		'network unit wording must not assert a MiB equation that conflicts with linked billing docs',
	);
	assert.ok(
		billingAnswerHtml.includes('不按小时'),
		'network unit must clarify egress is billed by traffic volume not by hour',
	);
	assert.ok(billingAnswerHtml.includes('杭州'), 'billing faq must name the example region');
	for (const expectedPrice of [
		formatUnitPriceCny(hzh.cpuCoreHour),
		formatUnitPriceCny(hzh.memoryGiBHour),
		formatUnitPriceCny(hzh.storageGiBHour),
		formatUnitPriceCny(hzh.portHour),
		formatUnitPriceCny(hzh.networkGiB),
	]) {
		assert.ok(billingAnswerHtml.includes(expectedPrice), `billing faq must render the SSOT price ${expectedPrice}`);
	}
	assert.equal(
		billingAnswerHtml.includes('<p'),
		false,
		'faq answer fragments must not nest <p> elements inside the rendered <p>{answer}</p>',
	);
	assert.equal(
		billingAnswerHtml.includes('具体计费单位与价格请在控制台'),
		false,
		'billing faq must answer directly instead of deferring to the console',
	);

	const deployAnswerHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, faqs[4][1]));
	assert.ok(
		deployAnswerHtml.includes('href="/docs/getting-started/deploy-github-repo"'),
		'deploy faq must link the GitHub repo getting-started doc',
	);
	assert.ok(
		deployAnswerHtml.includes('href="/docs/getting-started/deploy-docker-image"'),
		'deploy faq must link the docker image getting-started doc',
	);
	assert.ok(deployAnswerHtml.includes('源码') && deployAnswerHtml.includes('镜像'));
	assert.ok(
		deployAnswerHtml.includes('不必') || deployAnswerHtml.includes('无需'),
		'deploy faq must state users do not need to build images themselves first',
	);
	assert.equal(deployAnswerHtml.includes('<p'), false);
});

test('desktop benefits describe both the built-in agent path and the local tools path without future promises', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const { desktopBenefits } = await import('./utils/download.config.tsx');

	assert.equal(desktopBenefits.length, 3);
	assert.deepEqual(
		desktopBenefits.map((item) => item.image),
		['local-development', 'local-agents', 'dependencies'],
	);
	assert.deepEqual(
		desktopBenefits.map((item) => item.title),
		['交给 Sealos 内置 Agent 上线运维', '留在 Claude Code / Cursor 里部署', '解决项目所有依赖'],
	);

	const mergedHtml = renderToStaticMarkup(
		React.createElement(
			React.Fragment,
			null,
			desktopBenefits.map((item) => React.createElement(React.Fragment, { key: item.image }, item.description)),
		),
	);
	assert.ok(mergedHtml.includes('href="/skills"'), 'benefits must link the Sealos Skills guide');
	assert.ok(mergedHtml.includes('text-brand'), 'the skills link must use the brand link style');
	assert.ok(
		mergedHtml.includes('Claude Code') && mergedHtml.includes('Cursor'),
		'benefits must name the local tools',
	);
	assert.ok(mergedHtml.includes('sealos-cli'), 'benefits must mention sealos-cli');
	assert.ok(mergedHtml.includes('Sealos'));
	assert.ok(mergedHtml.includes('内置 Agent'), 'benefits must describe the built-in agent path');
	assert.equal(
		mergedHtml.includes('未来还将支持'),
		false,
		'benefits must not promise undelivered future collaboration',
	);
	for (const item of desktopBenefits) {
		const html = renderToStaticMarkup(React.createElement(React.Fragment, null, item.description));
		assert.equal(
			html.includes('<p'),
			false,
			'desktop benefit descriptions must not nest <p> inside the rendered <p>{item.description}</p>',
		);
	}
	assert.ok(
		renderToStaticMarkup(desktopBenefits[0].description).includes('内置 Agent'),
		'first benefit must hand the project to the built-in agent',
	);
	assert.ok(
		renderToStaticMarkup(desktopBenefits[0].description).includes('登录'),
		'first benefit must state the login prerequisite',
	);
});

test('DownloadContent keeps native details FAQ markup and replaces the section lead with the two-path guidance', async () => {
	const source = await fs.readFile(path.join(import.meta.dirname, 'sections/DownloadContent.tsx'), 'utf8');
	for (const snippet of [
		'<details',
		'<summary>',
		'<p>{answer}</p>',
		"title='为什么选择 Sealos？'",
		'open={index === 0}',
	]) {
		assert.ok(source.includes(snippet), `DownloadContent must keep ${snippet}`);
	}
	assert.equal(source.includes('环境安装交给 AI'), false, 'section lead must be replaced with the two-path guidance');
});

test('downloads CSS keeps button layout rules and page link color untouched', async () => {
	const css = await fs.readFile(path.join(import.meta.dirname, 'sections/DownloadContent.module.css'), 'utf8');
	let downloadButtonsRules = 0;
	for (const match of css.matchAll(/([^{}]+)\{([^}]*)\}/gu)) {
		const rawSelectors = match[1] ?? '';
		const body = match[2] ?? '';
		const parts = rawSelectors
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean);
		for (const selector of parts) {
			if (/\.downloadButtons$/u.test(selector)) {
				downloadButtonsRules += 1;
				assert.equal(body.includes('display:'), false, '.downloadButtons rule block must not set display');
			}
			if (selector.endsWith('.page a')) {
				assert.equal(body.includes('color:'), false, '.page a selectors must not set color');
			}
		}
	}
	assert.ok(downloadButtonsRules > 0, 'at least one .downloadButtons CSS rule must be inspected');
});

test('homepage faq and skills links emit distinct cta_click labels separate from download completion events', async (t) => {
	const tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
	t.after(() => tsxHooks.deregister());

	const { faqs, desktopBenefits } = await import('./utils/download.config.tsx');
	const fragments = [faqs[0]?.[1], faqs[4]?.[1], desktopBenefits[1]?.description];
	const anchors = fragments.flatMap((node) =>
		[...renderToStaticMarkup(React.createElement(React.Fragment, null, node)).matchAll(/<a\b[^>]*>/gu)].map(
			(match) => match[0],
		),
	);

	const expectedLabels = new Map([
		['href="/pricing/payg"', 'home_faq_pricing'],
		['href="/docs/billing"', 'home_faq_billing_doc'],
		['href="/docs/getting-started/deploy-github-repo"', 'home_faq_github_repo_doc'],
		['href="/docs/getting-started/deploy-docker-image"', 'home_faq_docker_image_doc'],
		['href="/skills"', 'home_benefits_skills'],
	]);

	for (const [hrefAttr, label] of expectedLabels) {
		const anchor = anchors.find((tag) => tag.includes(hrefAttr));
		assert.ok(anchor, `expected a link tag with ${hrefAttr}`);
		assert.ok(
			anchor.includes('data-track="cta_click"'),
			`${hrefAttr} must track cta_click, not download completion`,
		);
		assert.ok(anchor.includes(`data-track-label="${label}"`), `${hrefAttr} must carry label ${label}`);
	}
});
