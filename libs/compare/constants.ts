import { ZEABUR_CREDIT_CNY } from '../pricing/migrate-from-zeabur.ts';
import type { VerifiedBlogTemplateName } from '../utils/console-links.ts';
import type { CompareBrandId, CompareBrandVisual } from './types.ts';

export const COMPARE_HUB_PATH = '/compare';
export const COMPARE_VERIFIED_DATE = '2026-12-15';
export const COMPARE_VERIFIED_DATE_ZH = '2026 年 12 月 15 日';
export const COMPARE_LAST_MODIFIED_ISO = '2026-12-15T04:30:00Z';

/**
 * Single download entry target for /compare CTAs.
 */
export const COMPARE_DOWNLOAD_HREF = '/downloads?from=/compare';

export function buildCompareDownloadHref(slug?: string): string {
	if (!slug || slug === 'hub') {
		return COMPARE_DOWNLOAD_HREF;
	}
	return `/downloads?from=/compare/${encodeURIComponent(slug)}`;
}

export const COMPARE_WELCOME_CREDIT_CNY = ZEABUR_CREDIT_CNY;

export const COMPARE_HUB_META = {
	title: '云平台与 PaaS 对比中心：按场景、账单与运维选型 | Sealos',
	description:
		'按真实月账单、国内访问、托管数据库、轻量服务器与自建面板逐项对照，附场景选型索引、迁移清单与官方来源，帮你找到适合当前业务的部署方案。',
	h1: '云端部署平台客观对比',
	subtitle:
		'围绕真实月账单、国内访问链路、托管数据库与持久化能力，逐项拆解主流云部署平台的边界与取舍，帮你选出契合当前业务阶段的方案。',
	keywords: [
		'Sealos 对比',
		'Sealos vs Zeabur',
		'Sealos vs Vercel',
		'Sealos vs Railway',
		'Vercel vs Railway',
		'云部署平台对比',
		'PaaS 对比',
		'轻量服务器替代',
		'轻量服务器 vs 按量付费',
		'自建面板对比',
		'CloudBase 替代',
		'全栈部署选型',
	],
} as const;

export const COMPARE_TEMPLATE_LABELS: Readonly<Record<VerifiedBlogTemplateName, string>> = {
	astrbot: 'AstrBot',
	'deepseek-harness': 'DeepSeek Harness',
	affine: 'AFFiNE',
	'new-api': 'New API',
	'full-stack-fastapi': 'Full Stack FastAPI',
};

export const COMPARE_BRAND_VISUALS: Readonly<Record<CompareBrandId, CompareBrandVisual>> = {
	sealos: {
		id: 'sealos',
		name: 'Sealos',
		shortName: 'Sealos',
		accentHex: '#005bff',
		gradientFrom: 'rgba(0, 91, 255, 0.10)',
		gradientTo: 'rgba(10, 163, 249, 0.05)',
	},
	zeabur: {
		id: 'zeabur',
		name: 'Zeabur',
		shortName: 'Zeabur',
		accentHex: '#6300ff',
		gradientFrom: 'rgba(99, 0, 255, 0.09)',
		gradientTo: 'rgba(139, 92, 246, 0.04)',
	},
	vercel: {
		id: 'vercel',
		name: 'Vercel',
		shortName: 'Vercel',
		accentHex: '#171717',
		gradientFrom: 'rgba(23, 23, 23, 0.08)',
		gradientTo: 'rgba(113, 113, 122, 0.04)',
	},
	railway: {
		id: 'railway',
		name: 'Railway',
		shortName: 'Railway',
		accentHex: '#7c3aed',
		gradientFrom: 'rgba(124, 58, 237, 0.10)',
		gradientTo: 'rgba(59, 130, 246, 0.05)',
	},
	'lightweight-server': {
		id: 'lightweight-server',
		name: '轻量应用服务器',
		shortName: '轻量服务器',
		accentHex: '#d97706',
		gradientFrom: 'rgba(217, 119, 6, 0.10)',
		gradientTo: 'rgba(245, 158, 11, 0.04)',
	},
	cloudbase: {
		id: 'cloudbase',
		name: 'CloudBase / 微信云托管',
		shortName: 'CloudBase',
		accentHex: '#059669',
		gradientFrom: 'rgba(5, 150, 105, 0.10)',
		gradientTo: 'rgba(16, 185, 129, 0.04)',
	},
	'self-hosted-paas': {
		id: 'self-hosted-paas',
		name: '自建面板与开源 PaaS',
		shortName: '自建面板',
		accentHex: '#7c3aed',
		gradientFrom: 'rgba(124, 58, 237, 0.10)',
		gradientTo: 'rgba(99, 102, 241, 0.04)',
	},
};
