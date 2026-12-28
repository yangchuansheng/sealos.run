import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

test('instrumentation registers monitoring scheduler only inside the production nodejs runtime branch', async () => {
	const source = await fs.readFile(new URL('../../instrumentation.ts', import.meta.url), 'utf8');
	const guardIndex = source.indexOf("process.env['NEXT_RUNTIME'] !== 'nodejs'");
	const prodGuardIndex = source.indexOf("process.env['NODE_ENV'] !== 'production'");
	const schedulerCallIndex = source.indexOf('startMonitoringScheduler()');
	const schedulerImportIndex = source.indexOf("import('./libs/monitoring/scheduler.ts')");

	assert.ok(
		guardIndex > -1 && prodGuardIndex > -1,
		'instrumentation must keep the nodejs + production early return guard',
	);
	assert.ok(
		schedulerImportIndex > guardIndex && schedulerImportIndex > prodGuardIndex,
		'scheduler import must follow runtime guards',
	);
	assert.ok(schedulerCallIndex > schedulerImportIndex, 'scheduler must be started right after importing it');
});
