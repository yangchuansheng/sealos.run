import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import * as auth from './auth.ts';

test('login return paths stay within the showcase', () => {
	assert.equal(typeof auth.safeReturnPath, 'function');
	assert.equal(auth.safeReturnPath('/showcase/rec123?page=2'), '/showcase/rec123?page=2');
	assert.equal(auth.safeReturnPath('/zh/showcase?q=a'), '/zh/showcase?q=a');
	for (const invalid of [
		null,
		'',
		'https://evil.example/',
		'//evil.example/',
		'/\\evil.example/',
		'/other',
		'/showcase/../api',
		'/showcase#fragment',
		'/showcase\n',
	]) {
		assert.equal(auth.safeReturnPath(invalid), null);
	}
});

test('OAuth configuration rejects insecure or incomplete deployment settings', () => {
	assert.equal(typeof auth.parseAuthConfig, 'function');
	const env = {
		SHOWCASE_AUTH_ORIGIN: 'https://bja.sealos.run',
		SHOWCASE_AUTH_CLIENT_ID: 'showcase',
		SHOWCASE_AUTH_CALLBACK_URL: 'https://sealos.run/api/showcase/auth/callback',
		SHOWCASE_AUTH_SECRET: 'a-strong-secret-at-least-32-characters',
		NODE_ENV: 'production',
	};
	assert.ok(auth.parseAuthConfig(env));
	assert.equal(auth.parseAuthConfig({ ...env, SHOWCASE_VOTING_DISABLED: '1' }), null);
	assert.equal(auth.parseAuthConfig({ ...env, SHOWCASE_AUTH_SECRET: 'short' }), null);
	assert.equal(auth.parseAuthConfig({ ...env, SHOWCASE_AUTH_CLIENT_ID: '' }), null);
	assert.equal(auth.parseAuthConfig({ ...env, SHOWCASE_AUTH_ORIGIN: 'http://bja.sealos.run' }), null);
	assert.equal(auth.parseAuthConfig({ ...env, SHOWCASE_AUTH_CALLBACK_URL: 'https://sealos.run/another' }), null);
	assert.equal(
		auth.parseAuthConfig({
			...env,
			SHOWCASE_AUTH_CALLBACK_URL: 'https://user:pass@sealos.run/api/showcase/auth/callback',
		}),
		null,
	);
});

test('login attempts bind state and PKCE to a signed, expiring cookie', () => {
	assert.equal(typeof auth.createLoginAttempt, 'function');
	const secret = 'a-strong-secret-at-least-32-characters';
	const attempt = auth.createLoginAttempt(secret, '/showcase/rec123', 1_000);
	const decoded = auth.readLoginAttempt(attempt.cookie, secret, attempt.state, 1_001);
	assert.ok(decoded);
	assert.equal(decoded.returnTo, '/showcase/rec123');
	assert.match(decoded.verifier, /^[A-Za-z0-9_-]{43,128}$/);
	assert.equal(attempt.challenge, createHash('sha256').update(decoded.verifier).digest('base64url'));
	assert.equal(auth.readLoginAttempt(attempt.cookie, secret, 'wrong-state', 1_001), null);
	assert.equal(auth.readLoginAttempt(`${attempt.cookie}x`, secret, attempt.state, 1_001), null);
	assert.equal(auth.readLoginAttempt(attempt.cookie, secret, attempt.state, 1_601), null);
});

test('signed sessions reject altered, expired and unrelated cookies', () => {
	assert.equal(typeof auth.createSession, 'function');
	const secret = 'a-strong-secret-at-least-32-characters';
	const uid = 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643';
	const cookie = auth.createSession(secret, uid, 2_000, 1_000);
	assert.equal(auth.readSession(cookie, secret, 1_001), uid);
	assert.equal(auth.readSession(`${cookie}x`, secret, 1_001), null);
	assert.equal(auth.readSession(cookie, `${secret}x`, 1_001), null);
	assert.equal(auth.readSession(cookie, secret, 2_000), null);
	const attempt = auth.createLoginAttempt(secret, '/showcase', 1_000);
	assert.equal(auth.readSession(attempt.cookie, secret, 1_001), null);
});

test('trusted Sealos token response must contain the expected client, account and expiry', () => {
	assert.equal(typeof auth.accountFromTrustedTokenResponse, 'function');
	const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
	const uid = 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643';
	const token = (claims: Record<string, unknown>) =>
		`${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.signature`;
	const claims = { sub: uid, client_id: 'website-client', token_type: 'access_token', exp: 2_000 };
	const response = (payload: Record<string, unknown>) => ({ token_type: 'Bearer', access_token: token(payload) });
	assert.deepEqual(auth.accountFromTrustedTokenResponse(response(claims), 'website-client', 1_000), {
		uid,
		name: null,
		expiresAt: 2_000,
	});
	for (const invalid of [
		response({ ...claims, sub: 'not-an-account' }),
		response({ ...claims, client_id: 'other' }),
		response({ ...claims, token_type: 'refresh_token' }),
		response({ ...claims, exp: 999 }),
		{ token_type: 'Bearer', access_token: 'not-a-token' },
	]) {
		assert.equal(auth.accountFromTrustedTokenResponse(invalid, 'website-client', 1_000), null);
	}
});

test('display names prefer preferred_username, fall back to user_id and stay within 64 characters', () => {
	const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
	const uid = 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643';
	const response = (extra: Record<string, unknown>) => ({
		token_type: 'Bearer',
		access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
			sub: uid,
			client_id: 'website-client',
			token_type: 'access_token',
			exp: 2_000,
			...extra,
		})}.signature`,
	});
	const nameOf = (extra: Record<string, unknown>) =>
		auth.accountFromTrustedTokenResponse(response(extra), 'website-client', 1_000)?.name;

	assert.equal(nameOf({ preferred_username: '  小明  ', user_id: 'user-2' }), '小明');
	assert.equal(nameOf({ preferred_username: '   ', user_id: '  user-2  ' }), 'user-2');
	assert.equal(nameOf({ preferred_username: '', user_id: '' }), null);
	assert.equal(nameOf({ preferred_username: 42, user_id: 'user-3' }), 'user-3');
	assert.equal(nameOf({}), null);

	assert.equal(nameOf({ preferred_username: 'a\u0000b\u001fc\u007f' }), 'abc');
	const long = nameOf({ preferred_username: '名'.repeat(100) });
	assert.ok(long);
	assert.equal([...long].length, 64);
	const emoji = nameOf({ preferred_username: '😀'.repeat(80) });
	assert.ok(emoji);
	assert.equal([...emoji].length, 64);
});

test('sessions carry an optional display name and still accept legacy cookies', () => {
	const secret = 'a-strong-secret-at-least-32-characters';
	const uid = 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643';
	const named = auth.createSession(secret, uid, 2_000, 1_000, '  小明\u0000  ');
	assert.deepEqual(auth.readSessionAccount(named, secret, 1_001), { uid, name: '小明' });
	assert.equal(auth.readSession(named, secret, 1_001), uid);
	assert.deepEqual(auth.readSessionAccount(auth.createSession(secret, uid, 2_000, 1_000), secret, 1_001), {
		uid,
		name: null,
	});
	assert.deepEqual(auth.readSessionAccount(auth.createSession(secret, uid, 2_000, 1_000, '  '), secret, 1_001), {
		uid,
		name: null,
	});

	const legacyPayload = Buffer.from(JSON.stringify({ uid, exp: 2_000 })).toString('base64url');
	const legacy = `${legacyPayload}.${createHmac('sha256', secret).update(`session:${legacyPayload}`).digest('base64url')}`;
	assert.deepEqual(auth.readSessionAccount(legacy, secret, 1_001), { uid, name: null });
	assert.equal(auth.readSessionAccount(`${legacy}x`, secret, 1_001), null);
	assert.equal(auth.readSessionAccount(legacy, `${secret}x`, 1_001), null);
	assert.equal(auth.readSessionAccount(legacy, secret, 2_000), null);
	assert.equal(auth.readSessionAccount(legacy, secret, 1_001)?.name, null);

	const bounded = auth.readSessionAccount(
		auth.createSession(secret, uid, 2_000, 1_000, '😀'.repeat(80)),
		secret,
		1_001,
	);
	assert.ok(bounded?.name);
	assert.equal([...bounded.name].length, 64);
});

test('callback errors stay within known codes and safe showcase paths', () => {
	assert.equal(auth.parseAuthError('expired'), 'expired');
	assert.equal(auth.parseAuthError('failed'), 'failed');
	for (const invalid of [null, '', 'other', 'EXPIRED', 'expired ']) {
		assert.equal(auth.parseAuthError(invalid), null);
	}

	const kept = auth.buildAuthErrorUrl('https://sealos.cn', '/zh/showcase?q=abc&page=2', 'failed');
	assert.equal(kept.origin, 'https://sealos.cn');
	assert.equal(kept.pathname, '/zh/showcase');
	assert.equal(kept.searchParams.get('q'), 'abc');
	assert.equal(kept.searchParams.get('page'), '2');
	assert.equal(kept.searchParams.get('authError'), 'failed');

	const replaced = auth.buildAuthErrorUrl('https://sealos.cn', '/showcase?authError=expired&page=3', 'failed');
	assert.deepEqual(replaced.searchParams.getAll('authError'), ['failed']);
	assert.equal(replaced.searchParams.get('page'), '3');

	for (const invalid of [null, '', 'https://evil.example/', '//evil.example/', '/other']) {
		const reset = auth.buildAuthErrorUrl('https://sealos.cn', invalid, 'expired');
		assert.equal(reset.origin, 'https://sealos.cn');
		assert.equal(reset.pathname, '/showcase');
		assert.equal(reset.searchParams.get('authError'), 'expired');
	}
});
