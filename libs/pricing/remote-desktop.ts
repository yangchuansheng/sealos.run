import {
	HOURS_PER_DAY,
	MIGRATION_REGION_META,
	MONTHLY_DAYS,
	MONTHLY_HOURS,
	ZEABUR_CREDIT_CNY,
} from './migrate-from-zeabur.ts';
import { type RegionId, unitPricesByRegion } from './payg-prices.ts';

export type RemoteDesktopPresetId = 'rustdesk-relay' | 'crossdesk-server';

export interface RemoteDesktopPreset<TId extends RemoteDesktopPresetId = RemoteDesktopPresetId> {
	id: TId;
	templateSlug: 'rustdesk' | 'crossdesk';
	label: string;
	cpuCores: number;
	memoryGiB: number;
	storageGiB: number;
	storageLabel: string;
	ports: number;
	specSummary: string;
}

const REMOTE_DESKTOP_PRESET_MAP: { readonly [K in RemoteDesktopPresetId]: RemoteDesktopPreset<K> } = {
	'rustdesk-relay': {
		id: 'rustdesk-relay',
		templateSlug: 'rustdesk',
		label: 'RustDesk 会合 + 中继服务端',
		cpuCores: 0.5,
		memoryGiB: 128 / 1024,
		storageGiB: 256 / 1024,
		storageLabel: '256Mi',
		ports: 6,
		specSummary: '500m CPU · 128Mi 内存 · 256Mi 持久卷 · 6 个公网端口',
	},
	'crossdesk-server': {
		id: 'crossdesk-server',
		templateSlug: 'crossdesk',
		label: 'CrossDesk 信令 + Coturn + 后台',
		cpuCores: 0.7,
		memoryGiB: 256 / 1024,
		storageGiB: 1,
		storageLabel: '1Gi',
		ports: 4,
		specSummary: '700m CPU · 256Mi 内存 · 1Gi 持久卷 · 4 个公网端口',
	},
};

export const REMOTE_DESKTOP_PRESETS: readonly RemoteDesktopPreset[] = [
	REMOTE_DESKTOP_PRESET_MAP['rustdesk-relay'],
	REMOTE_DESKTOP_PRESET_MAP['crossdesk-server'],
];

export interface RemoteDesktopCostBreakdown {
	preset: RemoteDesktopPreset;
	regionId: RegionId;
	regionLabel: string;
	regionFullLabel: string;
	computeAndStorageMonthly: number;
	portMonthly: number;
	monthlyTotal: number;
	dailyAverage: number;
	creditCoverageDays: number;
	creditCoverageHours: number;
}

export function calculateRemoteDesktopCost(
	presetId: RemoteDesktopPresetId,
	regionId: RegionId,
): RemoteDesktopCostBreakdown {
	const preset = REMOTE_DESKTOP_PRESET_MAP[presetId];
	const prices = unitPricesByRegion[regionId];
	const regionShort = MIGRATION_REGION_META[regionId].shortLabel;

	const computeAndStorageMonthly =
		MONTHLY_HOURS *
		(preset.cpuCores * prices.cpuCoreHour +
			preset.memoryGiB * prices.memoryGiBHour +
			preset.storageGiB * prices.storageGiBHour);
	const portMonthly = MONTHLY_HOURS * preset.ports * prices.portHour;
	const monthlyTotal = computeAndStorageMonthly + portMonthly;
	const dailyAverage = monthlyTotal / MONTHLY_DAYS;
	const exactDays = ZEABUR_CREDIT_CNY / dailyAverage;

	return {
		preset,
		regionId,
		regionLabel: `${regionShort}区`,
		regionFullLabel: `${regionShort}可用区`,
		computeAndStorageMonthly,
		portMonthly,
		monthlyTotal,
		dailyAverage,
		creditCoverageDays: Math.floor(exactDays),
		creditCoverageHours: Math.floor(exactDays * HOURS_PER_DAY),
	};
}

export function getNetworkPricePerGiB(regionId: RegionId): number {
	return unitPricesByRegion[regionId].networkGiB * 1024;
}
