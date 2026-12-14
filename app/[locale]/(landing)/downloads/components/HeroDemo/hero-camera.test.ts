import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
	getHeroCameraFocusPoint,
	getHeroCameraTarget,
	getHeroCameraTranslation,
	getHeroDragAxis,
	getHeroDragTranslation,
	type HeroCameraStory,
	shouldReleaseHeroCamera,
} from './hero-camera.ts';

const session: HeroCameraStory = {
	view: 'session',
	asked: true,
	app: 1,
	pg: 0,
	redis: 0,
	done: false,
};

test('new task frames the draft', () => {
	assert.equal(getHeroCameraTarget({ ...session, view: 'new' }), 'draft');
});

test('target selection follows explicit story precedence', () => {
	assert.equal(getHeroCameraTarget({ ...session, asked: false }), 'ask');
	assert.equal(getHeroCameraTarget(session), 'conversation');
	assert.equal(getHeroCameraTarget({ ...session, pg: 1 }), 'pg');
	assert.equal(getHeroCameraTarget({ ...session, pg: 1, redis: 1 }), 'redis');
	assert.equal(getHeroCameraTarget({ ...session, pg: 2, redis: 2, app: 2 }), 'app');
	assert.equal(getHeroCameraTarget({ ...session, pg: 2, redis: 2, app: 4, done: true }), 'address');
});

test('draft focus is left-biased and other targets are centered', () => {
	const rect = { x: 100, y: 200, width: 720, height: 80 };
	assert.deepEqual(getHeroCameraFocusPoint(rect, 'draft'), { x: 244, y: 240 });
	assert.deepEqual(getHeroCameraFocusPoint(rect, 'address'), { x: 460, y: 240 });
});

test('camera translation centers a focus point within the viewport', () => {
	assert.deepEqual(
		getHeroCameraTranslation({ x: 590, y: 384 }, { width: 358, height: 364 }, { width: 1180, height: 768 }),
		{
			x: -411,
			y: -202,
		},
	);
});

test('camera translation clamps to all four scene edges', () => {
	const viewport = { width: 358, height: 364 };
	const scene = { width: 1180, height: 768 };
	assert.deepEqual(getHeroCameraTranslation({ x: 0, y: 0 }, viewport, scene), { x: 0, y: 0 });
	assert.deepEqual(getHeroCameraTranslation({ x: 1180, y: 768 }, viewport, scene), {
		x: 358 - scene.width,
		y: 364 - scene.height,
	});
});

test('drag translation follows the pointer and clamps to scene edges', () => {
	const viewport = { width: 358, height: 364 };
	const scene = { width: 1180, height: 768 };
	assert.deepEqual(getHeroDragTranslation({ x: -411, y: -202 }, { x: 100, y: 50 }, viewport, scene), {
		x: -311,
		y: -152,
	});
	assert.deepEqual(getHeroDragTranslation({ x: -10, y: -10 }, { x: 500, y: 500 }, viewport, scene), {
		x: 0,
		y: 0,
	});
	assert.deepEqual(getHeroDragTranslation({ x: -800, y: -390 }, { x: -500, y: -500 }, viewport, scene), {
		x: 358 - scene.width,
		y: 364 - scene.height,
	});
});

test('drag intent ignores tiny movement and picks the dominant axis', () => {
	assert.equal(getHeroDragAxis(7, 7), null);
	assert.equal(getHeroDragAxis(8, 0), 'horizontal');
	assert.equal(getHeroDragAxis(10, 5), 'horizontal');
	assert.equal(getHeroDragAxis(5, 10), 'vertical');
});

test('manual camera is released only after horizontal drag ownership', () => {
	assert.equal(shouldReleaseHeroCamera(null), false);
	assert.equal(shouldReleaseHeroCamera('vertical'), false);
	assert.equal(shouldReleaseHeroCamera('horizontal'), true);
});

const heroSceneSource = readFileSync(path.resolve(import.meta.dirname, './HeroScene.tsx'), 'utf8');

test('HeroScene exposes narrow camera targets', () => {
	assert.ok(heroSceneSource.includes("data-target='conversation'"));
	assert.ok(heroSceneSource.includes('target?: string'));
	assert.ok(heroSceneSource.includes('data-target={target}'));
	assert.ok(heroSceneSource.includes("target='app'"));
	assert.ok(heroSceneSource.includes("target='pg'"));
	assert.ok(heroSceneSource.includes("target='redis'"));
});

test('HeroScene reports measured story focus through the shared reporter', () => {
	assert.ok(heroSceneSource.includes('HeroCameraFocusReporter'));
	assert.ok(heroSceneSource.includes('getHeroCameraTarget(s)'));
	assert.ok(heroSceneSource.includes('xFraction={getHeroCameraFocusXFraction(getHeroCameraTarget(s))}'));
	assert.ok(heroSceneSource.includes('onCameraFocus={onCameraFocus}'));
});

test('opening beat checks the visible draft click point', () => {
	assert.ok(heroSceneSource.includes('data-target="draft"'));
	assert.ok(heroSceneSource.includes("matchMedia('(width < 640px)')"));
	assert.ok(heroSceneSource.includes('0.2'));
	assert.ok(heroSceneSource.includes('0.42'));
	assert.ok(heroSceneSource.includes('hostBox'));
	assert.ok(heroSceneSource.includes('window.innerWidth'));
});

const heroDemoSource = readFileSync(path.resolve(import.meta.dirname, './HeroDemo.tsx'), 'utf8');

test('HeroDemo composes the shared camera host with the downloads scene', () => {
	assert.ok(heroDemoSource.includes("from '@/libs/hero-camera/HeroCameraHost'"));
	assert.ok(heroDemoSource.includes('<HeroCameraHost'));
	assert.ok(heroDemoSource.includes('sceneWidth={1180}'));
	assert.ok(heroDemoSource.includes('sceneHeight={768}'));
	assert.ok(heroDemoSource.includes('clipWidth={358}'));
	assert.ok(heroDemoSource.includes('clipHeight={364}'));
	assert.ok(heroDemoSource.includes('<HeroScene onCameraFocus={onCameraFocus} />'));
});
