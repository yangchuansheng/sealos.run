import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatCny, formatEstimatedMonthlyPrice } from '../libs/pricing/payg-prices.ts';
import { registerTsxTestHooks } from './register-tsx-hooks.ts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('deepseek-harness cluster', () => {
	let tsxHooks;
	let DAFEIYU_TEMPLATE_SLUGS;
	let GEO_DEFINITION_BLOCK;
	let HUB_CANONICAL_URL;
	let isDafeiyuTemplateSlug;
	let SPOKE_ARTICLES;
	let buildDeepseekHarnessJsonLd;
	let COMPARISON_ROWS;
	let DEEPSEEK_HARNESS_FAQS;
	let DEEPSEEK_HARNESS_STEPS;
	let HUB_META;
	let REWARD_BADGE_TEXT;
	let DAFEIYU_SOLUTIONS;
	let SOLUTION_KEYS;
	let buildInviteHandoffHref;
	let buildShareCopyPayload;
	let parseValidInviteCode;
	let calculateStudentFreeCoverage;
	let calculateTierCost;
	let DAFEIYU_CREDIT_CNY;
	let DAFEIYU_TIERS;
	let DOMESTIC_REGION_IDS;
	let assertCostEstimatorEstimatedLabels;
	let assertHeroRewardHighlightMatches;
	let buildUseCasesIndexJsonLd;
	let USE_CASE_CARDS;
	let buildBlogPostJsonLd;
	let buildCanonicalBlogUrl;
	let buildLlmsTxt;

	before(async () => {
		tsxHooks = registerTsxTestHooks({ stubNavigation: true, stubSvg: true, stubCss: true });
		({ DAFEIYU_TEMPLATE_SLUGS, GEO_DEFINITION_BLOCK, HUB_CANONICAL_URL, isDafeiyuTemplateSlug, SPOKE_ARTICLES } =
			await import('../libs/seo/deepseek-harness.ts'));
		({
			buildDeepseekHarnessJsonLd,
			COMPARISON_ROWS,
			DEEPSEEK_HARNESS_FAQS,
			DEEPSEEK_HARNESS_STEPS,
			HUB_META,
			REWARD_BADGE_TEXT,
		} = await import('../app/[locale]/(landing)/use-cases/deepseek-harness/utils/cluster.config.ts'));
		({ DAFEIYU_SOLUTIONS, SOLUTION_KEYS } = await import(
			'../app/[locale]/(landing)/use-cases/deepseek-harness/utils/solutions.config.ts'
		));
		({ buildInviteHandoffHref, buildShareCopyPayload, parseValidInviteCode } = await import(
			'../app/[locale]/(landing)/use-cases/deepseek-harness/utils/invite.ts'
		));
		({ calculateStudentFreeCoverage, calculateTierCost, DAFEIYU_CREDIT_CNY, DAFEIYU_TIERS, DOMESTIC_REGION_IDS } =
			await import('../libs/pricing/deepseek-harness.ts'));
		({ assertCostEstimatorEstimatedLabels, assertHeroRewardHighlightMatches } = await import(
			'../app/[locale]/(landing)/use-cases/_shared/pricing-test-helpers.ts'
		));
		({ buildUseCasesIndexJsonLd, USE_CASE_CARDS } = await import(
			'../app/[locale]/(landing)/use-cases/utils/use-cases.config.ts'
		));
		({ buildBlogPostJsonLd, buildCanonicalBlogUrl } = await import('../libs/blog/seo.ts'));
		({ buildLlmsTxt } = await import('../libs/seo/llms.ts'));
	});

	after(() => {
		tsxHooks?.deregister();
	});

	test('calculates all 3 tiers across bja, gzg, and hzh matching payg-prices unit prices for 720h with ¥0 Ingress HTTPS', () => {
		assert.deepEqual(DOMESTIC_REGION_IDS, ['bja', 'gzg', 'hzh']);
		assert.equal(DAFEIYU_TIERS.length, 3);
		assert.equal(DAFEIYU_CREDIT_CNY, 10);

		// Independent worked expectations from payg-prices.ts unitPricesByRegion * 720h (30 days), Ingress HTTPS portMonthly = 0
		const expected = {
			bja: {
				'astrbot-basic': {
					computeAndStorageMonthly: 4.72,
					portMonthly: 0,
					monthlyTotal: 4.72,
					dailyAverage: 0.16,
					creditCoverageDays: 63,
				},
				'maibot-companion': {
					computeAndStorageMonthly: 5.1,
					portMonthly: 0,
					monthlyTotal: 5.1,
					dailyAverage: 0.17,
					creditCoverageDays: 58,
				},
				'dsh-standard': {
					computeAndStorageMonthly: 11.45,
					portMonthly: 0,
					monthlyTotal: 11.45,
					dailyAverage: 0.38,
					creditCoverageDays: 26,
				},
			},
			gzg: {
				'astrbot-basic': {
					computeAndStorageMonthly: 4.8,
					portMonthly: 0,
					monthlyTotal: 4.8,
					dailyAverage: 0.16,
					creditCoverageDays: 62,
				},
				'maibot-companion': {
					computeAndStorageMonthly: 5.18,
					portMonthly: 0,
					monthlyTotal: 5.18,
					dailyAverage: 0.17,
					creditCoverageDays: 57,
				},
				'dsh-standard': {
					computeAndStorageMonthly: 11.65,
					portMonthly: 0,
					monthlyTotal: 11.65,
					dailyAverage: 0.39,
					creditCoverageDays: 25,
				},
			},
			hzh: {
				'astrbot-basic': {
					computeAndStorageMonthly: 7.63,
					portMonthly: 0,
					monthlyTotal: 7.63,
					dailyAverage: 0.25,
					creditCoverageDays: 39,
				},
				'maibot-companion': {
					computeAndStorageMonthly: 8.23,
					portMonthly: 0,
					monthlyTotal: 8.23,
					dailyAverage: 0.27,
					creditCoverageDays: 36,
				},
				'dsh-standard': {
					computeAndStorageMonthly: 18.5,
					portMonthly: 0,
					monthlyTotal: 18.5,
					dailyAverage: 0.62,
					creditCoverageDays: 16,
				},
			},
		};

		for (const regionId of DOMESTIC_REGION_IDS) {
			for (const tier of DAFEIYU_TIERS) {
				const result = calculateTierCost(tier.id, regionId);
				const want = expected[regionId][tier.id];
				assert.equal(
					Number(result.computeAndStorageMonthly.toFixed(2)),
					want.computeAndStorageMonthly,
					`${regionId}/${tier.id} compute+storage`,
				);
				assert.equal(Number(result.portMonthly.toFixed(2)), want.portMonthly, `${regionId}/${tier.id} port`);
				assert.equal(
					Number(result.monthlyTotal.toFixed(2)),
					want.monthlyTotal,
					`${regionId}/${tier.id} monthly`,
				);
				assert.equal(Number(result.dailyAverage.toFixed(2)), want.dailyAverage, `${regionId}/${tier.id} daily`);
				assert.equal(result.creditCoverageDays, want.creditCoverageDays, `${regionId}/${tier.id} credit days`);
			}
		}

		const astrbotBja = calculateTierCost('astrbot-basic', 'bja');
		const withTwoFriends = calculateStudentFreeCoverage(astrbotBja.dailyAverage, 2);
		assert.equal(withTwoFriends.inviteBonusCny, 10);
		assert.equal(withTwoFriends.totalBalanceCny, 20);
		assert.equal(withTwoFriends.totalDays, 127);
	});

	test('validates invite codes strictly against the 8-char backend alphabet and ignores invalid input', () => {
		assert.equal(parseValidInviteCode('ABCD2345'), 'ABCD2345');
		assert.equal(parseValidInviteCode('  WXYZ6789  '), 'WXYZ6789');
		assert.equal(parseValidInviteCode(['EFGH2345', 'IGNORED1']), 'EFGH2345');

		for (const invalid of [
			undefined,
			'',
			'   ',
			'abcd2345',
			'ABCD234',
			'ABCD23456',
			'ABCD0123',
			'ABCDO234',
			'ABCDI234',
			'ABCDL234',
			'ABCD1234',
			'../admin',
			'<script>',
			'ABCD2345&next=https://evil.test',
		]) {
			assert.equal(parseValidInviteCode(invalid), null, `expected invalid for ${String(invalid)}`);
		}

		assert.equal(buildInviteHandoffHref('ABCD2345'), '/invite/ABCD2345');
		assert.equal(buildInviteHandoffHref('bad'), null);

		const payloadWithInvite = buildShareCopyPayload('ABCD2345');
		assert.match(payloadWithInvite, /https:\/\/sealos\.cn\/use-cases\/deepseek-harness\?invite=ABCD2345/);

		const payloadWithoutInvite = buildShareCopyPayload('bad<script>');
		assert.match(payloadWithoutInvite, /https:\/\/sealos\.cn\/use-cases\/deepseek-harness(?!\?invite=)/);
		assert.equal(payloadWithoutInvite.includes('bad<script>'), false);
	});

	test('builds Hub 6-node JSON-LD @graph synchronized with visible steps and FAQs and stripped of query params', () => {
		const graph = buildDeepseekHarnessJsonLd()['@graph'];
		const types = graph.map((node) => node['@type']);
		assert.deepEqual(types, [
			'Organization',
			'WebPage',
			'BreadcrumbList',
			'SoftwareApplication',
			'HowTo',
			'FAQPage',
		]);

		const org = graph.find((node) => node['@type'] === 'Organization');
		assert.equal(org['@id'], 'https://sealos.cn/#organization');
		assert.equal(org.name, 'Sealos');
		assert.ok(org.sameAs.some((url) => url.includes('github.com/labring/sealos')));
		assert.ok(org.sameAs.some((url) => url.includes('bilibili.com')));
		assert.ok(org.sameAs.some((url) => url.includes('mp.weixin.qq.com')));

		const webPage = graph.find((node) => node['@type'] === 'WebPage');
		assert.equal(webPage.url, 'https://sealos.cn/use-cases/deepseek-harness');
		assert.equal(webPage.inLanguage, 'zh-CN');

		const howTo = graph.find((node) => node['@type'] === 'HowTo');
		assert.equal(howTo.totalTime, 'PT5M');
		assert.equal(howTo.step.length, 3);
		assert.equal(howTo.step.length, DEEPSEEK_HARNESS_STEPS.length);

		const faqPage = graph.find((node) => node['@type'] === 'FAQPage');
		assert.equal(faqPage.mainEntity.length, 8);
		assert.equal(faqPage.mainEntity.length, DEEPSEEK_HARNESS_FAQS.length);
		assert.equal(HUB_CANONICAL_URL, 'https://sealos.cn/use-cases/deepseek-harness');
		assert.deepEqual(DAFEIYU_TEMPLATE_SLUGS, ['astrbot', 'maibot']);
		assert.equal(isDafeiyuTemplateSlug('AstrBot'), true);
		assert.equal(isDafeiyuTemplateSlug('maibot'), true);
		assert.equal(isDafeiyuTemplateSlug('dify'), false);
		assert.equal(SPOKE_ARTICLES.length, 5);
		for (const article of SPOKE_ARTICLES) {
			assert.ok(article.shortLabel.length > 0);
		}

		const serialized = JSON.stringify(graph);
		assert.equal(/sealox/i.test(serialized), false);
	});

	test('builds /use-cases index CollectionPage + BreadcrumbList JSON-LD with 8 real cards', () => {
		assert.equal(USE_CASE_CARDS.length, 8);
		const byId = new Map(USE_CASE_CARDS.map((card) => [card.id, card]));
		assert.equal(byId.get('migrate-from-zeabur')?.href, '/use-cases/migrate-from-zeabur');
		assert.equal(byId.get('zeabur-alternative')?.href, '/use-cases/zeabur-alternative');
		assert.equal(byId.get('remote-self-hosted')?.href, '/use-cases/remote-self-hosted');
		assert.equal(byId.get('uu-remote-alternative')?.href, '/use-cases/uu-remote-alternative');
		assert.equal(byId.get('deepseek-harness')?.href, '/use-cases/deepseek-harness');
		assert.equal(byId.get('openclaw')?.href, '/products/app-store?q=openclaw#templates');
		assert.equal(byId.get('maibot')?.href, '/use-cases/deepseek-harness#maibot');
		assert.equal(byId.get('maibot')?.secondaryLink?.href, '/products/app-store?q=maibot#templates');
		assert.equal(byId.get('local-html-share')?.href, '/downloads?from=/use-cases');
		const graph = buildUseCasesIndexJsonLd()['@graph'];
		assert.deepEqual(
			graph.map((node) => node['@type']),
			['CollectionPage', 'BreadcrumbList'],
		);
		assert.equal(graph[0].url, 'https://sealos.cn/use-cases');
	});

	test('builds Blog detail canonical URL and BlogPosting + BreadcrumbList + optional FAQPage JSON-LD', () => {
		assert.equal(
			buildCanonicalBlogUrl('/blog/deepseek-harness-blue-whale-guide'),
			'https://sealos.cn/blog/deepseek-harness-blue-whale-guide',
		);

		const withoutFaq = buildBlogPostJsonLd({
			title: 'Kubernetes 指南',
			description: '实战指南',
			url: '/blog/k8s-guide',
			date: '2026-11-19',
			author: 'Sealos 工程团队',
		});
		assert.deepEqual(
			withoutFaq['@graph'].map((node) => node['@type']),
			['BlogPosting', 'BreadcrumbList'],
		);

		const withFaq = buildBlogPostJsonLd({
			title: '大肥鱼是什么？',
			description: '实体百科',
			url: '/blog/deepseek-harness-blue-whale-guide',
			date: '2026-11-19',
			author: 'Sealos 工程团队',
			faqs: [{ question: '什么是蓝色大肥鱼？', answer: 'DeepSeek 社区对桌面与聊天伴侣的昵称。' }],
		});
		assert.deepEqual(
			withFaq['@graph'].map((node) => node['@type']),
			['BlogPosting', 'BreadcrumbList', 'FAQPage'],
		);
		assert.equal(withFaq['@graph'][2].mainEntity.length, 1);
	});

	test('builds /llms.txt containing core routes, Hub, all 5 Spoke URLs, and zero Sealox mentions', () => {
		const content = buildLlmsTxt();
		for (const requiredUrl of [
			'https://sealos.cn/products',
			'https://sealos.cn/pricing/payg',
			'https://sealos.cn/use-cases',
			'https://sealos.cn/use-cases/deepseek-harness',
			'https://sealos.cn/blog/deepseek-harness-blue-whale-guide',
			'https://sealos.cn/blog/deploy-deepseek-qq-bot-astrbot-napcat',
			'https://sealos.cn/blog/deepseek-bot-memory-database-rate-limit',
			'https://sealos.cn/blog/deepseek-bot-hosting-cost-comparison',
			'https://sealos.cn/blog/deepseek-whale-persona-diary-template',
		]) {
			assert.ok(content.includes(requiredUrl), `missing ${requiredUrl} in llms.txt`);
		}
		assert.equal(/sealox/i.test(content), false);
	});

	test('deepseek-harness derives monthly prices from SSOT without hardcoded literals and marks all as estimates', async () => {
		const astrbotBasicBja = calculateTierCost('astrbot-basic', 'bja');
		const expectedMonthly = formatCny(astrbotBasicBja.monthlyTotal);
		const expectedDaily = formatCny(astrbotBasicBja.dailyAverage);
		assert.ok(GEO_DEFINITION_BLOCK.includes(`预估 ${expectedMonthly}/月起`));
		assert.ok(HUB_META.description.includes(`预估 ${expectedMonthly}/月起`));
		assert.ok(REWARD_BADGE_TEXT.includes(`预估 ${expectedMonthly}/月起`));
		assert.ok(buildShareCopyPayload(undefined).includes(`预估 ${expectedMonthly}/月起`));

		const monthlyCostRow = COMPARISON_ROWS.find((row) => row.dimension === '月成本');
		assert.ok(monthlyCostRow, 'COMPARISON_ROWS must include a 月成本 row');
		assert.ok(monthlyCostRow.localPc.includes('预估'), '月成本 localPc range must be qualified as an estimate');
		assert.ok(
			monthlyCostRow.traditionalVps.includes('预估'),
			'月成本 traditionalVps range must be qualified as an estimate',
		);
		assert.ok(monthlyCostRow.sealos.includes(`预估 ${expectedMonthly}/月起`));

		for (const key of SOLUTION_KEYS) {
			const solution = DAFEIYU_SOLUTIONS[key];
			const expectedSolutionMonthly = formatEstimatedMonthlyPrice(
				calculateTierCost(solution.tierId, 'bja').monthlyTotal,
			);
			assert.equal(
				solution.monthlyBja,
				expectedSolutionMonthly,
				`solutions.config.ts ${key}.monthlyBja must derive estimated monthly price from SSOT`,
			);
		}

		const ssotCheckedFiles = [
			'libs/seo/deepseek-harness.ts',
			'app/[locale]/(landing)/use-cases/deepseek-harness/utils/cluster.config.ts',
			'app/[locale]/(landing)/use-cases/deepseek-harness/utils/solutions.config.ts',
			'app/[locale]/(landing)/use-cases/deepseek-harness/utils/invite.ts',
			'app/[locale]/(landing)/use-cases/deepseek-harness/components/DafeiyuInteractiveHub.tsx',
		];
		for (const relPath of ssotCheckedFiles) {
			const source = await fs.readFile(path.join(repoRoot, relPath), 'utf8');
			for (const forbiddenLiteral of ['4.72', '11.45', '5.10']) {
				assert.equal(
					source.includes(forbiddenLiteral),
					false,
					`${relPath} must derive prices from SSOT instead of hardcoding ${forbiddenLiteral}`,
				);
			}
		}

		const { HeroActionClient } = await import(
			'../app/[locale]/(landing)/use-cases/deepseek-harness/components/HeroActionClient.tsx'
		);
		assertHeroRewardHighlightMatches(
			HeroActionClient,
			{
				downloads: {},
				inviteHandoffHref: null,
				shareCopyPayload: buildShareCopyPayload(undefined),
				rewardLine: REWARD_BADGE_TEXT,
			},
			[`${expectedMonthly}/月起`],
			'deepseek-harness',
		);

		const { CostEstimatorClient } = await import(
			'../app/[locale]/(landing)/use-cases/deepseek-harness/components/CostEstimatorClient.tsx'
		);
		assertCostEstimatorEstimatedLabels(CostEstimatorClient, expectedMonthly, expectedDaily, 'deepseek-harness');
		assert.ok(
			DAFEIYU_TIERS.every((tier) => tier.ports === 0),
			'all DAFEIYU_TIERS must keep ports === 0 (default HTTPS domain free) unless port estimate labeling is added',
		);
	});
});
