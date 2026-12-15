import { COMPARE_LAST_MODIFIED_ISO, COMPARE_VERIFIED_DATE_ZH } from './constants.ts';
import { getComparePagePath } from './registry.ts';
import type { ComparePageEntry, CompareSectionGroup } from './types.ts';

export interface CompareHubOverviewRow {
	dimension: string;
	cells: readonly string[];
}

export interface CompareHubScenario {
	situation: string;
	priority: string;
	slug: string;
	label: string;
}

export interface CompareHubGroup {
	id: CompareSectionGroup;
	heading: string;
	subtitle: string;
	pages: readonly ComparePageEntry[];
}

export const COMPARE_HUB_GROUPS: readonly Omit<CompareHubGroup, 'pages'>[] = [
	{
		id: 'overseas-paas',
		heading: '海外 PaaS 替代',
		subtitle: 'Git 自动部署、全球边缘网络、常驻容器与美元订阅的真实边界。',
	},
	{
		id: 'china-cloud-and-cloudbase',
		heading: '国内云与云开发',
		subtitle: '轻量服务器整机自管、CloudBase 微信原生链路与按量托管怎么选。',
	},
	{
		id: 'self-hosted-and-open-paas',
		heading: '自建面板与开源 PaaS',
		subtitle: '服务器面板、单机应用编排、应用交付与集群管理的家族横评。',
	},
	{
		id: 'third-party-roundup',
		heading: '第三方横评',
		subtitle: '不预设 Sealos 胜出的热门平台对决，保留双方真实优势。',
	},
] as const;

export const COMPARE_HUB_OVERVIEW: readonly CompareHubOverviewRow[] = [
	{
		dimension: '最适合的部署对象',
		cells: [
			'海外容器 PaaS：任意 Docker 与全栈应用',
			'整台 Linux / Windows 服务器',
			'小程序与微信生态后端',
			'已有服务器或 Kubernetes 团队',
		],
	},
	{
		dimension: '计费主轴',
		cells: [
			'CPU / 内存 / 存储 / 公网端口按量',
			'计算 + 存储 + 带宽 + 流量包，包年包月',
			'CloudBase 资源点或微信云托管按量',
			'整机 + 备份 + 许可证 + 运维人力',
		],
	},
	{
		dimension: '低负载与暂停',
		cells: [
			'实例暂停后算力停止计费',
			'关机通常不停止套餐计费',
			'可缩容至 0；欠费与冷启动需管理',
			'面板可停，VPS 与备份通常继续付费',
		],
	},
	{
		dimension: '国内节点与结算',
		cells: [
			'国内可用区 + 新加坡，人民币与国内发票',
			'国内厂商机房，备案与合同按产品核对',
			'腾讯云/微信生态，支付与发票按入口核对',
			'由你选择的 VPS 与机房决定',
		],
	},
	{
		dimension: '托管数据库',
		cells: [
			'PG / MySQL / Redis 同空间内网',
			'自建或另购云数据库',
			'CloudBase 文档数据库或独立 MySQL',
			'自建、外部托管或面板模板',
		],
	},
	{
		dimension: '主要运维责任',
		cells: [
			'应用、环境变量、备份策略与权限',
			'系统补丁、进程、证书、备份与恢复',
			'业务配置、欠费告警与数据备份',
			'宿主机、Docker/K8s、控制面与恢复演练',
		],
	},
	{
		dimension: '首要限制',
		cells: [
			'不提供宿主机 root 或整机独享 IP',
			'受套餐规格、带宽与流量额度约束',
			'SDK 生态绑定与欠费清理时间线',
			'许可证、升级复杂度与故障域',
		],
	},
	{
		dimension: '先看哪页',
		cells: ['Sealos vs Railway', '轻量服务器 vs 按量付费', 'Sealos vs CloudBase', '自建面板家族横评'],
	},
] as const;

export const COMPARE_HUB_SCENARIOS: readonly CompareHubScenario[] = [
	{
		situation: '个人项目 / 测试环境，每天只跑几小时',
		priority: '按量成本与暂停能力',
		slug: 'lightweight-server',
		label: '轻量服务器 vs 按量付费',
	},
	{
		situation: '小程序后端，重度使用 wx.cloud 与微信支付',
		priority: '免登、云调用与审核链路',
		slug: 'cloudbase',
		label: 'Sealos vs CloudBase',
	},
	{
		situation: '通用 Docker / Go / Python 常驻服务',
		priority: '运行时、数据库与团队席位',
		slug: 'railway',
		label: 'Sealos vs Railway',
	},
	{
		situation: 'Next.js 静态站，访客遍布欧美',
		priority: '全球边缘与 PR 预览',
		slug: 'vercel',
		label: 'Sealos vs Vercel',
	},
	{
		situation: 'Zeabur 云端停服前需要迁出',
		priority: '迁移时间窗、镜像与数据库',
		slug: 'zeabur',
		label: 'Sealos vs Zeabur',
	},
	{
		situation: '已有 VPS，想装宝塔、Coolify 或 Dokploy',
		priority: '产品层级、许可与运维成本',
		slug: 'self-hosted-paas',
		label: '自建面板家族横评',
	},
	{
		situation: '在 Vercel 与 Railway 之间做第三方裁决',
		priority: '边缘前端 vs 常驻容器',
		slug: 'vercel-vs-railway',
		label: 'Vercel vs Railway',
	},
] as const;

export function getCompareHubOverviewColumns(entries: readonly ComparePageEntry[]) {
	return ['railway', 'lightweight-server', 'cloudbase', 'self-hosted-paas'].map((slug) => {
		const entry = entries.find((candidate) => candidate.slug === slug);
		if (!entry) {
			throw new Error(`Compare hub overview requires registered page: ${slug}`);
		}
		return {
			slug,
			label: entry.card.title,
			href: getComparePagePath(entry.slug),
		};
	});
}

export function getCompareHubLastModified(entries: readonly ComparePageEntry[]) {
	let latest = Date.parse(COMPARE_LAST_MODIFIED_ISO);
	for (const entry of entries) {
		const timestamp = Date.parse(entry.lastModified);
		if (!Number.isFinite(timestamp)) {
			throw new Error(`Invalid compare lastModified for ${entry.slug}: ${entry.lastModified}`);
		}
		latest = Math.max(latest, timestamp);
	}
	return new Date(latest).toISOString();
}

export const COMPARE_HUB_SOURCE_BAR = `全部对比核查于 ${COMPARE_VERIFIED_DATE_ZH} · 竞品事实均附官方文档直链`;
