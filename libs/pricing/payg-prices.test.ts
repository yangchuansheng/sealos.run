import assert from 'node:assert/strict';
import test from 'node:test';
import { formatCreditCoverage } from './payg-prices.ts';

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
