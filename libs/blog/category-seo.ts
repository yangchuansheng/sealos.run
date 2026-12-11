import type { Metadata } from 'next';
import { buildBaiduDateUpdateMeta } from '../seo/baidu.ts';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '../seo/site.ts';
import { buildBlogCategoryPageHref } from './pagination.ts';

export interface BlogCategorySeoMeta {
	label: string;
	title: string;
	description: string;
	intro: string;
}

export const BLOG_CATEGORY_SEO_META: Record<string, BlogCategorySeoMeta> = {
	'ai-agent': {
		label: 'AI Agent 实战',
		title: 'AI Agent 实战专题 — 云端部署与自动化实践 - Sealos 博客',
		description:
			'Sealos AI Agent 实战专题，涵盖 OpenClaw、AstrBot、MaiBot、DeepSeek 机器人 24 小时云端托管、MCP 接入与按量计费实测教程，帮你低成本稳定跑起 AI 应用。',
		intro: '围绕 AI Agent 24 小时云端部署、多渠道机器人托管与大模型网关接入的一线实战教程。',
	},
	kubernetes: {
		label: 'Kubernetes 教程',
		title: 'Kubernetes 教程专题 — 集群部署与云原生实践 - Sealos 博客',
		description:
			'Sealos Kubernetes 教程专题，系统整理 K8s 集群搭建、生产运维、多租户隔离、网络存储与高可用架构实践，帮助开发者少踩坑、快速落地云原生部署。',
		intro: '从入门到生产实践的 Kubernetes 集群管理、网络存储与高可用架构教程。',
	},
	docker: {
		label: 'Docker 容器技术',
		title: 'Docker 容器技术专题 — 镜像构建与云端上线指南 - Sealos 博客',
		description:
			'Sealos Docker 容器技术专题，分享 Dockerfile 瘦身、私有镜像构建、多服务编排与免写 YAML 一键云端上线实践，让本地容器快速稳定跑在线上环境。',
		intro: '聚焦 Docker 镜像优化、容器编排与一键云端部署的实用指南。',
	},
	devops: {
		label: 'DevOps 实践',
		title: 'DevOps 实践专题 — 应用上线、迁移与成本优化 - Sealos 博客',
		description:
			'Sealos DevOps 实践专题，汇总应用上线流程、Zeabur 与平台平滑迁移、CI/CD 自动化发布、开源项目部署与按量计费成本优化案例，助小团队极低门槛运维。',
		intro: '面向小团队与独立开发者的应用上线、平台迁移、CI/CD 交付与云成本优化实践。',
	},
	microservices: {
		label: '微服务架构',
		title: '微服务架构专题 — 服务拆分、治理与云原生部署 - Sealos 博客',
		description:
			'Sealos 微服务架构专题，结合真实业务案例解析服务拆分、内网通信、配置管理、服务治理与弹性扩缩容实践，帮团队以更低运维成本落地可扩展后端架构。',
		intro: '云原生微服务架构设计、内网通信与生产级弹性部署实践。',
	},
	databases: {
		label: '数据库管理',
		title: '数据库管理专题 — PostgreSQL、MySQL 与 Redis 实践 - Sealos',
		description:
			'Sealos 数据库管理专题，覆盖 PostgreSQL、MySQL、Redis、MongoDB 托管部署、内网安全连接、定时备份恢复与平滑迁移实战，保障业务数据持久稳定。',
		intro: '托管数据库部署、定时备份恢复、内网访问与无损迁库实战经验。',
	},
	monitoring: {
		label: '监控告警',
		title: '监控告警专题 — 日志排查、指标观测与可用性保障 - Sealos 博客',
		description:
			'Sealos 监控告警专题，分享容器日志收集、资源指标观测、异常告警配置与全链路可观测性工具自托管方案，帮助你第一时间发现并定位线上服务异常。',
		intro: '云端应用日志分析、指标监控与异常告警体系落地实践。',
	},
	security: {
		label: '安全加固',
		title: '安全加固专题 — 容器隔离、密钥管理与内网防护 - Sealos 博客',
		description:
			'Sealos 安全加固专题，聚焦云端应用 HTTPS 加密、环境变量与密钥安全管理、数据库内网隔离与访问控制最佳实践，全方位守住线上业务数据与服务边界。',
		intro: '面向线上生产环境的容器安全隔离、密钥管理与内网访问防护指南。',
	},
	performance: {
		label: '性能优化',
		title: '性能优化专题 — 高并发调优与资源弹性扩缩实践 - Sealos 博客',
		description:
			'Sealos 性能优化专题，拆解 Web 服务响应提速、数据库查询调优、容器规格选型与自动弹性扩缩容实战，兼顾业务峰值体验与按量付费资源成本控制。',
		intro: '高并发压测、服务响应调优与资源性价比优化实战复盘。',
	},
	troubleshooting: {
		label: '故障排查',
		title: '故障排查专题 — 容器异常、网络与部署排错指南 - Sealos 博客',
		description:
			'Sealos 故障排查专题，针对镜像拉取失败、OOM 重启、端口健康检查异常与数据库连接报错等高频问题，提供清晰的定位路径与可复用修复方案。',
		intro: '线上部署、容器启动、网络连接与数据库报错的高频排查手册。',
	},
};

export function getBlogCategorySeoMeta(categorySlug: string): BlogCategorySeoMeta {
	const existing = BLOG_CATEGORY_SEO_META[categorySlug];
	if (existing) {
		return existing;
	}
	return {
		label: categorySlug,
		title: `${categorySlug} 专题文章 — 云原生与部署实战 - Sealos 博客`,
		description: `Sealos 博客「${categorySlug}」专题，汇总该方向的云端应用部署、架构设计与运维实战教程，帮助开发者和团队低门槛上线并稳定运行产品。`,
		intro: `聚焦「${categorySlug}」方向的云端部署、架构设计与工程实践文章。`,
	};
}

export function buildBlogCategoryMetadata(input: {
	categorySlug: string;
	postCount: number;
	page?: number;
	locale: string;
	latestPostDate?: string;
}): Metadata {
	const page = input.page ?? 1;
	const meta = getBlogCategorySeoMeta(input.categorySlug);
	const pagePath = buildBlogCategoryPageHref(input.categorySlug, page);
	const title = page > 1 ? `${meta.label}（第 ${page} 页） - Sealos 博客` : meta.title;
	const description = meta.description;
	const isIndexable = input.locale.trim().toLowerCase().startsWith('zh') && input.postCount > 0;
	const dateUpdateMeta = buildBaiduDateUpdateMeta(input.latestPostDate);

	return {
		metadataBase: new URL(SITE_URL),
		title,
		description,
		alternates: {
			canonical: pagePath,
			languages: {
				'zh-CN': pagePath,
				zh: pagePath,
				'x-default': pagePath,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			url: `${SITE_URL}${pagePath}`,
			title,
			description,
			images: [DEFAULT_OG_IMAGE],
			locale: 'zh_CN',
		},
		twitter: {
			card: 'summary_large_image',
			site: '@Sealos_io',
			title,
			description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexable,
			follow: true,
			googleBot: {
				index: isIndexable,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
		...(dateUpdateMeta ? { other: dateUpdateMeta } : {}),
	};
}

export function buildBlogCategoryJsonLd(input: { categorySlug: string; page?: number }): Record<string, unknown> {
	const page = input.page ?? 1;
	const meta = getBlogCategorySeoMeta(input.categorySlug);
	const categoryPath = buildBlogCategoryPageHref(input.categorySlug, 1);
	const pagePath = buildBlogCategoryPageHref(input.categorySlug, page);
	const breadcrumbs = [
		{
			'@type': 'ListItem',
			position: 1,
			name: '首页',
			item: `${SITE_URL}/`,
		},
		{
			'@type': 'ListItem',
			position: 2,
			name: '博客',
			item: `${SITE_URL}/blog`,
		},
		{
			'@type': 'ListItem',
			position: 3,
			name: meta.label,
			item: `${SITE_URL}${categoryPath}`,
		},
	];
	if (page > 1) {
		breadcrumbs.push({
			'@type': 'ListItem',
			position: 4,
			name: `第 ${page} 页`,
			item: `${SITE_URL}${pagePath}`,
		});
	}

	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'CollectionPage',
				'@id': `${SITE_URL}${pagePath}#webpage`,
				url: `${SITE_URL}${pagePath}`,
				name: page > 1 ? `${meta.label}（第 ${page} 页）` : `${meta.label} - Sealos 博客`,
				description: meta.description,
				inLanguage: 'zh-CN',
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${SITE_URL}${pagePath}#breadcrumb`,
				itemListElement: breadcrumbs,
			},
		],
	};
}
