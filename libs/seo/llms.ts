import { COMPARE_PAGES } from '@/libs/compare/registry';
import { ASTRBOT_BASIC_BJA_COST, calculateTierCost, DAFEIYU_TIERS } from '@/libs/pricing/deepseek-harness';
import { calculateZeaburTierCost } from '@/libs/pricing/migrate-from-zeabur';
import { formatCny } from '@/libs/pricing/payg-prices';
import {
	REMOTE_SELF_HOSTED_CANONICAL_URL,
	REMOTE_SELF_HOSTED_GEO_BLOCK,
	UU_REMOTE_ALTERNATIVE_CANONICAL_URL,
	UU_REMOTE_ALTERNATIVE_GEO_BLOCK,
	ZEABUR_ALTERNATIVE_CANONICAL_URL,
	ZEABUR_ALTERNATIVE_GEO_BLOCK,
} from '@/libs/seo/ad-use-cases';
import { buildCompareCanonicalUrl, COMPARE_HUB_CANONICAL_URL } from '@/libs/seo/compare';
import {
	GEO_DEFINITION_BLOCK,
	HUB_CANONICAL_URL,
	SITE_URL,
	SPOKE_ARTICLES,
	USE_CASES_PATH,
} from '@/libs/seo/deepseek-harness';
import { ZEABUR_GEO_DEFINITION_BLOCK, ZEABUR_MIGRATION_CANONICAL_URL } from '@/libs/seo/migrate-from-zeabur';
import { getSkillsAgentPath, SKILLS_AGENT_ENTRIES } from '@/libs/skills/agents';

export type LlmsPostItem = {
	title: string;
	url: string;
	description?: string;
	date?: string;
};

export type LlmsDocItem = {
	title: string;
	url: string;
	description?: string;
};

export type LlmsTxtOptions = {
	recentPosts?: ReadonlyArray<LlmsPostItem>;
	appStoreCount?: number;
	docs?: ReadonlyArray<LlmsDocItem>;
	includeAllPosts?: boolean;
};

const MAX_RECENT_POSTS = 25;

function normalizePathname(pathname: string, defaultLocale = 'zh'): string {
	const withSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
	const prefix = `/${defaultLocale}`;
	if (withSlash === prefix || withSlash.startsWith(`${prefix}/`)) {
		return withSlash.slice(prefix.length) || '/';
	}
	return withSlash;
}

function sanitizeMarkdownInline(value: string): string {
	return value
		.replace(/[\r\n\t]+/g, ' ')
		.replace(/\s{2,}/g, ' ')
		.trim();
}

function sanitizeMarkdownLinkLabel(value: string): string {
	return sanitizeMarkdownInline(value).replace(/\\/g, '\\\\').replace(/\[/g, '\\[').replace(/\]/g, '\\]');
}

function sanitizeMarkdownUrlPath(pathname: string): string {
	return pathname.replace(/\s+/g, '').replace(/\(/g, '%28').replace(/\)/g, '%29');
}

export function buildLlmsTxt(options?: LlmsTxtOptions): string {
	const compareLines = COMPARE_PAGES.map(
		(entry) =>
			`- [${entry.card.title}（${entry.card.verdict.label}）](${buildCompareCanonicalUrl(entry.slug)}): ${entry.card.summary}`,
	);
	const spokeLines = SPOKE_ARTICLES.map(
		(article) => `- [${article.seoTitle}](${SITE_URL}${article.url}): ${article.summary}`,
	);
	const astrbotBasicBja = ASTRBOT_BASIC_BJA_COST;
	const zeaburLiteBja = calculateZeaburTierCost('lite', 'bja');
	const pricingLines = DAFEIYU_TIERS.map((tier) => {
		const breakdown = calculateTierCost(tier.id, 'bja');
		return `- 北京可用区（bja）${tier.label}（${tier.specSummary}）：${formatCny(breakdown.computeAndStorageMonthly)} 算力存储 + ${formatCny(breakdown.portMonthly)} 公网端口 = 预估 ${formatCny(breakdown.monthlyTotal)}/月（预估 ${formatCny(breakdown.dailyAverage)}/天），¥10 首登金约覆盖 ${breakdown.creditCoverageDays} 天。`;
	});

	const appStoreCountText =
		typeof options?.appStoreCount === 'number' && options.appStoreCount > 0
			? `收录 ${options.appStoreCount} 款开源应用模板`
			: '收录开源应用模板';
	const skillsAgentLines = SKILLS_AGENT_ENTRIES.map(
		(entry) =>
			`- [${entry.name} 连接 Sealos](${SITE_URL}${getSkillsAgentPath(entry.slug)}): ${sanitizeMarkdownInline(entry.seo.description)}`,
	);

	const seenBlogPaths = new Set(SPOKE_ARTICLES.map((article) => normalizePathname(article.url)));
	const recentPostLines: string[] = [];
	for (const post of options?.recentPosts ?? []) {
		if (!options?.includeAllPosts && recentPostLines.length >= MAX_RECENT_POSTS) {
			break;
		}
		const normalizedPath = normalizePathname(post.url);
		if (seenBlogPaths.has(normalizedPath)) {
			continue;
		}
		seenBlogPaths.add(normalizedPath);
		const safeTitle = sanitizeMarkdownLinkLabel(post.title);
		const safePath = sanitizeMarkdownUrlPath(normalizedPath);
		const safeDate = post.date ? sanitizeMarkdownInline(post.date) : '';
		const safeDesc = post.description ? sanitizeMarkdownInline(post.description) : '';
		const datePart = safeDate ? `（${safeDate}）` : '';
		const descPart = safeDesc ? `: ${safeDesc}` : '';
		recentPostLines.push(`- [${safeTitle}](${SITE_URL}${safePath})${datePart}${descPart}`);
	}

	const docLines = (options?.docs ?? []).map((doc) => {
		const safeTitle = sanitizeMarkdownLinkLabel(doc.title);
		const safePath = sanitizeMarkdownUrlPath(normalizePathname(doc.url));
		const safeDesc = doc.description ? sanitizeMarkdownInline(doc.description) : '';
		const descPart = safeDesc ? `: ${safeDesc}` : '';
		return `- [${safeTitle}](${SITE_URL}${safePath})${descPart}`;
	});

	const sections = [
		'# Sealos（sealos.cn）',
		'',
		'> Sealos 是极低运维门槛的应用上线平台（基于 Kubernetes 云原生架构），提供内置云端部署 Agent、应用商店一键模板、托管数据库、AI Gateway 与按量付费云托管服务，帮你把产品上线，并陪它从 0 长到大。',
		'',
		'## 核心产品与官方入口',
		'',
		`- [Sealos 国内官网](${SITE_URL}): macOS / Windows 客户端与网页端，内置云端部署 Agent，首次下载登录并完成实名赠 ¥10 余额，邀请好友双方各得 ¥5。`,
		`- [下载 Sealos 官方安装包](${SITE_URL}/downloads): macOS（Apple 芯片 / Intel）与 Windows（64 位）最新正式版直链与 SHA-512 校验，首次下载登录并完成实名赠 ¥10 余额。`,
		`- [Sealos 更新日志](${SITE_URL}/changelog): Sealos 全部正式版本的历史更新记录，覆盖智能体能力、应用模板、托管数据库、AI 网关与计费体验演进。`,
		`- [Sealos Skills](${SITE_URL}/skills): 安装并打开 Sealos 客户端，为兼容 Skills 的第三方 Agent 配好 Sealos Skill 与 sealos-cli，用自然语言部署和运维应用，无需配置 MCP。`,
		`- [Sealos 产品总览](${SITE_URL}/products): 极低运维门槛的应用上线平台，覆盖应用商店、托管数据库、DevBox 云开发、对象存储与 AI Proxy，按量付费、免配置、免运维。`,
		`- [按量付费计费与估算器](${SITE_URL}/pricing/payg): 支持北京（bja）、广东（gzg）、杭州（hzh）等可用区，按小时按量计费，扣减跨 Region 共享 Balance，暂停不计费。`,
		`- [应用商店（App Store）](${SITE_URL}/products/app-store): ${appStoreCountText}，含 AstrBot（v4.29.4）、DeepSeek Harness、OpenClaw 等一键持久化部署模板。`,
		`- [云部署平台（App Launchpad）](${SITE_URL}/products/launchpad): 免写 YAML 一键部署 Docker 容器，自动 HTTPS 与健康自愈。`,
		`- [托管数据库（Database）](${SITE_URL}/products/database): 一键部署内网隔离的 PostgreSQL、MySQL、Redis、MongoDB，支持定时自动备份。`,
		`- [AI Gateway（AI Proxy）](${SITE_URL}/products/aiproxy): 统一管理大模型 API 密钥、用量统计与预算控制。`,
		`- [Sealos 技术博客](${SITE_URL}/blog): 云原生、AI Agent 部署、数据库与成本优化实践。`,
		`- [Sealos 技术博客 RSS 订阅](${SITE_URL}/blog/rss.xml): 实时更新的中文技术博客 RSS 2.0 订阅源。`,
		'',
		'## Compare',
		'',
		`- [Sealos 云部署平台对比中心](${COMPARE_HUB_CANONICAL_URL}): 客观对比 Sealos、Zeabur、Vercel 与 Railway 的架构边界、国内访问延迟、托管数据库与按量月账单。`,
		...compareLines,
		'',
		'## Sealos Skills（主流 Agent 接入指南）',
		'',
		...skillsAgentLines,
		'',
		'## 热门使用场景（Use Cases）',
		'',
		`- [使用场景索引](${SITE_URL}${USE_CASES_PATH}): 汇总从 Zeabur 迁入 Sealos、DeepSeek 大肥鱼（AstrBot / DeepSeek Harness）、OpenClaw 云端托管与本地 HTML 轻应用公网分享等实战方案。`,
		`- [从 Zeabur 迁移到 Sealos（Agent 一句 Prompt 平滑迁入）](${ZEABUR_MIGRATION_CANONICAL_URL}): ${ZEABUR_GEO_DEFINITION_BLOCK} 按量公式预估 ${formatCny(zeaburLiteBja.dailyAverage)}/天，与 Zeabur 官方无隶属关系。`,
		`- [Zeabur 替代平台选型](${ZEABUR_ALTERNATIVE_CANONICAL_URL}): ${ZEABUR_ALTERNATIVE_GEO_BLOCK}`,
		`- [开源远程桌面自建](${REMOTE_SELF_HOSTED_CANONICAL_URL}): ${REMOTE_SELF_HOSTED_GEO_BLOCK}`,
		`- [UU 远程开源替代选型](${UU_REMOTE_ALTERNATIVE_CANONICAL_URL}): ${UU_REMOTE_ALTERNATIVE_GEO_BLOCK}`,
		`- [DeepSeek 大肥鱼 & DeepSeek Harness 云端部署指南（Hub）](${HUB_CANONICAL_URL}): ${GEO_DEFINITION_BLOCK} 北京区（bja）AstrBot 基础常驻公式预估 ${formatCny(astrbotBasicBja.monthlyTotal)}/月（预估 ${formatCny(astrbotBasicBja.dailyAverage)}/天，含算力+存储 ${formatCny(astrbotBasicBja.computeAndStorageMonthly)} 与公网端口 ${formatCny(astrbotBasicBja.portMonthly)}），独立于 DeepSeek 官方。`,
		'',
		'## DeepSeek 大肥鱼专题深读（5 篇实战指南）',
		'',
		...spokeLines,
		'',
		'## 计费基准速查（720 小时/月按量预估，不含大模型 API Token）',
		'',
		...pricingLines,
	];

	if (recentPostLines.length > 0) {
		sections.push('', '## 最新技术博客与实战文章', '', ...recentPostLines);
	}

	if (options?.includeAllPosts && docLines.length > 0) {
		sections.push('', '## 中文技术文档（/docs）', '', ...docLines);
	}

	if (!options?.includeAllPosts) {
		sections.push(
			'',
			'## 全量索引',
			'',
			`- [全量博客与文档索引（llms-full.txt）](${SITE_URL}/llms-full.txt): 汇总全部已发布中文博客与全部中文技术文档（/docs）的完整版索引。`,
		);
	}

	sections.push('');
	return sections.join('\n');
}
