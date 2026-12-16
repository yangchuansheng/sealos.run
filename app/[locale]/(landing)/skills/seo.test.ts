import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { DEFAULT_OG_IMAGE, SITE_URL } from '../../../../libs/seo/site.ts';
import { registerTsxTestHooks } from '../../../../scripts/register-tsx-hooks.ts';

test('skills hub and dedicated agent pages provide canonical SEO, clean copy without periods or desktop word, and no legacy plugin install flow', async (t) => {
	const tsxHooks = registerTsxTestHooks();
	t.after(() => tsxHooks.deregister());

	const {
		SKILLS_AGENTS,
		SKILLS_CANONICAL_URL,
		SKILLS_DOWNLOADS_HREF,
		SKILLS_FAQS,
		SKILLS_META,
		SKILLS_PATH,
		SKILLS_SAFETY,
		SKILLS_SETUP,
		buildSkillsAgentJsonLd,
		buildSkillsAgentMetadata,
		buildSkillsJsonLd,
		buildSkillsMetadata,
	} = await import('./utils/skills.config.tsx');
	const { getSkillsAgentPath, SKILLS_AGENT_ENTRIES } = await import('../../../../libs/skills/agents.ts');

	assert.equal(SKILLS_PATH, '/skills');
	assert.equal(SKILLS_CANONICAL_URL, `${SITE_URL}/skills`);
	assert.equal(SKILLS_DOWNLOADS_HREF, '/downloads?from=/skills');
	assert.ok(SKILLS_META.title.includes('Sealos Skills'));
	assert.ok(SKILLS_META.description.includes('sealos-cli'));
	assert.ok(SKILLS_META.description.includes('无需配置 MCP'));

	assert.equal(SKILLS_AGENTS.length, 15);
	assert.equal(SKILLS_AGENT_ENTRIES.length, 15);
	assert.deepEqual(
		SKILLS_AGENT_ENTRIES.slice(0, 7).map((agent) => agent.slug),
		['qoder', 'trae', 'workbuddy', 'codebuddy', 'qwen-code', 'zcode', 'kimi-code'],
	);
	for (const name of [
		'Qoder',
		'Trae',
		'WorkBuddy',
		'CodeBuddy',
		'Qwen Code',
		'ZCode',
		'Kimi Code',
		'Codex',
		'Claude Code',
		'Cursor',
		'Antigravity',
		'OpenCode',
		'OpenClaw',
	]) {
		assert.ok(
			SKILLS_AGENTS.some((agent) => agent.name === name),
			`missing supported agent: ${name}`,
		);
	}

	const serializedHubCopy = JSON.stringify({
		SKILLS_META,
		SKILLS_SAFETY,
		SKILLS_SETUP,
		SKILLS_FAQS,
		SKILLS_AGENT_ENTRIES,
	});
	assert.equal(serializedHubCopy.includes('。'), false, 'skills copy must not include Chinese periods');
	assert.equal(/desktop/i.test(serializedHubCopy), false, 'skills copy must not include the word Desktop');

	assert.ok(SKILLS_FAQS.some((faq) => faq.question.includes('单独安装')));
	assert.ok(SKILLS_FAQS.some((faq) => faq.question.includes('删除')));
	assert.ok(SKILLS_FAQS.some((faq) => faq.answer.includes('默认开启')));
	assert.ok(SKILLS_FAQS.some((faq) => faq.answer.includes('设置 → 连接 → 外部 Agent → Sealos Skill')));

	const metadata = buildSkillsMetadata(true);
	assert.equal(metadata.alternates?.canonical, SKILLS_CANONICAL_URL);
	assert.deepEqual(metadata.openGraph?.images, [DEFAULT_OG_IMAGE]);
	assert.equal(metadata.openGraph?.url, SKILLS_CANONICAL_URL);
	assert.equal(typeof metadata.robots === 'object' && metadata.robots !== null && metadata.robots.index, true);
	const nonIndexableRobots = buildSkillsMetadata(false).robots;
	assert.equal(
		typeof nonIndexableRobots === 'object' && nonIndexableRobots !== null && nonIndexableRobots.index,
		false,
	);

	const jsonLd = buildSkillsJsonLd();
	const graph = jsonLd['@graph'];
	const webpage = graph.find((node) => node['@type'] === 'WebPage');
	const clientApp = graph.find((node) => node['@type'] === 'SoftwareApplication');
	const faqPage = graph.find((node) => node['@type'] === 'FAQPage');
	const breadcrumb = graph.find((node) => node['@type'] === 'BreadcrumbList');
	assert.equal(webpage && 'url' in webpage ? webpage.url : undefined, SKILLS_CANONICAL_URL);
	assert.equal(clientApp && 'name' in clientApp ? clientApp.name : undefined, 'Sealos 客户端');
	assert.equal(faqPage && 'mainEntity' in faqPage ? faqPage.mainEntity?.length : undefined, SKILLS_FAQS.length);
	assert.equal(breadcrumb && 'itemListElement' in breadcrumb ? breadcrumb.itemListElement?.length : undefined, 2);
	assert.equal(JSON.stringify(jsonLd).includes('。'), false);
	assert.equal(/desktop/i.test(JSON.stringify(jsonLd)), false);

	for (const entry of SKILLS_AGENT_ENTRIES) {
		const expectedCanonical = `${SITE_URL}${getSkillsAgentPath(entry.slug)}`;
		const agentMetadata = buildSkillsAgentMetadata(entry, true);
		assert.equal(agentMetadata.alternates?.canonical, expectedCanonical);
		assert.equal(agentMetadata.openGraph?.url, expectedCanonical);
		assert.equal(
			typeof agentMetadata.robots === 'object' && agentMetadata.robots !== null && agentMetadata.robots.index,
			true,
		);
		const agentJsonLd = buildSkillsAgentJsonLd(entry);
		const agentBreadcrumb = agentJsonLd['@graph'].find((node) => node['@type'] === 'BreadcrumbList');
		assert.equal(
			agentBreadcrumb && 'itemListElement' in agentBreadcrumb
				? agentBreadcrumb.itemListElement?.length
				: undefined,
			3,
		);
		assert.equal(JSON.stringify(agentJsonLd).includes('。'), false);
		assert.equal(/desktop/i.test(JSON.stringify(agentJsonLd)), false);
	}

	const [pageSource, configSource, viewSource, demoSource, agentViewSource] = await Promise.all([
		fs.readFile(path.join(import.meta.dirname, 'page.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'utils/skills.config.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'components/SkillsPageView.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'components/SkillsClientDemo.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, '[agent]/components/SkillsAgentPageView.tsx'), 'utf8'),
	]);
	assert.ok(pageSource.includes('buildSkillsMetadata('));
	assert.ok(pageSource.includes('serializeJsonLd(jsonLd)'));
	assert.ok(pageSource.includes('application/ld+json'));
	assert.equal(viewSource.includes('。'), false, 'SkillsPageView must not contain Chinese periods');
	assert.equal(demoSource.includes('。'), false, 'SkillsClientDemo must not contain Chinese periods');
	assert.equal(agentViewSource.includes('。'), false, 'SkillsAgentPageView must not contain Chinese periods');
	assert.equal(viewSource.toLowerCase().includes('desktop'), false, 'SkillsPageView copy must not contain desktop');
	assert.equal(demoSource.toLowerCase().includes('desktop'), false, 'SkillsClientDemo copy must not contain desktop');
	assert.equal(
		agentViewSource.toLowerCase().includes('desktop'),
		false,
		'SkillsAgentPageView copy must not contain desktop',
	);
	for (const legacyText of ['codex plugin marketplace add', 'skills.sh', 'claude plugin install']) {
		assert.equal(
			configSource.includes(legacyText),
			false,
			`must not advertise legacy plugin install: ${legacyText}`,
		);
	}
	assert.equal(
		configSource.includes('github.com/labring/sealox'),
		false,
		'public page must not link the private repository',
	);
});

test('skills review regressions keep routes renderable, assets inlineable, clipboard failures visible, and copy contracts honest', async () => {
	const [
		agentPageSource,
		agentsSource,
		copyButtonSource,
		demoSource,
		viewSource,
		agentViewSource,
		qoderSvg,
		opencodeSvg,
		nextConfig,
	] = await Promise.all([
		fs.readFile(path.join(import.meta.dirname, '[agent]/page.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, '../../../../libs/skills/agents.ts'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'components/CopyPromptButton.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'components/SkillsClientDemo.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'components/SkillsPageView.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, '[agent]/components/SkillsAgentPageView.tsx'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'assets/qoder.svg'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, 'assets/opencode.svg'), 'utf8'),
		fs.readFile(path.join(import.meta.dirname, '../../../../next.config.ts'), 'utf8'),
	]);

	assert.equal(
		agentPageSource.includes('dynamicParams = false'),
		false,
		'agent pages must allow on-demand rendering',
	);
	assert.equal(copyButtonSource.includes('execCommand'), false, 'copy button must not use execCommand fallback');
	assert.equal(demoSource.includes('execCommand'), false, 'demo copy must not use execCommand fallback');
	assert.ok(demoSource.includes('复制失败，请手动选择'), 'demo copy failures must be visible');
	assert.ok(
		demoSource.includes('setActiveScenarioId(item.defaultScenario)'),
		'agent tabs must apply their default scenario',
	);
	assert.equal(demoSource.includes("role='tab'"), false, 'demo controls must not claim incomplete tab semantics');
	assert.ok(demoSource.includes('aria-pressed'), 'demo controls must expose toggle-button state');
	assert.equal(
		nextConfig.includes('turbopackSourceMaps: false'),
		false,
		'production server source maps must remain enabled',
	);
	assert.equal(
		nextConfig.includes('turbopackInputSourceMaps: false'),
		false,
		'production input source maps must remain enabled',
	);

	for (const [name, svg] of [
		['qoder', qoderSvg],
		['opencode', opencodeSvg],
	] as const) {
		assert.equal(svg.match(/data-colorful=/gu)?.length, 1, `${name}.svg must declare data-colorful once`);
		assert.equal(svg.match(/data-type=/gu)?.length, 1, `${name}.svg must declare data-type once`);
		assert.ok(svg.includes('data-type="icon"'), `${name}.svg must match the inline-SVG loader`);
		assert.ok(Buffer.byteLength(svg) <= 6160, `${name}.svg must fit the inline-SVG loader budget`);
	}

	for (const source of [viewSource, agentViewSource]) {
		assert.equal(source.includes('下载 Sealos 客户端'), false, 'download CTAs must use unified wording');
		assert.equal(source.includes('免费下载 Sealos 客户端'), false, 'download CTAs must use unified wording');
	}

	const configSource = await fs.readFile(path.join(import.meta.dirname, 'utils/skills.config.tsx'), 'utf8');
	assert.equal(configSource.includes('SKILLS_WORKFLOWS'), false, 'unrendered workflow data must be removed');
	assert.equal(configSource.includes('SKILLS_HERO_STATS'), false, 'unrendered hero stats must be removed');
	assert.equal(agentsSource.includes('workflow:'), false, 'unrendered per-agent workflow data must be removed');
	assert.equal(agentsSource.includes('mark:'), false, 'unrendered per-agent mark data must be removed');
	assert.equal(
		agentsSource.includes('integrationMode:'),
		false,
		'unrendered per-agent integrationMode data must be removed',
	);
});
