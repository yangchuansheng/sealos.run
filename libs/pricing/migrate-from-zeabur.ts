import { type RegionId, unitPricesByRegion } from './payg-prices.ts';

export const MIGRATION_REGION_IDS = ['bja', 'gzg', 'hzh', 'sgp'] as const satisfies readonly RegionId[];
export type MigrationRegionId = (typeof MIGRATION_REGION_IDS)[number];

export const MIGRATION_REGION_META: Record<MigrationRegionId, { shortLabel: string; detailLabel: string }> = {
	bja: { shortLabel: '北京', detailLabel: '北京 · 火山引擎' },
	gzg: { shortLabel: '广东', detailLabel: '广东 · 腾讯云' },
	hzh: { shortLabel: '杭州', detailLabel: '杭州 · 阿里云' },
	sgp: { shortLabel: '新加坡', detailLabel: '新加坡 · 谷歌云（免备案）' },
};

export const MONTHLY_HOURS = 720;
export const MONTHLY_DAYS = 30;
export const HOURS_PER_DAY = 24;
export const ZEABUR_CREDIT_CNY = 10;
export const ZEABUR_INVITE_BONUS_CNY = 5;

export type ZeaburTierId = 'lite' | 'fullstack' | 'cluster';

export interface ZeaburTierPreset<TId extends ZeaburTierId = ZeaburTierId> {
	id: TId;
	shortLabel: string;
	cpuCores: number;
	memoryGiB: number;
	storageGiB: number;
	specChips: readonly string[];
}

const MIGRATION_TIER_MAP: { readonly [K in ZeaburTierId]: ZeaburTierPreset<K> } = {
	lite: {
		id: 'lite',
		shortLabel: '轻量单应用',
		cpuCores: 0.2,
		memoryGiB: 0.5,
		storageGiB: 1,
		specChips: ['0.2 核 CPU', '512Mi 内存', '1Gi 持久卷'],
	},
	fullstack: {
		id: 'fullstack',
		shortLabel: '全栈 + 数据库',
		cpuCores: 1,
		memoryGiB: 2,
		storageGiB: 5,
		specChips: ['1 核 CPU', '2Gi 内存', '5Gi 持久卷'],
	},
	cluster: {
		id: 'cluster',
		shortLabel: '多服务集群',
		cpuCores: 3,
		memoryGiB: 6,
		storageGiB: 10,
		specChips: ['3 核 CPU', '6Gi 内存', '10Gi 持久卷'],
	},
};

export const MIGRATION_TIERS: readonly ZeaburTierPreset[] = [
	MIGRATION_TIER_MAP.lite,
	MIGRATION_TIER_MAP.fullstack,
	MIGRATION_TIER_MAP.cluster,
];

export interface ZeaburTierCostBreakdown {
	tier: ZeaburTierPreset;
	regionId: MigrationRegionId;
	monthlyTotal: number;
	dailyAverage: number;
	creditCoverageDays: number;
	creditCoverageHours: number;
	creditCoverageExactDays: number;
}

export interface FreeCoverageSummary {
	invitedFriends: number;
	inviteBonusCny: number;
	totalBalanceCny: number;
	totalDays: number;
	totalHours: number;
	exactDays: number;
	totalMonths: number;
}

export function formatCny(value: number): string {
	return `¥${value.toFixed(2)}`;
}

export function formatCoverageDuration(days: number, hours: number): string {
	return days >= 1 ? `${days} 天` : `${hours} 小时`;
}

export function calculateZeaburTierCost(tierId: ZeaburTierId, regionId: MigrationRegionId): ZeaburTierCostBreakdown {
	const tier = MIGRATION_TIER_MAP[tierId];
	const prices = unitPricesByRegion[regionId];

	const monthlyTotal =
		MONTHLY_HOURS *
		(tier.cpuCores * prices.cpuCoreHour +
			tier.memoryGiB * prices.memoryGiBHour +
			tier.storageGiB * prices.storageGiBHour);
	const dailyAverage = monthlyTotal / MONTHLY_DAYS;
	const creditCoverageExactDays = ZEABUR_CREDIT_CNY / dailyAverage;
	const creditCoverageDays = Math.floor(creditCoverageExactDays);
	const creditCoverageHours = Math.floor(creditCoverageExactDays * HOURS_PER_DAY);

	return {
		tier,
		regionId,
		monthlyTotal,
		dailyAverage,
		creditCoverageDays,
		creditCoverageHours,
		creditCoverageExactDays,
	};
}

export function calculateFreeCoverage(dailyAverage: number, invitedFriends: number): FreeCoverageSummary {
	const safeFriends = Math.max(0, Math.floor(invitedFriends));
	const inviteBonusCny = safeFriends * ZEABUR_INVITE_BONUS_CNY;
	const totalBalanceCny = ZEABUR_CREDIT_CNY + inviteBonusCny;
	const exactDays = totalBalanceCny / dailyAverage;
	const totalDays = Math.floor(exactDays);
	const totalHours = Math.floor(exactDays * HOURS_PER_DAY);
	const totalMonths = exactDays / MONTHLY_DAYS;

	return {
		invitedFriends: safeFriends,
		inviteBonusCny,
		totalBalanceCny,
		totalDays,
		totalHours,
		exactDays,
		totalMonths,
	};
}
