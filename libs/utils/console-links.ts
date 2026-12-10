export const TEMPLATE_CENTER_URL = 'https://cloud.sealos.run/?openapp=system-template';
export const DATABASE_CREATE_URL = 'https://cloud.sealos.run/?openapp=system-dbprovider%3F%2Fdb%2Fedit%3F';
export const DEVBOX_CREATE_URL = 'https://cloud.sealos.run/?openapp=system-devbox';
export const OSS_CREATE_URL = 'https://cloud.sealos.run/?openapp=system-objectstorage%3F%2FbucketConfig%3F';

export type VerifiedBlogTemplateName = 'astrbot' | 'deepseek-harness' | 'affine' | 'new-api' | 'full-stack-fastapi';

/**
 * Templates temporarily paused from aggressive one-click deploy promotion due to
 * below-threshold deployment success rate (< 70%).
 */
export const CIRCUIT_BROKEN_TEMPLATE_SLUGS = new Set<string>(['maibot']);

export function isCircuitBrokenTemplateSlug(slug: string): boolean {
	return CIRCUIT_BROKEN_TEMPLATE_SLUGS.has(slug.trim().toLowerCase());
}

export interface ConsoleTemplateDeployUrlOptions {
	templateName?: string;
	utmSource?: string;
	utmMedium?: string;
	utmCampaign?: string;
	utmContent?: string;
}

export function buildConsoleTemplateDeployUrl({
	templateName,
	utmSource,
	utmMedium,
	utmCampaign,
	utmContent,
}: ConsoleTemplateDeployUrlOptions = {}): string {
	const trimmedTemplate = templateName?.trim();
	const baseUrl = trimmedTemplate
		? `https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3D${encodeURIComponent(trimmedTemplate)}`
		: TEMPLATE_CENTER_URL;
	const url = new URL(baseUrl);
	if (utmSource) url.searchParams.set('utm_source', utmSource);
	if (utmMedium) url.searchParams.set('utm_medium', utmMedium);
	if (utmCampaign) url.searchParams.set('utm_campaign', utmCampaign);
	if (utmContent) url.searchParams.set('utm_content', utmContent);
	return url.toString();
}

export interface BlogConversionTarget {
	templateName?: VerifiedBlogTemplateName;
	templateLabel?: string;
	deployUrl: string;
	trackTemplateSlug: string;
	primaryCtaLabel: string;
	headline: string;
	summary: string;
}

export interface BlogConversionPostInput {
	slug: string;
	title?: string;
	categorySlug?: string;
	tags?: readonly string[];
	isDafeiyuSpoke?: boolean;
}

export function resolveBlogConversionTarget(post: BlogConversionPostInput): BlogConversionTarget {
	const slug = post.slug.trim();
	const haystack = [slug, post.title ?? '', ...(post.tags ?? [])].join(' ').toLowerCase();
	const buildUrl = (templateName?: VerifiedBlogTemplateName) =>
		buildConsoleTemplateDeployUrl({
			templateName,
			utmContent: slug,
		});

	// Retain `napcat` strictly as an inbound slug/keyword matcher so readers landing on
	// historical or NapCat-alternative articles are routed to the compliant AstrBot template.
	if (
		post.isDafeiyuSpoke ||
		/\bastrbot\b|大肥鱼|napcat|deepseek-(?:whale|bot)|qq\s*(?:机器人|bot)/iu.test(haystack)
	) {
		return {
			templateName: 'astrbot',
			templateLabel: 'AstrBot',
			deployUrl: buildUrl('astrbot'),
			trackTemplateSlug: 'astrbot',
			primaryCtaLabel: '网页端一键部署 AstrBot',
			headline: '5 分钟上线 24 小时在线大肥鱼',
			summary: '5 分钟把 AstrBot 托管到云端，电脑关机也能持续在线；首次下载登录 Sealos 并完成实名，赠 ¥10 余额。',
		};
	}

	if (/deepseek-harness|\bdsh\b/iu.test(haystack)) {
		return {
			templateName: 'deepseek-harness',
			templateLabel: 'DeepSeek Harness',
			deployUrl: buildUrl('deepseek-harness'),
			trackTemplateSlug: 'deepseek-harness',
			primaryCtaLabel: '网页端一键部署 DeepSeek Harness',
			headline: '免本地配置，一键启动 DeepSeek Harness',
			summary: '自带持久化存储与公网 HTTPS 入口；首次下载登录 Sealos 并完成实名，赠 ¥10 余额。',
		};
	}

	if (/\baffine\b/iu.test(haystack)) {
		return {
			templateName: 'affine',
			templateLabel: 'AFFiNE',
			deployUrl: buildUrl('affine'),
			trackTemplateSlug: 'affine',
			primaryCtaLabel: '网页端一键部署 AFFiNE',
			headline: '私有部署 AFFiNE 协作文档与白板',
			summary: '一键拉起并自带公网 HTTPS；首次下载登录 Sealos 并完成实名，赠 ¥10 余额。',
		};
	}

	if (/\bnew-api\b|\bone-api\b|大模型网关|模型网关|ai\s*proxy|aiproxy/iu.test(haystack)) {
		return {
			templateName: 'new-api',
			templateLabel: 'New API',
			deployUrl: buildUrl('new-api'),
			trackTemplateSlug: 'new-api',
			primaryCtaLabel: '网页端一键部署 New API',
			headline: '一键搭建统一大模型 API 网关',
			summary: '兼容 OpenAI 接口、支持多模型路由与额度管理；首次下载登录 Sealos 并完成实名，赠 ¥10 余额。',
		};
	}

	if (/\bfastapi\b|full-stack-fastapi|python\s*后端|node-python-backend/iu.test(haystack)) {
		return {
			templateName: 'full-stack-fastapi',
			templateLabel: 'Full Stack FastAPI',
			deployUrl: buildUrl('full-stack-fastapi'),
			trackTemplateSlug: 'full-stack-fastapi',
			primaryCtaLabel: '网页端一键部署 FastAPI 全栈模板',
			headline: '一键部署 FastAPI + PostgreSQL 线上环境',
			summary: '自带公网 HTTPS 域名与弹性伸缩；首次下载登录 Sealos 并完成实名，赠 ¥10 余额。',
		};
	}

	return {
		deployUrl: buildUrl(undefined),
		trackTemplateSlug: slug,
		primaryCtaLabel: '网页端免费注册部署',
		headline: '一键上线 300+ 开源应用模板',
		summary: '首次下载登录 Sealos 并完成实名，赠 ¥10 余额；支持从 300+ 开源模板一键启动。',
	};
}
