import assert from 'node:assert/strict';
import test from 'node:test';
import {
	buildComputeCostComparison,
	formatCreditCoverage,
	formatUnitPriceCny,
	getLowestCpuRegion,
	MONTHLY_HOURS,
	unitPricesByRegion,
} from './payg-prices.ts';

test('getLowestCpuRegion and formatUnitPriceCny derive lowest CPU region and exact unit price from SSOT', () => {
	const lowest = getLowestCpuRegion();
	assert.equal(lowest.regionId, 'bja');
	assert.equal(lowest.prices.cpuCoreHour, unitPricesByRegion.bja.cpuCoreHour);
	assert.equal(formatUnitPriceCny(unitPricesByRegion.bja.cpuCoreHour), '¥0.017125');
	assert.equal(formatUnitPriceCny(unitPricesByRegion.gzg.cpuCoreHour), '¥0.01742');
	assert.equal(formatUnitPriceCny(unitPricesByRegion.hzh.cpuCoreHour), '¥0.027671');
	assert.equal(formatUnitPriceCny(unitPricesByRegion.sgp.cpuCoreHour), '¥0.067');
});

test('formatCreditCoverage formats multi-day, sub-day hourly, and sub-hour coverage accurately without flooring at 1 day', () => {
	assert.equal(formatCreditCoverage(10, 0.150446), '2 天');
	assert.equal(formatCreditCoverage(10, 10 / 24), '1 天');
	assert.equal(formatCreditCoverage(10, 39.4 / 24), '6 小时');
	assert.equal(formatCreditCoverage(10, 1.232), '8 小时');
	assert.equal(formatCreditCoverage(10, 9.5), '1 小时');
	assert.equal(formatCreditCoverage(10, 12), '不足 1 小时');
	assert.equal(formatCreditCoverage(10, 0), '');
	assert.equal(formatCreditCoverage(0, 1), '');
});

test('buildComputeCostComparison derives Sealos estimate, bar widths, and minimum savings dynamically from unit prices', () => {
	const hzh4c16g = buildComputeCostComparison({
		regionId: 'hzh',
		cpuCores: 4,
		memoryGiB: 16,
		sealosLabel: 'Sealos · 按量计费',
		benchmarks: [
			{ label: 'Vendor A', monthlyPrice: 720 },
			{ label: 'Vendor B', monthlyPrice: 487 },
		],
	});
	const expectedHzh4c16g = Math.round(
		MONTHLY_HOURS * (4 * unitPricesByRegion.hzh.cpuCoreHour + 16 * unitPricesByRegion.hzh.memoryGiBHour),
	);
	assert.equal(hzh4c16g.sealosMonthly, expectedHzh4c16g);
	assert.equal(hzh4c16g.maxPrice, 720);
	assert.equal(hzh4c16g.minSavingsPercent, Math.floor(((487 - expectedHzh4c16g) / 487) * 100));
	assert.equal(hzh4c16g.items.length, 3);
	assert.equal(hzh4c16g.items[0]?.estimated, false);
	assert.equal(hzh4c16g.items[0]?.barWidthPct, 100);
	assert.equal(hzh4c16g.items[2]?.estimated, true);
	assert.equal(hzh4c16g.items[2]?.price, expectedHzh4c16g);
	assert.equal(hzh4c16g.items[2]?.barWidthPct, (expectedHzh4c16g / 720) * 100);

	// Verify savings and max-bar scaling adapt across arbitrary benchmark counts and regions
	const customComparison = buildComputeCostComparison({
		regionId: 'bja',
		cpuCores: 4,
		memoryGiB: 16,
		sealosLabel: 'Sealos (BJA)',
		benchmarks: [
			{ label: 'Provider X', monthlyPrice: 300, estimated: true },
			{ label: 'Provider Y', monthlyPrice: 500 },
			{ label: 'Provider Z', monthlyPrice: 420 },
		],
	});
	const expectedBja4c16g = Math.round(
		MONTHLY_HOURS * (4 * unitPricesByRegion.bja.cpuCoreHour + 16 * unitPricesByRegion.bja.memoryGiBHour),
	);
	assert.equal(customComparison.sealosMonthly, expectedBja4c16g);
	assert.equal(customComparison.maxPrice, 500);
	assert.equal(customComparison.minSavingsPercent, Math.floor(((300 - expectedBja4c16g) / 300) * 100));
	assert.equal(customComparison.items.length, 4);
	assert.equal(customComparison.items[0]?.estimated, true);
	assert.equal(customComparison.items[1]?.barWidthPct, 100);
	assert.equal(customComparison.items[3]?.barWidthPct, (expectedBja4c16g / 500) * 100);

	// When Sealos exceeds the cheapest benchmark, minSavingsPercent must be null instead of negative
	const sgpComparison = buildComputeCostComparison({
		regionId: 'sgp',
		cpuCores: 4,
		memoryGiB: 16,
		sealosLabel: 'Sealos · 按量计费',
		benchmarks: [
			{ label: 'Vendor A', monthlyPrice: 720 },
			{ label: 'Vendor B', monthlyPrice: 487 },
		],
	});
	assert.ok(sgpComparison.sealosMonthly > 487);
	assert.equal(sgpComparison.minSavingsPercent, null);
	assert.ok(
		sgpComparison.items.every(
			(item) => Number.isFinite(item.barWidthPct) && item.barWidthPct >= 0 && item.barWidthPct <= 100,
		),
	);

	// Zero compute with positive benchmark produces finite 0% bar for Sealos
	const zeroCompute = buildComputeCostComparison({
		regionId: 'hzh',
		cpuCores: 0,
		memoryGiB: 0,
		sealosLabel: 'Sealos · 按量计费',
		benchmarks: [{ label: 'Vendor A', monthlyPrice: 100 }],
	});
	assert.equal(zeroCompute.sealosMonthly, 0);
	assert.equal(zeroCompute.items[1]?.barWidthPct, 0);
});

test('buildComputeCostComparison rejects invalid compute inputs and empty or non-positive benchmarks', () => {
	assert.throws(
		() =>
			buildComputeCostComparison({
				regionId: 'hzh',
				cpuCores: 4,
				memoryGiB: 16,
				sealosLabel: 'Sealos',
				benchmarks: [],
			}),
		RangeError,
	);
	assert.throws(
		() =>
			buildComputeCostComparison({
				regionId: 'hzh',
				cpuCores: 0,
				memoryGiB: 0,
				sealosLabel: 'Sealos',
				benchmarks: [{ label: 'Zero', monthlyPrice: 0 }],
			}),
		RangeError,
	);
	assert.throws(
		() =>
			buildComputeCostComparison({
				regionId: 'hzh',
				cpuCores: 4,
				memoryGiB: 16,
				sealosLabel: 'Sealos',
				benchmarks: [{ label: 'Negative', monthlyPrice: -10 }],
			}),
		RangeError,
	);
	assert.throws(
		() =>
			buildComputeCostComparison({
				regionId: 'hzh',
				cpuCores: -1,
				memoryGiB: 16,
				sealosLabel: 'Sealos',
				benchmarks: [{ label: 'Valid', monthlyPrice: 100 }],
			}),
		RangeError,
	);
	assert.throws(
		() =>
			buildComputeCostComparison({
				regionId: 'hzh',
				cpuCores: 4,
				memoryGiB: Number.NaN,
				sealosLabel: 'Sealos',
				benchmarks: [{ label: 'Valid', monthlyPrice: 100 }],
			}),
		RangeError,
	);
});
