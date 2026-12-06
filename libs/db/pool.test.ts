import assert from 'node:assert/strict';
import test from 'node:test';
import { createPoolRegistry, parsePoolMax } from './pool-config.ts';

test('parsePoolMax defaults to 5 when unset and accepts integers 3..20', () => {
	assert.equal(parsePoolMax(undefined), 5);
	assert.equal(parsePoolMax(''), 5);
	assert.equal(parsePoolMax('3'), 3);
	assert.equal(parsePoolMax('12'), 12);
	assert.equal(parsePoolMax('20'), 20);
});

test('parsePoolMax throws on out-of-range or non-integer values', () => {
	for (const bad of ['0', '1', '2', '21', '5.5', 'abc', '-5']) {
		assert.throws(() => parsePoolMax(bad), /PG_POOL_MAX/);
	}
});

test('createPoolRegistry deduplicates identical DSNs and isolates distinct DSNs', async () => {
	const created: Array<{ dsn: string; max: number; closed: boolean }> = [];
	const registry = createPoolRegistry(
		(dsn, max) => {
			const pool = { dsn, max, closed: false };
			created.push(pool);
			return pool;
		},
		async (pool) => {
			pool.closed = true;
		},
	);
	const a = registry.get('postgres://host/db1', '8');
	const b = registry.get('postgres://host/db1', '8');
	const c = registry.get('postgres://host/db2', '8');
	assert.equal(a, b);
	assert.notEqual(a, c);
	assert.equal(registry.size(), 2);
	assert.equal(created[0]?.max, 8);
	await registry.closeAll();
	assert.equal(registry.size(), 0);
	assert.ok(created.every((p) => p.closed));
});
