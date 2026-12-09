import assert from 'node:assert/strict';
import test from 'node:test';
import {
	buildConsoleTemplateDeployUrl,
	isCircuitBrokenTemplateSlug,
	resolveBlogConversionTarget,
	TEMPLATE_CENTER_URL,
} from './console-links.ts';

test('buildConsoleTemplateDeployUrl builds single-encoded template deep links and template center URLs with UTM params', () => {
	assert.equal(buildConsoleTemplateDeployUrl(), TEMPLATE_CENTER_URL);

	const astrbotUrl = buildConsoleTemplateDeployUrl({
		templateName: 'astrbot',
		utmSource: 'blog',
		utmMedium: 'cta',
		utmContent: 'deepseek-whale-persona-diary-template',
	});
	assert.equal(
		astrbotUrl,
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dastrbot&utm_source=blog&utm_medium=cta&utm_content=deepseek-whale-persona-diary-template',
	);
	const parsedAstrbot = new URL(astrbotUrl);
	assert.equal(parsedAstrbot.origin, 'https://cloud.sealos.run');
	assert.equal(parsedAstrbot.searchParams.get('openapp'), 'system-template?templateName=astrbot');
	assert.equal(parsedAstrbot.searchParams.get('utm_source'), 'blog');
	assert.equal(parsedAstrbot.searchParams.get('utm_medium'), 'cta');
	assert.equal(parsedAstrbot.searchParams.get('utm_content'), 'deepseek-whale-persona-diary-template');

	const centerUrl = buildConsoleTemplateDeployUrl({
		utmSource: 'blog',
		utmMedium: 'cta',
		utmContent: 'what-is-sealos',
	});
	assert.equal(
		centerUrl,
		'https://cloud.sealos.run/?openapp=system-template&utm_source=blog&utm_medium=cta&utm_content=what-is-sealos',
	);
});

test('resolveBlogConversionTarget maps Card 86 high-success topics to template deep links with utm_content only', () => {
	const dafeiyu = resolveBlogConversionTarget({
		slug: 'deepseek-whale-persona-diary-template',
		title: '大肥鱼人设提示词（persona.md）与《观察日记》晒鱼网页模板',
		tags: ['persona.md', '大肥鱼观察日记'],
		isDafeiyuSpoke: true,
	});
	assert.equal(dafeiyu.templateName, 'astrbot');
	assert.equal(dafeiyu.trackTemplateSlug, 'astrbot');
	assert.equal(
		dafeiyu.deployUrl,
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dastrbot&utm_content=deepseek-whale-persona-diary-template',
	);

	const dsh = resolveBlogConversionTarget({
		slug: 'deploy-deepseek-harness-guide',
		title: 'DeepSeek Harness 云端部署',
	});
	assert.equal(dsh.templateName, 'deepseek-harness');
	assert.equal(dsh.trackTemplateSlug, 'deepseek-harness');
	assert.ok(dsh.deployUrl.includes('templateName%3Ddeepseek-harness'));
	assert.ok(dsh.deployUrl.includes('utm_content=deploy-deepseek-harness-guide'));

	const affine = resolveBlogConversionTarget({
		slug: 'self-host-affine-workspace',
		tags: ['AFFiNE', '知识库'],
	});
	assert.equal(affine.templateName, 'affine');
	assert.ok(affine.deployUrl.includes('templateName%3Daffine'));

	const newApi = resolveBlogConversionTarget({
		slug: 'build-llm-gateway-with-new-api',
		tags: ['大模型网关'],
	});
	assert.equal(newApi.templateName, 'new-api');
	assert.ok(newApi.deployUrl.includes('templateName%3Dnew-api'));

	const fastapi = resolveBlogConversionTarget({
		slug: 'fastapi-api-elastic-scaling-sealos',
		title: 'FastAPI 接口弹性扩缩容实践',
	});
	assert.equal(fastapi.templateName, 'full-stack-fastapi');
	assert.ok(fastapi.deployUrl.includes('templateName%3Dfull-stack-fastapi'));

	const general = resolveBlogConversionTarget({
		slug: 'what-is-sealos',
		title: 'Sealos 是什么',
		categorySlug: 'devops',
	});
	assert.equal(general.templateName, undefined);
	assert.equal(general.trackTemplateSlug, 'what-is-sealos');
	assert.equal(general.deployUrl, 'https://cloud.sealos.run/?openapp=system-template&utm_content=what-is-sealos');

	for (const target of [dafeiyu, dsh, affine, newApi, fastapi, general]) {
		const parsed = new URL(target.deployUrl);
		assert.equal(
			parsed.searchParams.get('utm_source'),
			null,
			'static blog CTA must not hardcode utm_source so AcquisitionObserver can inject first-touch source',
		);
		assert.equal(
			parsed.searchParams.get('utm_medium'),
			null,
			'static blog CTA must not hardcode utm_medium so AcquisitionObserver can inject first-touch medium',
		);
		assert.ok(parsed.searchParams.get('utm_content'), 'static blog CTA must preserve utm_content=<slug>');
	}
});

test('isCircuitBrokenTemplateSlug identifies low-success circuit-broken templates case-insensitively', () => {
	assert.equal(isCircuitBrokenTemplateSlug('maibot'), true);
	assert.equal(isCircuitBrokenTemplateSlug(' MaiBot '), true);
	assert.equal(isCircuitBrokenTemplateSlug('astrbot'), false);
	assert.equal(isCircuitBrokenTemplateSlug('deepseek-harness'), false);
	assert.equal(isCircuitBrokenTemplateSlug('dify'), false);
	assert.equal(isCircuitBrokenTemplateSlug('rustdesk'), false);
});
