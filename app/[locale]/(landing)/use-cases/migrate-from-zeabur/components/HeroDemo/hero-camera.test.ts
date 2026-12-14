import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const sceneSource = readFileSync(path.resolve(import.meta.dirname, './ZeaburHeroScene.tsx'), 'utf8');
const demoSource = readFileSync(path.resolve(import.meta.dirname, './ZeaburHeroDemo.tsx'), 'utf8');

test('Zeabur scene reports the shared deployment camera story', () => {
	for (const token of [
		'HeroCameraFocusReporter',
		'getHeroCameraTarget',
		'xFraction={getHeroCameraFocusXFraction(getHeroCameraTarget(s))}',
		'onCameraFocus={onCameraFocus}',
		"data-target='conversation'",
		"target='app'",
		"target='pg'",
		"target='redis'",
		'address={ADDRESS}',
	]) {
		assert.ok(sceneSource.includes(token), `missing ${token}`);
	}
	assert.equal(
		sceneSource.includes("data-target='address'"),
		false,
		'reply link must not shadow the canvas address target',
	);
});

test('Zeabur opening beat checks the framed draft click point', () => {
	for (const token of [
		'data-hero-host',
		'data-target="draft"',
		'hostBox',
		'window.innerWidth',
		'0.2',
		'0.42',
		'(width < 640px)',
	]) {
		assert.ok(sceneSource.includes(token), `missing ${token}`);
	}
});

test('Zeabur demo uses the shared mobile camera host', () => {
	for (const token of [
		"from '@/libs/hero-camera/HeroCameraHost'",
		'<HeroCameraHost',
		'sceneWidth={1180}',
		'sceneHeight={768}',
		'clipWidth={358}',
		'clipHeight={364}',
		'hostId={hostId}',
		'<ZeaburHeroScene',
		'onCameraFocus={onCameraFocus}',
	]) {
		assert.ok(demoSource.includes(token), `missing ${token}`);
	}
});
