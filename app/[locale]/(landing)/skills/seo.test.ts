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
		SKILLS_WORKFLOWS,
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
		SKILLS_WORKFLOWS,
		SKILLS_SAFETY,
		SKILLS_SETUP,
		SKILLS_FAQS,
		SKILLS_AGENT_ENTRIES,
	});
	assert.equal(serializedHubCopy.includes('。'), false, 'skills copy must not include Chinese periods');
	assert.equal(/desktop/i.test(serializedHubCopy), false, 'skills copy must not include the word Desktop');

	assert.equal(SKILLS_WORKFLOWS.length, 3);
	assert.ok(SKILLS_WORKFLOWS.every((workflow) => workflow.steps.length === 3));
	assert.ok(SKILLS_WORKFLOWS.every((workflow) => workflow.resultDetail.length > 0));
	assert.ok(
		SKILLS_WORKFLOWS.every((workflow) =>
			workflow.steps.every((step) => !step.command.includes('deploy --json') || step.command.includes('--input')),
		),
		'deploy examples must include the CLI input payload',
	);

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
