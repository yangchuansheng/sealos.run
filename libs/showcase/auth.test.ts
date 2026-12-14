import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import * as auth from './auth.ts';

test('login return paths stay within the showcase and vibegame', () => {
	assert.equal(typeof auth.safeReturnPath, 'function');
	assert.equal(auth.safeReturnPath('/showcase/rec123?page=2'), '/showcase/rec123?page=2');
	assert.equal(auth.safeReturnPath('/zh/showcase?q=a'), '/zh/showcase?q=a');
	assert.equal(auth.safeReturnPath('/vibegame/play/x'), '/vibegame/play/x');
	assert.equal(auth.safeReturnPath('/zh/vibegame'), '/zh/vibegame');
	for (const invalid of [
		null,
		'',
		'https://evil.example/',
		'//evil.com',
		'/\\evil.example/',
		'/other',
		'/showcase/../api',
		'/showcase#fragment',
		'/showcase\n',
		'/vibegame.evil.com',
		'/showcase.evil.com',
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
	const callback = 'https://sealos.run/api/showcase/auth/callback';
	const attempt = auth.createLoginAttempt(secret, '/showcase/rec123', callback, 1_000);
	const decoded = auth.readLoginAttempt(attempt.cookie, secret, attempt.state, 1_001);
	assert.ok(decoded);
	assert.equal(decoded.returnTo, '/showcase/rec123');
	assert.equal(decoded.callback, callback);
	assert.match(decoded.verifier, /^[A-Za-z0-9_-]{43,128}$/);
	assert.equal(attempt.challenge, createHash('sha256').update(decoded.verifier).digest('base64url'));
	assert.equal(auth.readLoginAttempt(attempt.cookie, secret, 'wrong-state', 1_001), null);
	assert.equal(auth.readLoginAttempt(`${attempt.cookie}x`, secret, attempt.state, 1_001), null);
	assert.equal(auth.readLoginAttempt(attempt.cookie, secret, attempt.state, 1_601), null);
	// A callback outside the configured list invalidates the attempt even with a valid signature.
	assert.equal(
		auth.readLoginAttempt(attempt.cookie, secret, attempt.state, 1_001, [
			'https://sealos.cn/api/showcase/auth/callback',
		]),
		null,
	);
	assert.ok(
		auth.readLoginAttempt(attempt.cookie, secret, attempt.state, 1_001, [
			'https://sealos.run/api/showcase/auth/callback',
		]),
	);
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
	const attempt = auth.createLoginAttempt(
		secret,
		'/showcase',
		'https://sealos.run/api/showcase/auth/callback',
		1_000,
	);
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
	// Accounts created by phone keep the phone number as their nickname; it must not be shown or stored whole.
	assert.equal(nameOf({ preferred_username: '13812345678' }), '138****5678');
	assert.equal(nameOf({ preferred_username: '12345678901' }), '12345678901');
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

test('trusted phone verify responses must carry a real account before a session is issued', () => {
	assert.equal(typeof auth.accountFromTrustedPhoneVerifyResponse, 'function');
	const uid = 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643';
	// Shape returned by getGlobalTokenSvc in the cloud's desktop backend.
	const response = (data: unknown) => ({ code: 200, message: 'Successfully', data });
	const valid = response({
		token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.sig',
		user: { name: '  小明\u0000  ', avatar: '', userUid: 'C85CD505-FB10-4FF9-A8F4-4BA89FBE6643' },
		needInit: false,
	});
	assert.deepEqual(auth.accountFromTrustedPhoneVerifyResponse(valid), { uid, name: '小明' });
	assert.deepEqual(
		auth.accountFromTrustedPhoneVerifyResponse(response({ token: 't', user: { userUid: uid }, needInit: true })),
		{ uid, name: null },
	);
	assert.deepEqual(
		auth.accountFromTrustedPhoneVerifyResponse(
			response({ token: 't', user: { userUid: uid, name: '13812345678' } }),
		),
		{ uid, name: '138****5678' },
	);

	for (const invalid of [
		response({ token: 't', user: { userUid: 'not-an-account' } }),
		response({ token: 't' }),
		response({ token: '', user: { userUid: uid } }),
		response({ user: { userUid: uid } }),
		{ code: 401, message: 'Account banned', data: null },
		{ code: 401, message: 'Unauthorized', data: null },
		{ code: 40000, message: 'Unauthorized', data: { error: 'OAUTH_PROVIDER_CONFLICT' } },
		{ code: 200, message: 'Successfully', data: null },
		{ data: { token: 't', user: { userUid: uid } } },
		null,
		'ok',
	]) {
		assert.equal(auth.accountFromTrustedPhoneVerifyResponse(invalid), null);
	}
});

test('phone sms challenges carry a UUID challenge id and the resend timing', () => {
	assert.equal(typeof auth.phoneChallengeFromCloudResponse, 'function');
	// Shape returned by sendSmsCodeResp in the cloud's desktop backend.
	const challengeId = '6f1a2b3c-4d5e-4f60-8a7b-9c0d1e2f3a4b';
	assert.deepEqual(
		auth.phoneChallengeFromCloudResponse({
			code: 200,
			message: 'successfully',
			data: { challengeId, expiresIn: 300, resendAfter: 60 },
		}),
		{ challengeId, expiresIn: 300, resendAfter: 60 },
	);
	for (const invalid of [
		{ code: 409, message: 'captcha verification failed', data: { result: false, code: 'T001' } },
		{ code: 200, message: 'successfully', data: { challengeId: 'not-a-uuid', expiresIn: 300, resendAfter: 60 } },
		{ code: 200, message: 'successfully', data: { challengeId } },
		{ code: 200, message: 'successfully', data: null },
		null,
	]) {
		assert.equal(auth.phoneChallengeFromCloudResponse(invalid), null);
	}
});

test('cloud rejections keep the real status class and retry details', () => {
	assert.equal(typeof auth.phoneCloudRejection, 'function');
	const upstream = { status: 502, reason: 'upstream' };
	// Exact bodies from the cloud's sms middleware and token service; every one arrives as HTTP 200.
	assert.deepEqual(auth.phoneCloudRejection({ code: 400, message: 'phoneNumbers is invalid', data: null }), {
		status: 400,
		reason: 'invalid',
	});
	assert.deepEqual(auth.phoneCloudRejection({ code: 401, message: 'Account banned', data: null }), {
		status: 401,
		reason: 'unauthorized',
	});
	assert.deepEqual(
		auth.phoneCloudRejection({
			code: 409,
			message: 'captcha verification failed',
			data: { result: false, code: 'T001' },
		}),
		{ status: 400, reason: 'captcha' },
	);
	assert.deepEqual(
		auth.phoneCloudRejection({
			code: 409,
			message: 'Verification code has expired',
			data: { error: 'expired_code' },
		}),
		{ status: 400, reason: 'expired_code' },
	);
	assert.deepEqual(
		auth.phoneCloudRejection({
			code: 409,
			message: 'Verification code is incorrect',
			data: { error: 'invalid_code', remainingAttempts: 3 },
		}),
		{ status: 400, reason: 'invalid_code', remainingAttempts: 3 },
	);
	assert.deepEqual(
		auth.phoneCloudRejection({
			code: 429,
			message: 'Verification code sending is rate limited',
			data: { error: 'send_rate_limited', retryAfter: 42 },
		}),
		{ status: 429, reason: 'send_rate_limited', retryAfter: 42 },
	);
	assert.deepEqual(
		auth.phoneCloudRejection({
			code: 429,
			message: 'Verification attempts exhausted',
			data: { error: 'attempts_exhausted', remainingAttempts: 0, retryAfter: 900 },
		}),
		{ status: 429, reason: 'attempts_exhausted', retryAfter: 900 },
	);
	// Server-side failures and unknown envelopes are upstream errors, never user errors.
	for (const invalid of [
		{ code: 500, message: 'SMS sending failed', data: null },
		{ code: 500, message: 'not support', data: null },
		{ code: 40000, message: 'Unauthorized', data: { error: 'OAUTH_PROVIDER_CONFLICT' } },
		{ code: 409, message: 'new shape', data: { error: 'something_new' } },
		{ code: 409, message: 'no data' },
		{ code: 429, message: 'limited', data: null },
		{ code: 200, message: 'Successfully', data: {} },
		{ code: '409', message: 'string code' },
		null,
		'error',
	]) {
		assert.deepEqual(auth.phoneCloudRejection(invalid), upstream);
	}
});

test('phone login configuration needs the auth origin and a captcha scene id', () => {
	assert.equal(typeof auth.parsePhoneLoginConfig, 'function');
	const oauth = {
		SHOWCASE_AUTH_ORIGIN: 'https://bja.sealos.run',
		SHOWCASE_AUTH_CLIENT_ID: 'showcase',
		SHOWCASE_AUTH_CALLBACK_URL: 'https://sealos.run/api/showcase/auth/callback',
		SHOWCASE_AUTH_SECRET: 'a-strong-secret-at-least-32-characters',
		NODE_ENV: 'production',
	};
	assert.deepEqual(auth.parsePhoneLoginConfig({ ...oauth, SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'abc123' }), {
		origin: 'https://bja.sealos.run',
		sceneId: 'abc123',
		prefix: 'sealos',
	});
	assert.deepEqual(
		auth.parsePhoneLoginConfig({
			...oauth,
			SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'abc123',
			SHOWCASE_ALIYUN_CAPTCHA_PREFIX: 'sealosbja',
		}),
		{ origin: 'https://bja.sealos.run', sceneId: 'abc123', prefix: 'sealosbja' },
	);
	for (const invalid of [
		oauth,
		{ ...oauth, SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: '   ' },
		{ ...oauth, SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'abc' },
		{ ...oauth, SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'a'.repeat(65) },
		{ ...oauth, SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'scene_id!' },
		{ ...oauth, SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'abc123', SHOWCASE_VOTING_DISABLED: '1' },
		{ ...oauth, SHOWCASE_AUTH_SECRET: 'short', SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'abc123' },
		{ SHOWCASE_ALIYUN_CAPTCHA_SCENE_ID: 'abc123' },
	]) {
		assert.equal(auth.parsePhoneLoginConfig(invalid), null);
	}
});

test('auth config accepts several callback domains and lists their origins', () => {
	const base = {
		SHOWCASE_AUTH_ORIGIN: 'https://bja.sealos.run',
		SHOWCASE_AUTH_CLIENT_ID: 'showcase',
		SHOWCASE_AUTH_SECRET: 'a-strong-secret-at-least-32-characters',
		NODE_ENV: 'production',
	};
	const dual = auth.parseAuthConfig({
		...base,
		SHOWCASE_AUTH_CALLBACK_URL:
			'https://sealos.run/api/showcase/auth/callback https://sealos.cn/api/showcase/auth/callback',
	});
	assert.ok(dual);
	assert.deepEqual(dual.callbacks, [
		'https://sealos.run/api/showcase/auth/callback',
		'https://sealos.cn/api/showcase/auth/callback',
	]);
	assert.deepEqual(dual.allowedOrigins, ['https://sealos.run', 'https://sealos.cn']);
	const single = auth.parseAuthConfig({
		...base,
		SHOWCASE_AUTH_CALLBACK_URL: 'https://sealos.run/api/showcase/auth/callback',
	});
	assert.deepEqual(single?.callbacks, ['https://sealos.run/api/showcase/auth/callback']);
	const comma = auth.parseAuthConfig({
		...base,
		SHOWCASE_AUTH_CALLBACK_URL:
			'https://sealos.run/api/showcase/auth/callback,https://sealos.cn/api/showcase/auth/callback',
	});
	assert.equal(comma?.callbacks.length, 2);
	const dupe = auth.parseAuthConfig({
		...base,
		SHOWCASE_AUTH_CALLBACK_URL:
			'https://sealos.run/api/showcase/auth/callback https://sealos.run/api/showcase/auth/callback',
	});
	assert.equal(dupe?.callbacks.length, 1);
	const dev = auth.parseAuthConfig({
		...base,
		NODE_ENV: 'development',
		SHOWCASE_AUTH_CALLBACK_URL:
			'http://127.0.0.1:3210/api/showcase/auth/callback http://localhost:3210/api/showcase/auth/callback',
	});
	assert.ok(dev);
	assert.deepEqual(dev.allowedOrigins, ['http://127.0.0.1:3210', 'http://localhost:3210']);
	assert.equal(
		auth.parseAuthConfig({
			...base,
			SHOWCASE_AUTH_CALLBACK_URL: 'https://sealos.run/api/showcase/auth/callback not-a-url',
		}),
		null,
	);
});

test('origin helpers match the configured callback domains exactly', () => {
	const dual = auth.parseAuthConfig({
		SHOWCASE_AUTH_ORIGIN: 'https://bja.sealos.run',
		SHOWCASE_AUTH_CLIENT_ID: 'showcase',
		SHOWCASE_AUTH_SECRET: 'a-strong-secret-at-least-32-characters',
		NODE_ENV: 'production',
		SHOWCASE_AUTH_CALLBACK_URL:
			'https://sealos.run/api/showcase/auth/callback https://sealos.cn/api/showcase/auth/callback',
	});
	assert.ok(dual);
	assert.equal(auth.callbackForOrigin(dual, 'https://sealos.cn'), 'https://sealos.cn/api/showcase/auth/callback');
	assert.equal(auth.callbackForOrigin(dual, 'https://sealos.run.evil.com'), null);
	assert.equal(auth.callbackForOrigin(dual, 'http://sealos.run'), null);
	assert.equal(auth.callbackForOrigin(dual, 'https://evil.example'), null);
	assert.equal(auth.callbackForOrigin(dual, null), null);
	assert.equal(auth.isAllowedOrigin(dual, 'https://sealos.run'), true);
	assert.equal(auth.isAllowedOrigin(dual, 'http://sealos.cn'), false);
	assert.equal(auth.isAllowedOrigin(dual, null), false);
});

test('navigation origin comes from the ingress host headers', () => {
	const headers = (record: Record<string, string>) => ({
		get: (name: string) => record[name.toLowerCase()] ?? null,
	});
	assert.equal(
		auth.requestOriginFromHeaders(headers({ host: 'Sealos.Run', 'x-forwarded-proto': 'https' })),
		'https://sealos.run',
	);
	assert.equal(auth.requestOriginFromHeaders(headers({ host: 'localhost:3210' })), 'http://localhost:3210');
	assert.equal(
		auth.requestOriginFromHeaders(headers({ host: 'sealos.run', 'x-forwarded-proto': 'https,http' })),
		'https://sealos.run',
	);
	assert.equal(auth.requestOriginFromHeaders(headers({ host: 'sealos.run', 'x-forwarded-proto': 'ftp' })), null);
	assert.equal(auth.requestOriginFromHeaders(headers({ host: 'se alos.run' })), null);
	assert.equal(auth.requestOriginFromHeaders(headers({})), null);
});
