import { ZEABUR_CREDIT_CNY } from '../pricing/migrate-from-zeabur.ts';
import type { CompareBrandId, CompareBrandVisual } from './types.ts';

export const COMPARE_HUB_PATH = '/compare';
export const COMPARE_VERIFIED_DATE = '2026-12-10';
export const COMPARE_VERIFIED_DATE_ZH = '2026 年 12 月 10 日';
export const COMPARE_LAST_MODIFIED_ISO = '2026-12-10T04:00:00Z';

/**
 * Single download entry target for /compare CTAs.
 * Points to the live homepage download anchor while /downloads PR #119 is pending;
 * switch to '/downloads' in one line once the standalone downloads page ships.
 */
export const COMPARE_DOWNLOAD_HREF = '/#download';
export const COMPARE_CONSOLE_HREF = 'https://cloud.sealos.run/';
export const COMPARE_WELCOME_CREDIT_CNY = ZEABUR_CREDIT_CNY;

export const COMPARE_HUB_META = {
	title: '云部署平台对比中心：Sealos vs Zeabur / Vercel / Railway | Sealos',
	description:
		'围绕计费账单、国内访问延迟、托管数据库与常驻容器能力，客观对比 Sealos、Zeabur、Vercel 与 Railway，所有竞品事实均附官方文档直链。',
	h1: '云端部署平台客观对比',
	subtitle:
		'围绕真实月账单、国内访问链路、托管数据库与持久化能力，逐项拆解主流云部署平台的边界与取舍，帮你选出契合当前业务阶段的方案。',
	sourceBar: `全部对比核查于 ${COMPARE_VERIFIED_DATE_ZH} · 竞品事实均附官方文档直链`,
	keywords: [
		'Sealos 对比',
		'Sealos vs Zeabur',
		'Sealos vs Vercel',
		'Vercel vs Railway',
		'云部署平台对比',
		'全栈部署选型',
	],
} as const;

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
};
