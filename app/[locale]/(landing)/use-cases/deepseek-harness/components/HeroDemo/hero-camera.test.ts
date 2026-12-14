import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
	type DafeiyuCameraStory,
	getDafeiyuCameraFocusPoint,
	getDafeiyuCameraFocusXFraction,
	getDafeiyuCameraTarget,
} from './dafeiyu-camera.ts';

const session: DafeiyuCameraStory = {
	view: 'session',
	form: false,
	preset: 'openclaw',
	asked: true,
	steps: 1,
	gateway: false,
	wired: false,
	done: false,
	web: 0,
};

test('Dafeiyu camera follows the sandbox creation story', () => {
	assert.equal(getDafeiyuCameraTarget({ ...session, view: 'new' }), 'sandbox');
	assert.equal(getDafeiyuCameraTarget({ ...session, view: 'new', form: true }), 'preset');
	assert.equal(getDafeiyuCameraTarget({ ...session, view: 'new', form: true, preset: 'dsh' }), 'create');
	assert.equal(getDafeiyuCameraTarget({ ...session, asked: false }), 'ask');
	assert.equal(getDafeiyuCameraTarget(session), 'conversation');
	assert.equal(getDafeiyuCameraTarget({ ...session, gateway: true }), 'gateway');
	assert.equal(getDafeiyuCameraTarget({ ...session, gateway: true, wired: true }), 'box');
	assert.equal(getDafeiyuCameraTarget({ ...session, done: true }), 'link');
	assert.equal(getDafeiyuCameraTarget({ ...session, done: true, web: 1 }), 'web');
});

test('Dafeiyu camera focus matches each scripted click point', () => {
	const rect = { x: 100, y: 200, width: 300, height: 80 };
	assert.deepEqual(getDafeiyuCameraFocusPoint(rect, 'sandbox'), { x: 358, y: 240 });
	assert.deepEqual(getDafeiyuCameraFocusPoint(rect, 'preset'), { x: 322, y: 240 });
	assert.deepEqual(getDafeiyuCameraFocusPoint(rect, 'create'), { x: 286, y: 240 });
	assert.deepEqual(getDafeiyuCameraFocusPoint(rect, 'gateway'), { x: 100, y: 240 });
	assert.deepEqual(getDafeiyuCameraFocusPoint(rect, 'link'), { x: 310, y: 240 });
	assert.deepEqual(getDafeiyuCameraFocusPoint(rect, 'conversation'), { x: 250, y: 240 });
	assert.equal(getDafeiyuCameraFocusXFraction('sandbox'), 0.86);
	assert.equal(getDafeiyuCameraFocusXFraction('gateway'), 0);
	assert.equal(getDafeiyuCameraFocusXFraction('conversation'), 0.5);
});

const sceneSource = readFileSync(path.resolve(import.meta.dirname, './DafeiyuHeroScene.tsx'), 'utf8');
const demoSource = readFileSync(path.resolve(import.meta.dirname, './DafeiyuHeroDemo.tsx'), 'utf8');

test('Dafeiyu scene exposes every camera target and reports focus', () => {
	for (const token of [
		'HeroCameraFocusReporter',
		'getDafeiyuCameraTarget',
		'getDafeiyuCameraFocusXFraction',
		'onCameraFocus={onCameraFocus}',
		"data-target='conversation'",
		"target='box'",
		"target='gateway'",
		"data-target='web'",
		'data-target="sandbox"',
	]) {
		assert.ok(sceneSource.includes(token), `missing ${token}`);
	}
});

test('Dafeiyu opening beat checks the framed sandbox click point', () => {
	for (const token of ['data-hero-host', 'hostBox', 'window.innerWidth', '0.86', '0.64']) {
		assert.ok(sceneSource.includes(token), `missing ${token}`);
	}
});

test('Dafeiyu demo uses the shared mobile camera host', () => {
	for (const token of [
		"from '@/libs/hero-camera/HeroCameraHost'",
		'<HeroCameraHost',
		"id='tutorial'",
		'hostId={hostId}',
		'sceneWidth={1180}',
		'sceneHeight={768}',
		'clipWidth={358}',
		'clipHeight={364}',
		'<DafeiyuHeroScene',
		'hostId={hostId}',
		'onCameraFocus={onCameraFocus}',
	]) {
		assert.ok(demoSource.includes(token), `missing ${token}`);
	}
});
