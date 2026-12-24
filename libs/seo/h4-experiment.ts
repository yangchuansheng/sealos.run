export interface H4SeoOverride {
	title: string;
	description: string;
}

/**
 * H4 CTR experiment overrides for high-impression, low-CTR App Store detail pages
 * (baseline GSC window: 2026-11-26 ~ 2026-12-22; full DiD manifest lives in
 * `docs/seo-experiments/week3-h1-h4-baseline.md`). Keeping overrides here prevents
 * automated `sync-templates` runs from wiping experimental copy and makes post-test
 * promotion or rollback a single-file change.
 */
export const H4_APPSTORE_SEO_OVERRIDES: Readonly<Record<string, H4SeoOverride>> = {
	'tick-stock-panel': {
		title: 'Tick Stock Panel 一键部署指南：A股量化研究工作台 - Sealos',
		description:
			'免配 Docker 与环境，在 Sealos 一键部署 Tick Stock Panel A股量化研究工作台，支持选股、回测、盘中监控与 AI 研究，自动配 HTTPS 与持久卷，首次登录实名赠 ¥10 余额。',
	},
	rustfs: {
		title: 'RustFS 一键部署教程：Rust 高性能 S3 对象存储 - Sealos',
		description:
			'在 Sealos 一键部署 RustFS S3 兼容分布式对象存储，免写 YAML 自动挂载多卷持久化存储与 HTTPS 访问域名，按量计费、暂停不计费，首次登录实名赠 ¥10。',
	},
	caddy: {
		title: 'Caddy 中文部署教程：自动 HTTPS 反向代理一键上线 - Sealos',
		description:
			'免手配服务器，在 Sealos 一键部署 Caddy Web 服务器与反向代理（中文操作步骤），支持自动 HTTPS、HTTP/3 与简洁 Caddyfile，国内节点直连、按量计费。',
	},
	immich: {
		title: 'Immich 一键部署指南：自托管相册与 AI 人脸搜索 - Sealos',
		description:
			'在 Sealos 一键部署开源 Immich 照片与视频管理平台，内置 AI 人脸识别与智能搜索，自动配好数据库、持久化存储与 HTTPS，首次登录实名赠 ¥10 余额。',
	},
	'music-assistant': {
		title: 'Music Assistant 一键部署教程：自托管音乐库聚合 - Sealos',
		description:
			'无需自己配容器，在 Sealos 一键部署 Music Assistant 音乐库管理器，统一管理流媒体音源、本地媒体与网络播放器，自动分配 HTTPS 与按量计费托管。',
	},
	kuboard: {
		title: 'Kuboard 一键部署教程：免费 Kubernetes Web 管理界面 - Sealos',
		description:
			'在 Sealos 应用商店一键部署 Kuboard K8s 可视化管理平台，免手写 YAML 快速上手集群管理，自动配置持久化存储与公网 HTTPS 入口，首次登录实名赠 ¥10。',
	},
	deeptutor: {
		title: 'DeepTutor 一键部署教程：开源 AI 学习工作区与 RAG - Sealos',
		description:
			'在 Sealos 一键部署 DeepTutor 自托管 AI 学习工作区，支持个性化辅导、知识库 RAG 检索、可视化讲解与多用户管理，自动配 HTTPS，按小时按量计费。',
	},
	vaultwarden: {
		title: 'Vaultwarden 一键部署教程：轻量自托管 Bitwarden 密码库 - Sealos',
		description:
			'在 Sealos 一键部署 Vaultwarden 开源密码管理服务，兼容 Bitwarden 全平台客户端，自动配置 HTTPS 加密访问与持久化存储，首次登录实名赠 ¥10 余额。',
	},
	pdf2zh: {
		title: 'PDFMathTranslate (pdf2zh) 一键部署：科研 PDF 翻译保留公式 - Sealos',
		description:
			'免配 Python 与 CUDA 环境，在 Sealos 一键部署 PDFMathTranslate 科研 PDF 双语翻译工具，完整保留公式、表格与排版，自动分配公网 HTTPS 链接。',
	},
	openobserve: {
		title: 'OpenObserve 一键部署教程：云原生日志指标与链路追踪 - Sealos',
		description:
			'在 Sealos 一键部署 OpenObserve 开源可观测性平台，统一收集日志、指标、链路追踪与真实用户监控，免运维自动配持久卷与 HTTPS，按量计费暂停不计费。',
	},
	'pi-hole': {
		title: 'Pi-hole 一键部署教程：自托管 DNS 广告与追踪拦截 - Sealos',
		description:
			'在 Sealos 应用商店一键部署 Pi-hole DNS 黑洞服务，通过 Web 仪表盘实现网络级广告与追踪拦截，自动配置持久卷与公网入口，首次登录实名赠 ¥10。',
	},
	'gpt-load': {
		title: 'GPT-Load 一键部署教程：多渠道 AI API 网关与用量统计 - Sealos',
		description:
			'在 Sealos 一键部署 GPT-Load 自托管 AI 网关，支持多渠道与多凭据路由、健康检查、请求日志与用量统计，自动配 HTTPS，按小时按量计费免运维。',
	},
	adguardhome: {
		title: 'AdGuard Home 一键部署教程：自托管 DNS 去广告控制台 - Sealos',
		description:
			'在 Sealos 一键部署 AdGuard Home 网络级 DNS 服务，自带 Web 管理控制台拦截广告与追踪域名，免写 YAML 自动分配 HTTPS 与持久化存储。',
	},
};

export function getH4AppStoreSeoOverride(slug: string): H4SeoOverride | undefined {
	return Object.hasOwn(H4_APPSTORE_SEO_OVERRIDES, slug) ? H4_APPSTORE_SEO_OVERRIDES[slug] : undefined;
}
