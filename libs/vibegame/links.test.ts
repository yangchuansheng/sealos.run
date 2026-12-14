import assert from 'node:assert/strict';
import test from 'node:test';
import { buildVibegameSubmitUrl } from './links.ts';

test('submission links add contest attribution to an absolute HTTPS URL', () => {
	const value = buildVibegameSubmitUrl('https://form.example/join?foo=bar', 'game1');
	assert.equal(value, 'https://form.example/join?foo=bar&utm_source=vibegame_play&utm_campaign=s1&ref=game1');
});

test('malformed or insecure submission configuration disables the link without throwing', () => {
	for (const value of [
		null,
		'',
		'/join',
		'form.example/join',
		'not-a-url',
		'http://form.example/join',
		'https://user:pass@form.example/join',
	]) {
		assert.equal(buildVibegameSubmitUrl(value, 'game1'), null);
	}
});
