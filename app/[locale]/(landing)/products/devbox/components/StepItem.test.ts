import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const stepItemSource = readFileSync(new URL('./StepItem.tsx', import.meta.url), 'utf8');

test('StepItem tag rows wrap within narrow mobile columns', () => {
	const tagRows = stepItemSource.match(/className='[^']*items-end gap-2 sm:self-end'/g) ?? [];

	assert.equal(tagRows.length, 2, 'StepItem must keep one tag row for each variant');
	for (const tagRow of tagRows) {
		assert.ok(tagRow.includes('max-w-full'), 'StepItem tag rows must be clamped to their parent width');
		assert.ok(tagRow.includes('flex-wrap'), 'StepItem tag rows must wrap instead of overflowing');
		assert.equal(
			tagRow.includes('shrink-0'),
			false,
			'StepItem tag rows must not preserve an unwrappable max-content width',
		);
	}
});
