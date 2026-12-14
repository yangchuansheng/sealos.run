import assert from 'node:assert/strict';
import test from 'node:test';
import { signVibegamePlaytestToken, verifyVibegamePlaytestToken } from './playtest-token.ts';

const secret = 's'.repeat(32);
const now = 1_800_000_000_000;

test('playtest tokens bind the game and server issuance time', () => {
	const token = signVibegamePlaytestToken(secret, 'rec1', now);
	assert.deepEqual(verifyVibegamePlaytestToken(secret, token, now + 60_000), {
		gameId: 'rec1',
		issuedAt: Math.floor(now / 1000),
	});
});

test('playtest tokens reject tampering, wrong games, weak secrets, and expired or future timestamps', () => {
	const token = signVibegamePlaytestToken(secret, 'rec1', now);
	const separator = token.indexOf('.');
	const signature = token.slice(separator + 1);
	const tamperedSignature = `${signature.slice(0, -1)}${signature.endsWith('A') ? 'B' : 'A'}`;
	assert.equal(
		verifyVibegamePlaytestToken(secret, `${token.slice(0, separator + 1)}${tamperedSignature}`, now),
		null,
	);
	assert.equal(verifyVibegamePlaytestToken('too-short', token, now), null);
	assert.equal(verifyVibegamePlaytestToken(secret, token, now - 31_000), null);
	assert.equal(verifyVibegamePlaytestToken(secret, token, now + 24 * 60 * 60 * 1000 + 1000), null);
	assert.equal(verifyVibegamePlaytestToken(secret, 'not-a-token', now), null);
});

test('playtest token signing rejects invalid game ids and weak secrets', () => {
	assert.throws(() => signVibegamePlaytestToken(secret, '../bad', now), /game/i);
	assert.throws(() => signVibegamePlaytestToken('too-short', 'rec1', now), /secret/i);
});
