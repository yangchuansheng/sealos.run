import { formatCny, MONTHLY_DAYS, MONTHLY_HOURS, type RegionId, unitPricesByRegion } from '../pricing/payg-prices.ts';

export interface CompareSealosCostInput {
	regionId: RegionId;
	cpuCores: number;
	memoryGiB: number;
	storageGiB: number;
	ports: number;
}

export interface CompareSealosCostBreakdown {
	regionId: RegionId;
	computeAndStorageMonthly: number;
	portMonthly: number;
	monthlyTotal: number;
	dailyAverage: number;
	networkPerGiB: number;
	formattedMonthly: string;
	formattedBreakdown: string;
}

/**
 * Derive Sealos monthly PAYG estimates directly from `libs/pricing/payg-prices.ts`.
 * Externally exposed apps explicitly include public port charges (`ports >= 1`;
 * HTTPS/TLS certificates carry no extra fee) in alignment with `/docs/billing`.
 */
export function calculateCompareSealosMonthlyCost(input: CompareSealosCostInput): CompareSealosCostBreakdown {
	const prices = unitPricesByRegion[input.regionId];
	const computeAndStorageMonthly =
		MONTHLY_HOURS *
		(input.cpuCores * prices.cpuCoreHour +
			input.memoryGiB * prices.memoryGiBHour +
			input.storageGiB * prices.storageGiBHour);
	const portMonthly = MONTHLY_HOURS * input.ports * prices.portHour;
	const monthlyTotal = computeAndStorageMonthly + portMonthly;
	const dailyAverage = monthlyTotal / MONTHLY_DAYS;
	const networkPerGiB = prices.networkGiB * 1024;

	return {
		regionId: input.regionId,
		computeAndStorageMonthly,
		portMonthly,
		monthlyTotal,
		dailyAverage,
		networkPerGiB,
		formattedMonthly: `${formatCny(monthlyTotal)}/月`,
		formattedBreakdown:
			input.ports > 0
				? `算力存储 ${formatCny(computeAndStorageMonthly)} + ${input.ports} 个公网端口 ${formatCny(portMonthly)}`
				: `算力存储 ${formatCny(computeAndStorageMonthly)}`,
	};
}

/**
 * Official Railway published unit rates (verified 2026-12-10):
 * - vCPU: $20 / vCPU-month (docs.railway.com/platform/compare-to-vps)
 * - Memory: $10 / GB-month (docs.railway.com/platform/compare-to-vps)
 * - Volume: $0.15 / GB-month (docs.railway.com/reference/pricing/usage)
 */
export const RAILWAY_OFFICIAL_UNIT_RATES_USD = {
	vcpuPerMonth: 20,
	memoryGiBPerMonth: 10,
	volumeGiBPerMonth: 0.15,
	egressPerGiB: 0.05,
} as const;

export function calculateRailwaySustainedMonthlyUsd(input: {
	cpuCores: number;
	memoryGiB: number;
	storageGiB: number;
}): {
	cpuUsd: number;
	memoryUsd: number;
	volumeUsd: number;
	totalUsd: number;
	formattedMonthly: string;
} {
	const cpuUsd = input.cpuCores * RAILWAY_OFFICIAL_UNIT_RATES_USD.vcpuPerMonth;
	const memoryUsd = input.memoryGiB * RAILWAY_OFFICIAL_UNIT_RATES_USD.memoryGiBPerMonth;
	const volumeUsd = input.storageGiB * RAILWAY_OFFICIAL_UNIT_RATES_USD.volumeGiBPerMonth;
	const totalUsd = cpuUsd + memoryUsd + volumeUsd;

	return {
		cpuUsd,
		memoryUsd,
		volumeUsd,
		totalUsd,
		formattedMonthly: `$${totalUsd.toFixed(2)}/月`,
	};
}
