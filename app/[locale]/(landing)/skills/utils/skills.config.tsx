import type { Metadata } from 'next';
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_URL, SITE_NAME, SITE_URL } from '@/libs/seo/site';
import {
	getSkillsAgentPath,
	getSkillsDownloadHref,
	SKILLS_AGENT_ENTRIES,
	SKILLS_HUB_PATH,
	type SkillsAgentEntry,
} from '@/libs/skills/agents';

export const SKILLS_PATH = SKILLS_HUB_PATH;
export const SKILLS_CANONICAL_URL = `${SITE_URL}${SKILLS_PATH}`;
export const SKILLS_DOWNLOADS_HREF = getSkillsDownloadHref(SKILLS_PATH);

export const SKILLS_META = {
	title: 'Sealos Skills：让现有 Agent 直接部署和运维应用',
	description:
		'安装并打开 Sealos 客户端，即可为兼容 Skills 的第三方 Agent 配好 Sealos Skill 与 sealos-cli，无需配置 MCP，用自然语言完成应用部署、数据库创建、日志查询与持续运维',
} as const;

export const SKILLS_HERO_STATS = [
	{ value: '默认开启', label: '安装后自动配置' },
	{ value: '24 个', label: '常见 Agent 工具入口' },
	{ value: '0 个', label: '需要手动配置的 MCP' },
	{ value: '1 条', label: '统一的 CLI 操作通道' },
] as const;

export const SKILLS_AGENTS = SKILLS_AGENT_ENTRIES;

export const SKILLS_WORKFLOWS = [
	{
		id: 'deploy',
		label: '部署项目',
		prompt: '把这个项目部署到 Sealos，并给我访问地址',
		requestLabel: '你的 Agent',
		request: '把这个项目部署到 Sealos，并给我访问地址',
		steps: [
			{ command: 'sealos-cli project inspect --json', output: 'Next.js · port 3000 · dependencies detected' },
			{ command: 'sealos-cli skills guide first-deploy', output: 'Runtime, image and workspace preflight ready' },
			{
				command: "sealos-cli app deploy --input '<json>' --json",
				output: 'Rollout complete · health check passed',
			},
		],
		resultLabel: '部署完成',
		result: 'https://my-app.sealos.run',
		resultDetail: '公网地址、工作负载状态与运行信息已返回给你的 Agent',
	},
	{
		id: 'database',
		label: '添加数据库',
		prompt: '给这个应用加一个 PostgreSQL 数据库，并配置好连接',
		requestLabel: '你的 Agent',
		request: '给这个应用加一个 PostgreSQL 数据库，并配置好连接',
		steps: [
			{ command: 'sealos-cli skills guide database', output: 'PostgreSQL · workspace quota checked' },
			{
				command: "sealos-cli app deploy --input '<json>' --json",
				output: 'PostgreSQL deployed · connection verified',
			},
			{ command: 'sealos-cli app status my-app --json', output: 'Application connected · health check passed' },
		],
		resultLabel: '依赖已就绪',
		result: 'PostgreSQL · 已连接',
		resultDetail: '连接信息自动注入应用配置，无需在对话中反复传播',
	},
	{
		id: 'diagnose',
		label: '排查故障',
		prompt: '服务为什么一直在重启？帮我查日志并修复',
		requestLabel: '你的 Agent',
		request: '服务为什么一直在重启？帮我查日志并修复',
		steps: [
			{ command: 'sealos-cli app status my-app --json', output: 'CrashLoopBackOff · restart count increased' },
			{ command: 'sealos-cli app logs my-app --json', output: 'Configuration error found in latest container' },
			{
				command: "sealos-cli app deploy --input '<json>' --json",
				output: 'Configuration updated · rollout healthy',
			},
		],
		resultLabel: '服务已恢复',
		result: 'Running · 健康检查通过',
		resultDetail: '从现象、日志到变更与验证，都由同一个 Agent 完成',
	},
] as const;

export const SKILLS_CAPABILITIES = [
	{
		icon: 'deploy',
		title: '部署与更新应用',
		description: '分析本地仓库或 GitHub 项目，准备运行环境、构建镜像、部署上线，并在更新后验证结果',
		outcome: '可访问的公网地址与健康状态',
	},
	{
		icon: 'database',
		title: '创建托管数据库',
		description: '按应用需要创建或复用 PostgreSQL、MySQL、MongoDB、Redis，并完成连接验证',
		outcome: '已连接且经过验证的数据库',
	},
	{
		icon: 'storage',
		title: '添加对象存储',
		description: '创建私有存储桶，安全地注入凭据，并验证应用真实的上传与读取路径',
		outcome: '可用的存储路径与受保护凭据',
	},
	{
		icon: 'logs',
		title: '查询日志与排障',
		description: '读取工作负载状态、容器日志和资源信息，定位启动失败、网络与配置问题',
		outcome: '有证据的故障判断与修复建议',
	},
	{
		icon: 'resources',
		title: '管理云端资源',
		description: '在授权工作区内管理应用、项目、数据库、存储桶、AI Gateway 与网络资源',
		outcome: '与 Sealos 客户端一致的资源视图',
	},
	{
		icon: 'workspace',
		title: '跨工作区协作',
		description: '默认操作 Sealos 客户端当前工作区，也可指定工作区并行处理任务，不打断当前会话',
		outcome: '明确的作用域与隔离的凭据',
	},
] as const;

export const SKILLS_SAFETY = [
	{
		number: '01',
		title: '沿用 Sealos 登录与授权',
		description: 'CLI 通过 Sealos 客户端本地桥接访问云端，复用当前登录与工作区，不要求单独配置云端凭据',
	},
	{
		number: '02',
		title: '删除前必须由你确认',
		description: '删除应用、项目、存储桶或 Key 前，Sealos 客户端会展示目标并要求你明确允许，其他操作不反复打断',
	},
	{
		number: '03',
		title: '预检与脱敏始终在线',
		description: '命令沿用 Sealos 的预检、配额校验与安全护栏，密钥类输出按 CLI 规则脱敏，失败时明确返回原因',
	},
	{
		number: '04',
		title: '不需要 MCP 或管理员权限',
		description: '安装后自动配置用户级 Skill 与 CLI 入口，不要求配置 MCP Server，也不申请系统管理员权限',
	},
] as const;

export const SKILLS_SETUP = [
	{
		number: '01',
		title: '安装并打开 Sealos 客户端',
		description: '使用支持外部 Agent 能力的最新版 Sealos 客户端，登录你的 Sealos 账号',
	},
	{
		number: '02',
		title: '确认 Sealos Skill 已开启',
		description: '前往「设置 → 连接 → 外部 Agent → Sealos Skill」，默认开启，无需逐项配置',
	},
	{
		number: '03',
		title: '在现有 Agent 中提出需求',
		description: '告诉 Codex、Claude Code 或其他兼容 Agent：「把这个项目部署到 Sealos」',
	},
	{
		number: '04',
		title: '查看结果并继续迭代',
		description: 'Agent 返回访问地址与运行状态，你可以继续让它添加依赖、查看日志或更新应用',
	},
] as const;

export const SKILLS_FAQS = [
	{
		question: '安装 Sealos 客户端后，还需要单独安装 Skills 吗',
		answer: '不需要，安装并打开最新版 Sealos 客户端后，会自动为兼容的第三方 Agent 配置 Sealos Skill 和 sealos-cli，默认开启',
	},
	{
		question: '支持哪些第三方 Agent',
		answer: '兼容 Skills 的第三方编码 Agent 都可以使用，包括 Codex、Claude Code、Cursor、Windsurf、Gemini CLI、GitHub Copilot、Qwen Code、Qoder 等，Sealos 客户端会自动识别已安装的工具，OpenClaw 等支持通用 Skills 目录的 Agent 也可接入',
	},
	{
		question: '需要配置 MCP 或管理员权限吗',
		answer: '不需要，Sealos Skill 与 sealos-cli 使用用户级配置，不要求手动添加 MCP Server，也不会申请 macOS 管理员权限或 Windows UAC 提权',
	},
	{
		question: 'Agent 是如何操作 Sealos 的',
		answer: 'Agent 先读取 Sealos Skill，再根据需要调用 sealos-cli，CLI 提供项目、应用、数据库、存储、模板、AI Gateway 与网络等命令，并返回结构化结果',
	},
	{
		question: 'Agent 会直接删除我的资源吗',
		answer: '删除类操作会在 Sealos 客户端中展示目标并要求你确认，你可以允许或拒绝，未确认、超时或拒绝时，删除都不会执行',
	},
	{
		question: '使用时必须一直保持 Sealos 客户端运行吗',
		answer: 'CLI 的云端命令需要 Sealos 客户端本地桥接，客户端未运行时会在后台启动，如果桥接不可达，命令会明确失败，不会退回缓存凭据或绕过授权',
	},
	{
		question: '如何关闭或重新开启',
		answer: '在「设置 → 连接 → 外部 Agent → Sealos Skill」中切换总开关，关闭后会移除受管的 Skill 与 CLI 入口，重新开启即可恢复',
	},
] as const;

export function buildSkillsMetadata(isIndexableLocale: boolean): Metadata {
	return {
		metadataBase: new URL(SITE_URL),
		title: SKILLS_META.title,
		description: SKILLS_META.description,
		alternates: {
			canonical: SKILLS_CANONICAL_URL,
			languages: {
				'zh-CN': SKILLS_CANONICAL_URL,
				'x-default': SKILLS_CANONICAL_URL,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			locale: 'zh_CN',
			url: SKILLS_CANONICAL_URL,
			title: SKILLS_META.title,
			description: SKILLS_META.description,
			images: [DEFAULT_OG_IMAGE],
		},
		twitter: {
			card: 'summary_large_image',
			title: SKILLS_META.title,
			description: SKILLS_META.description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
			googleBot: {
				index: isIndexableLocale,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
	};
}

export function buildSkillsJsonLd() {
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebPage',
				'@id': `${SKILLS_CANONICAL_URL}#webpage`,
				url: SKILLS_CANONICAL_URL,
				name: SKILLS_META.title,
				description: SKILLS_META.description,
				inLanguage: 'zh-CN',
			},
			{
				'@type': 'SoftwareApplication',
				'@id': `${SKILLS_CANONICAL_URL}#client`,
				name: 'Sealos 客户端',
				applicationCategory: 'DeveloperApplication',
				operatingSystem: 'macOS, Windows',
				url: `${SITE_URL}/downloads`,
				description: '为第三方 Agent 提供 Sealos Skill 与 sealos-cli 的客户端',
			},
			{
				'@type': 'FAQPage',
				'@id': `${SKILLS_CANONICAL_URL}#faq`,
				mainEntity: SKILLS_FAQS.map((faq) => ({
					'@type': 'Question',
					name: faq.question,
					acceptedAnswer: {
						'@type': 'Answer',
						text: faq.answer,
					},
				})),
			},
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: '首页', item: SITE_URL },
					{ '@type': 'ListItem', position: 2, name: 'Skills', item: SKILLS_CANONICAL_URL },
				],
			},
		],
	};
}

export function buildSkillsAgentMetadata(entry: SkillsAgentEntry, isIndexableLocale: boolean): Metadata {
	const canonicalUrl = `${SITE_URL}${getSkillsAgentPath(entry.slug)}`;
	return {
		metadataBase: new URL(SITE_URL),
		title: entry.seo.title,
		description: entry.seo.description,
		keywords: [...entry.seo.keywords],
		alternates: {
			canonical: canonicalUrl,
			languages: {
				'zh-CN': canonicalUrl,
				'x-default': canonicalUrl,
			},
		},
		openGraph: {
			type: 'website',
			siteName: SITE_NAME,
			locale: 'zh_CN',
			url: canonicalUrl,
			title: entry.seo.title,
			description: entry.seo.description,
			images: [DEFAULT_OG_IMAGE],
		},
		twitter: {
			card: 'summary_large_image',
			title: entry.seo.title,
			description: entry.seo.description,
			images: [DEFAULT_OG_IMAGE_URL],
		},
		robots: {
			index: isIndexableLocale,
			follow: true,
			googleBot: {
				index: isIndexableLocale,
				follow: true,
				'max-image-preview': 'large',
				'max-snippet': -1,
				'max-video-preview': -1,
			},
		},
	};
}

export function buildSkillsAgentJsonLd(entry: SkillsAgentEntry) {
	const canonicalUrl = `${SITE_URL}${getSkillsAgentPath(entry.slug)}`;
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebPage',
				'@id': `${canonicalUrl}#webpage`,
				url: canonicalUrl,
				name: entry.seo.title,
				description: entry.seo.description,
				inLanguage: 'zh-CN',
			},
			{
				'@type': 'SoftwareApplication',
				'@id': `${canonicalUrl}#client`,
				name: 'Sealos 客户端',
				applicationCategory: 'DeveloperApplication',
				operatingSystem: 'macOS, Windows',
				url: `${SITE_URL}/downloads`,
				description: `为 ${entry.name} 提供 Sealos Skill 与 sealos-cli 的客户端`,
			},
			{
				'@type': 'FAQPage',
				'@id': `${canonicalUrl}#faq`,
				mainEntity: entry.faqs.map((faq) => ({
					'@type': 'Question',
					name: faq.question,
					acceptedAnswer: {
						'@type': 'Answer',
						text: faq.answer,
					},
				})),
			},
			{
				'@type': 'BreadcrumbList',
				'@id': `${canonicalUrl}#breadcrumb`,
				itemListElement: [
					{
						'@type': 'ListItem',
						position: 1,
						name: '首页',
						item: SITE_URL,
					},
					{
						'@type': 'ListItem',
						position: 2,
						name: 'Sealos Skills',
						item: SKILLS_CANONICAL_URL,
					},
					{
						'@type': 'ListItem',
						position: 3,
						name: entry.name,
						item: canonicalUrl,
					},
				],
			},
		],
	};
}
