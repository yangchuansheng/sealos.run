import { createHmac, timingSafeEqual } from 'node:crypto';

const GAME_ID_PATTERN = /^[A-Za-z0-9]{1,64}$/;
const MAX_AGE_SECONDS = 24 * 60 * 60;
const MAX_CLOCK_SKEW_SECONDS = 30;

function digest(secret: string, value: string): Buffer {
	if (Buffer.byteLength(secret.trim(), 'utf8') < 32) {
		throw new Error('Playtest token secret must have at least 32 bytes');
	}
	return createHmac('sha256', secret.trim()).update(value).digest();
}

export function signVibegamePlaytestToken(secret: string, gameId: string, nowMs: number): string {
	if (!GAME_ID_PATTERN.test(gameId)) throw new Error('Invalid Vibe Game id');
	const issuedAt = Math.floor(nowMs / 1000);
	if (!Number.isSafeInteger(issuedAt) || issuedAt < 0) throw new Error('Invalid Vibe Game token timestamp');
	const payload = Buffer.from(JSON.stringify({ gameId, issuedAt }), 'utf8').toString('base64url');
	return `${payload}.${digest(secret, payload).toString('base64url')}`;
}

export function verifyVibegamePlaytestToken(
	secret: string,
	token: string,
	nowMs: number,
): { gameId: string; issuedAt: number } | null {
	const now = Math.floor(nowMs / 1000);
	if (!Number.isSafeInteger(now) || now < 0 || token.length > 512) return null;
	const separator = token.indexOf('.');
	if (separator <= 0 || separator !== token.lastIndexOf('.')) return null;
	const payload = token.slice(0, separator);
	const signature = token.slice(separator + 1);
	let expected: Buffer;
	let given: Buffer;
	try {
		expected = digest(secret, payload);
		given = Buffer.from(signature, 'base64url');
	} catch {
		return null;
	}
	if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

	try {
		const value: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
		if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
		const { gameId, issuedAt } = value as { gameId?: unknown; issuedAt?: unknown };
		if (typeof gameId !== 'string' || !GAME_ID_PATTERN.test(gameId)) return null;
		if (typeof issuedAt !== 'number' || !Number.isSafeInteger(issuedAt) || issuedAt < 0) return null;
		if (issuedAt > now + MAX_CLOCK_SKEW_SECONDS || now - issuedAt > MAX_AGE_SECONDS) return null;
		return { gameId, issuedAt };
	} catch {
		return null;
	}
}
