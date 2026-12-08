import {
	formatEstimatedMonthlyPrice,
	MONTHLY_DAYS,
	MONTHLY_HOURS,
	type RegionId,
	unitPricesByRegion,
} from './payg-prices.ts';

export const DOMESTIC_REGION_IDS = ['bja', 'gzg', 'hzh'] as const satisfies readonly RegionId[];
export type DomesticRegionId = (typeof DOMESTIC_REGION_IDS)[number];

export const DOMESTIC_REGION_META: Record<DomesticRegionId, { label: string; vendor: string }> = {
	bja: { label: '北京可用区', vendor: '火山引擎' },
	gzg: { label: '广东可用区', vendor: '腾讯云' },
	hzh: { label: '杭州可用区', vendor: '阿里云' },
};

export const DAFEIYU_CREDIT_CNY = 10;
export const DAFEIYU_INVITE_BONUS_CNY = 5;

export interface DafeiyuTierPreset {
	id: string;
	label: string;
	shortLabel: string;
	specSummary: string;
	description: string;
	cpuCores: number;
	memoryGiB: number;
	storageGiB: number;
	ports: number;
	inviteBonusNote?: string;
}

export const DAFEIYU_TIERS = [
	{
		id: 'astrbot-basic',
		label: '档位 1：AstrBot 基础常驻',
		shortLabel: 'AstrBot 基础版',
		specSummary: '0.1 核 / 512Mi 内存 / 1Gi 持久卷 · 默认 HTTPS 域名免端口费',
		description: '内置 WebUI、插件市场与 SQLite 持久化，适合新手 24 小时挂机聊天。',
		cpuCores: 0.1,
		memoryGiB: 0.5,
		storageGiB: 1,
		ports: 0,
	},
	{
		id: 'maibot-companion',
		label: '档位 2：MaiBot 数字伴侣',
		shortLabel: 'MaiBot 伴侣版',
		specSummary: '0.1 核 / 512Mi 内存 / 2Gi 持久卷 · 默认 HTTPS 域名免端口费',
		description: '官方 MaiBot v1.4.5 持久化模板，自带多 Bot 工作区与群聊拟人记忆。',
		cpuCores: 0.1,
		memoryGiB: 0.5,
		storageGiB: 2,
		ports: 0,
	},
	{
		id: 'dsh-standard',
		label: '档位 3：DeepSeek Harness 官方工作台',
		shortLabel: 'DeepSeek Harness',
		specSummary: '0.3 核 / 1152Mi 内存 / 2Gi 持久卷（主服务 + 访问认证代理）',
		description: '原汁原味的大肥鱼云端工作台，内置访问口令保护与持久化目录，手机电脑直连。',
		cpuCores: 0.3,
		memoryGiB: 1.125,
		storageGiB: 2,
		ports: 0,
	},
] as const satisfies readonly DafeiyuTierPreset[];

export type DafeiyuTierId = (typeof DAFEIYU_TIERS)[number]['id'];

export interface TierCostBreakdown {
	tier: (typeof DAFEIYU_TIERS)[number];
	regionId: DomesticRegionId;
	computeAndStorageMonthly: number;
	portMonthly: number;
	monthlyTotal: number;
	dailyAverage: number;
	creditCoverageDays: number;
}

export interface StudentFreeCoverage {
	invitedFriends: number;
	inviteBonusCny: number;
	totalBalanceCny: number;
	totalDays: number;
	totalMonths: number;
}

export function calculateTierCost(tierId: DafeiyuTierId, regionId: DomesticRegionId): TierCostBreakdown {
	const tier = DAFEIYU_TIERS.find((item) => item.id === tierId) ?? DAFEIYU_TIERS[0];
	const prices = unitPricesByRegion[regionId];

	const computeAndStorageMonthly =
		MONTHLY_HOURS *
		(tier.cpuCores * prices.cpuCoreHour +
			tier.memoryGiB * prices.memoryGiBHour +
			tier.storageGiB * prices.storageGiBHour);
	const portMonthly = MONTHLY_HOURS * tier.ports * prices.portHour;
	const monthlyTotal = computeAndStorageMonthly + portMonthly;
	const dailyAverage = monthlyTotal / MONTHLY_DAYS;
	const creditCoverageDays = Math.floor(DAFEIYU_CREDIT_CNY / dailyAverage);

	return {
		tier,
		regionId,
		computeAndStorageMonthly,
		portMonthly,
		monthlyTotal,
		dailyAverage,
		creditCoverageDays,
	};
}

export const ASTRBOT_BASIC_BJA_COST: TierCostBreakdown = calculateTierCost('astrbot-basic', 'bja');
export const ASTRBOT_BASIC_BJA_ESTIMATED_MONTHLY = formatEstimatedMonthlyPrice(ASTRBOT_BASIC_BJA_COST.monthlyTotal);

export function calculateStudentFreeCoverage(dailyAverage: number, invitedFriends: number): StudentFreeCoverage {
	const safeFriends = Math.max(0, Math.floor(invitedFriends));
	const inviteBonusCny = safeFriends * DAFEIYU_INVITE_BONUS_CNY;
	const totalBalanceCny = DAFEIYU_CREDIT_CNY + inviteBonusCny;
	const totalDays = Math.floor(totalBalanceCny / dailyAverage);
	const totalMonths = totalDays / MONTHLY_DAYS;

	return {
		invitedFriends: safeFriends,
		inviteBonusCny,
		totalBalanceCny,
		totalDays,
		totalMonths,
	};
}
