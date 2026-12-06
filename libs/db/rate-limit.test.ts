import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import { checkRateLimit, hashRateLimitKey, parseRateLimitSecret, purgeExpiredRateLimits } from './rate-limit.ts';

const databaseUrl = process.env['TEST_DATABASE_URL'] ?? process.env['SHOWCASE_TEST_DATABASE_URL'];
const validSecret = 'a'.repeat(32);

test('parseRateLimitSecret rejects empty or <32-byte secrets and accepts >=32 bytes', () => {
	assert.equal(parseRateLimitSecret(undefined), null);
	assert.equal(parseRateLimitSecret(''), null);
	assert.equal(parseRateLimitSecret('a'.repeat(31)), null);
	assert.equal(parseRateLimitSecret(validSecret), validSecret);
});

test('hashRateLimitKey produces deterministic 64-char hex scoped by both secret and scope', () => {
	const h1 = hashRateLimitKey(validSecret, 'showcase_vote', '192.0.2.1');
	const h2 = hashRateLimitKey(validSecret, 'showcase_vote', '192.0.2.1');
	const h3 = hashRateLimitKey(validSecret, 'blog_views_ip', '192.0.2.1');
	const h4 = hashRateLimitKey('b'.repeat(32), 'showcase_vote', '192.0.2.1');
	assert.match(h1, /^[0-9a-f]{64}$/);
	assert.equal(h1, h2);
	assert.notEqual(h1, h3);
	assert.notEqual(h1, h4);
	assert.throws(() => hashRateLimitKey('short', 'showcase_vote', '192.0.2.1'), /32/);
});

test('checkRateLimit issues a PG clock_timestamp() UPSERT and evaluates count against limit', async () => {
	let lastSql = '';
	let lastValues: unknown[] | undefined;
	let calls = 0;
	const db = {
		async query(text: string, values?: unknown[]) {
			lastSql = text;
			lastValues = values;
			calls += 1;
			return { rows: [{ count: calls }] };
		},
	};
	const keyHash = hashRateLimitKey(validSecret, 'showcase_vote', '192.0.2.1');
	const first = await checkRateLimit(db, { scope: 'showcase_vote', keyHash, limit: 2, windowSeconds: 60 });
	const second = await checkRateLimit(db, { scope: 'showcase_vote', keyHash, limit: 2, windowSeconds: 60 });
	const third = await checkRateLimit(db, { scope: 'showcase_vote', keyHash, limit: 2, windowSeconds: 60 });
	assert.match(lastSql, /clock_timestamp\(\)/);
	assert.match(lastSql, /on conflict/i);
	assert.deepEqual(lastValues, ['showcase_vote', keyHash, 60]);
	assert.deepEqual(first, { allowed: true, count: 1 });
	assert.deepEqual(second, { allowed: true, count: 2 });
	assert.deepEqual(third, { allowed: false, count: 3 });
});

test('purgeExpiredRateLimits executes bounded ctid DELETE with default batchSize 500', async () => {
	let capturedSql = '';
	let capturedValues: unknown[] | undefined;
	const db = {
		async query(text: string, values?: unknown[]) {
			capturedSql = text;
			capturedValues = values;
			return { rows: [{ '?column?': 1 }, { '?column?': 1 }] };
		},
	};
	const deleted = await purgeExpiredRateLimits(db);
	assert.equal(deleted, 2);
	assert.match(capturedSql, /ctid\s+in/i);
	assert.match(capturedSql, /limit\s+\$1/i);
	assert.deepEqual(capturedValues, [500]);
	await assert.rejects(() => purgeExpiredRateLimits(db, 0), /batchSize/);
});

test(
	'checkRateLimit enforces exact limit under concurrent PG requests and uses PG clock_timestamp()',
	{ skip: !databaseUrl },
	async () => {
		const ddl = await readFile(new URL('../../db/platform.sql', import.meta.url), 'utf8');
		const pool = new pg.Pool({ connectionString: databaseUrl, max: 6 });
		try {
			await pool.query(ddl);
			const keyHash = hashRateLimitKey(validSecret, 'test_concurrent', `ip-${Date.now()}`);
			const results = await Promise.all(
				Array.from({ length: 5 }, () =>
					checkRateLimit(pool, { scope: 'test_concurrent', keyHash, limit: 3, windowSeconds: 60 }),
				),
			);
			assert.equal(results.filter((r) => r.allowed).length, 3);
			assert.equal(results.filter((r) => !r.allowed).length, 2);
			const client = await pool.connect();
			try {
				await client.query('begin');
				const at = (iso: string) => ({
					query: (text: string, values?: unknown[]) =>
						client.query(text.replaceAll('clock_timestamp()', `timestamptz '${iso}'`), values),
				});
				const kClock = hashRateLimitKey(validSecret, 'test_clock', `ip-${Date.now()}`);
				assert.equal(
					(
						await checkRateLimit(at('2026-12-04 10:00:59+00'), {
							scope: 'test_clock',
							keyHash: kClock,
							limit: 1,
							windowSeconds: 60,
						})
					).allowed,
					true,
				);
				assert.equal(
					(
						await checkRateLimit(at('2026-12-04 10:00:59.9+00'), {
							scope: 'test_clock',
							keyHash: kClock,
							limit: 1,
							windowSeconds: 60,
						})
					).allowed,
					false,
				);
				assert.equal(
					(
						await checkRateLimit(at('2026-12-04 10:01:00+00'), {
							scope: 'test_clock',
							keyHash: kClock,
							limit: 1,
							windowSeconds: 60,
						})
					).allowed,
					true,
				);
				await client.query(
					"insert into site_rate_limits (scope, key_hash, window_start, count, expires_at) values ('test_purge', 'expired', 1, 1, now() - interval '1 minute')",
				);
				assert.ok((await purgeExpiredRateLimits(client)) >= 1);
				await client.query('rollback');
			} finally {
				client.release();
			}
			await pool.query("delete from site_rate_limits where scope = 'test_concurrent'");
		} finally {
			await pool.end();
		}
	},
);
