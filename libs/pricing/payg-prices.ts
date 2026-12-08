export const GiB_BYTES = 1024 ** 3;
export const MiB_BYTES = 1024 ** 2;
export const MONTHLY_HOURS = 720;
export const MONTHLY_DAYS = 30;

export type RegionId = 'hzh' | 'bja' | 'gzg' | 'sgp';

export interface UnitPrices {
	/** ¥ per core-hour */
	cpuCoreHour: number;
	/** ¥ per GiB-hour */
	memoryGiBHour: number;
	/** ¥ per GiB-hour */
	storageGiBHour: number;
	/** ¥ per port-hour */
	portHour: number;
	/** ¥ per MiB traffic (legacy field name kept for compatibility; multiply by 1024 for ¥/GiB) */
	networkGiB: number;
}

export const unitPricesByRegion: Record<RegionId, UnitPrices> = {
	hzh: {
		cpuCoreHour: 0.027671,
		memoryGiBHour: 0.013956,
		storageGiBHour: 0.000846,
		portHour: 0.0139,
		networkGiB: 0.000781,
	},
	bja: {
		cpuCoreHour: 0.017125,
		memoryGiBHour: 0.008637,
		storageGiBHour: 0.000523,
		portHour: 0.007,
		networkGiB: 0.000781,
	},
	gzg: {
		cpuCoreHour: 0.01742,
		memoryGiBHour: 0.008786,
		storageGiBHour: 0.000532,
		portHour: 0.007,
		networkGiB: 0.000781,
	},
	sgp: {
		cpuCoreHour: 0.067,
		memoryGiBHour: 0.033792,
		storageGiBHour: 0.002048,
		portHour: 0.0139,
		networkGiB: 0.000781,
	},
};

const unitPriceCnyFormatter = new Intl.NumberFormat('zh-CN', {
	style: 'currency',
	currency: 'CNY',
	currencyDisplay: 'narrowSymbol',
	minimumFractionDigits: 0,
	maximumFractionDigits: 6,
});

export interface RegionPricingSummary {
	regionId: RegionId;
	prices: UnitPrices;
}

export function getLowestCpuRegion(): RegionPricingSummary {
	const entries = Object.entries(unitPricesByRegion) as Array<[RegionId, UnitPrices]>;
	const first = entries[0];
	if (!first) {
		throw new Error('unitPricesByRegion must define at least one region');
	}
	let lowest: RegionPricingSummary = { regionId: first[0], prices: first[1] };
	for (const [regionId, prices] of entries.slice(1)) {
		if (prices.cpuCoreHour < lowest.prices.cpuCoreHour) {
			lowest = { regionId, prices };
		}
	}
	return lowest;
}

export function formatUnitPriceCny(value: number): string {
	return unitPriceCnyFormatter.format(value);
}

export function formatCny(value: number): string {
	return `¥${value.toFixed(2)}`;
}

export function formatEstimatedMonthlyPrice(value: number): string {
	return `预估 ${formatCny(value)}/月起`;
}

export function formatCreditCoverage(creditCny: number, perHour: number): string {
	if (!Number.isFinite(creditCny) || !Number.isFinite(perHour) || creditCny <= 0 || perHour <= 0) {
		return '';
	}
	const totalHours = creditCny / perHour;
	if (totalHours >= 24) {
		return `${Math.floor(totalHours / 24)} 天`;
	}
	if (totalHours >= 1) {
		return `${Math.floor(totalHours)} 小时`;
	}
	return '不足 1 小时';
}

export interface ComputeCostBenchmarkInput {
	label: string;
	monthlyPrice: number;
	estimated?: boolean;
}

export interface ComputeCostComparisonItem {
	label: string;
	price: number;
	estimated: boolean;
	barWidthPct: number;
}

export interface ComputeCostComparison {
	regionId: RegionId;
	cpuCores: number;
	memoryGiB: number;
	sealosMonthly: number;
	maxPrice: number;
	minSavingsPercent: number | null;
	items: readonly ComputeCostComparisonItem[];
}

export function buildComputeCostComparison(params: {
	regionId: RegionId;
	cpuCores: number;
	memoryGiB: number;
	sealosLabel: string;
	benchmarks: readonly ComputeCostBenchmarkInput[];
}): ComputeCostComparison {
	const { regionId, cpuCores, memoryGiB, sealosLabel, benchmarks } = params;
	if (!Number.isFinite(cpuCores) || cpuCores < 0 || !Number.isFinite(memoryGiB) || memoryGiB < 0) {
		throw new RangeError('cpuCores and memoryGiB must be finite non-negative numbers');
	}
	if (benchmarks.length === 0) {
		throw new RangeError('benchmarks must contain at least one comparison entry');
	}
	for (const benchmark of benchmarks) {
		if (!Number.isFinite(benchmark.monthlyPrice) || benchmark.monthlyPrice <= 0) {
			throw new RangeError(`benchmark "${benchmark.label}" monthlyPrice must be a finite positive number`);
		}
	}

	const prices = unitPricesByRegion[regionId];
	const sealosMonthly = Math.round(
		MONTHLY_HOURS * (cpuCores * prices.cpuCoreHour + memoryGiB * prices.memoryGiBHour),
	);
	const minBenchmarkPrice = Math.min(...benchmarks.map((item) => item.monthlyPrice));
	const maxPrice = Math.max(sealosMonthly, ...benchmarks.map((item) => item.monthlyPrice));
	const rawSavingsPercent = Math.floor(((minBenchmarkPrice - sealosMonthly) / minBenchmarkPrice) * 100);
	const minSavingsPercent = rawSavingsPercent > 0 ? rawSavingsPercent : null;

	const toItem = (label: string, price: number, estimated: boolean): ComputeCostComparisonItem => ({
		label,
		price,
		estimated,
		barWidthPct: (price / maxPrice) * 100,
	});

	return {
		regionId,
		cpuCores,
		memoryGiB,
		sealosMonthly,
		maxPrice,
		minSavingsPercent,
		items: [
			...benchmarks.map((benchmark) =>
				toItem(benchmark.label, benchmark.monthlyPrice, benchmark.estimated ?? false),
			),
			toItem(sealosLabel, sealosMonthly, true),
		],
	};
}
