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
	HERO_SCENE_SIZE,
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
	assert.deepEqual(getHeroCameraTranslation({ x: 590, y: 384 }, { width: 358, height: 364 }), {
		x: -411,
		y: -202,
	});
});

test('camera translation clamps to all four scene edges', () => {
	const viewport = { width: 358, height: 364 };
	assert.deepEqual(getHeroCameraTranslation({ x: 0, y: 0 }, viewport), { x: 0, y: 0 });
	assert.deepEqual(getHeroCameraTranslation({ x: 1180, y: 768 }, viewport), {
		x: 358 - HERO_SCENE_SIZE.width,
		y: 364 - HERO_SCENE_SIZE.height,
	});
});

test('drag translation follows the pointer and clamps to scene edges', () => {
	const viewport = { width: 358, height: 364 };
	assert.deepEqual(getHeroDragTranslation({ x: -411, y: -202 }, { x: 100, y: 50 }, viewport), {
		x: -311,
		y: -152,
	});
	assert.deepEqual(getHeroDragTranslation({ x: -10, y: -10 }, { x: 500, y: 500 }, viewport), {
		x: 0,
		y: 0,
	});
	assert.deepEqual(getHeroDragTranslation({ x: -800, y: -390 }, { x: -500, y: -500 }, viewport), {
		x: 358 - HERO_SCENE_SIZE.width,
		y: 364 - HERO_SCENE_SIZE.height,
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

const heroSceneSource = readFileSync(
	path.resolve(process.cwd(), 'app/[locale]/(landing)/downloads/components/HeroDemo/HeroScene.tsx'),
	'utf8',
);

test('HeroScene exposes narrow camera targets', () => {
	assert.ok(heroSceneSource.includes("data-target='conversation'"));
	assert.ok(heroSceneSource.includes('target?: string'));
	assert.ok(heroSceneSource.includes('data-target={target}'));
	assert.ok(heroSceneSource.includes("target='app'"));
	assert.ok(heroSceneSource.includes("target='pg'"));
	assert.ok(heroSceneSource.includes("target='redis'"));
});

test('HeroScene reports measured story focus and ignores empty rects', () => {
	assert.ok(heroSceneSource.includes('function CameraFocus'));
	assert.ok(heroSceneSource.includes('getHeroCameraTarget(s)'));
	assert.ok(heroSceneSource.includes('getHeroCameraFocusPoint('));
	assert.ok(heroSceneSource.includes('if (!rect.width || !rect.height) return;'));
	assert.ok(heroSceneSource.includes('onCameraFocus?:'));
	assert.ok(heroSceneSource.includes('onCameraFocus={onCameraFocus}'));
});

test('opening beat checks the visible draft click point', () => {
	assert.ok(heroSceneSource.includes('data-target="draft"'));
	assert.ok(heroSceneSource.includes("matchMedia('(max-width: 639px)')"));
	assert.ok(heroSceneSource.includes('0.2'));
	assert.ok(heroSceneSource.includes('0.42'));
	assert.ok(heroSceneSource.includes('hostBox'));
	assert.ok(heroSceneSource.includes('window.innerWidth'));
});

const heroDemoSource = readFileSync(
	path.resolve(process.cwd(), 'app/[locale]/(landing)/downloads/components/HeroDemo/HeroDemo.tsx'),
	'utf8',
);
const heroDemoCssSource = readFileSync(
	path.resolve(process.cwd(), 'app/[locale]/(landing)/downloads/components/HeroDemo/HeroDemo.module.css'),
	'utf8',
);

test('HeroDemo owns responsive camera state and accessible semantics', () => {
	assert.ok(heroDemoSource.includes("from './hero-camera'"));
	assert.ok(heroDemoSource.includes('<section'));
	assert.ok(heroDemoSource.includes('aria-label={isMobile ?'));
	assert.ok(heroDemoSource.includes('new ResizeObserver('));
	assert.ok(heroDemoSource.includes("matchMedia('(max-width: 639px)')"));
	assert.ok(heroDemoSource.includes('getHeroCameraTranslation('));
	assert.ok(heroDemoSource.includes('data-camera-target={focus?.target}'));
	assert.ok(heroDemoSource.includes("data-camera-ready={cameraReady ? 'true' : 'false'}"));
	assert.ok(heroDemoSource.includes('setCameraReady(true)'));
	assert.ok(heroDemoSource.includes('setCameraReady(false)'));
	assert.ok(heroDemoSource.includes('setFocus(null)'));
	assert.ok(heroDemoSource.includes('viewport.width !== host.clientWidth'));
	assert.ok(heroDemoSource.includes('viewport.height !== host.clientHeight'));
	assert.ok(heroDemoSource.includes('tabIndex={isMobile ? 0 : undefined}'));
	assert.ok(heroDemoSource.includes("aria-hidden='true'"));
});

test('HeroDemo measures the mobile host before applying camera focus', () => {
	const handler = heroDemoSource.slice(
		heroDemoSource.indexOf('const handleCameraFocus'),
		heroDemoSource.indexOf('const getRenderedTranslation'),
	);
	assert.ok(handler.includes('hostRef.current'));
	assert.ok(handler.includes('setViewport('));
});

test('HeroDemo handles pointer drag and keyboard pan without trapping page scroll', () => {
	assert.ok(heroDemoSource.includes('setPointerCapture('));
	assert.ok(heroDemoSource.includes('onPointerCancel={releaseDrag}'));
	assert.ok(heroDemoSource.includes('onLostPointerCapture={releaseDrag}'));
	assert.ok(heroDemoSource.includes('getHeroDragAxis('));
	assert.ok(heroDemoSource.includes('getHeroDragTranslation('));
	assert.ok(heroDemoSource.includes('getComputedStyle('));
	assert.ok(heroDemoSource.includes('DOMMatrixReadOnly'));
	assert.ok(heroDemoSource.includes('drag.origin ='));
	assert.ok(heroDemoSource.includes('shouldReleaseHeroCamera('));
	assert.ok(heroDemoSource.includes('getHeroDragTranslation(current, ZERO_POINT, viewport)'));
	for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home']) {
		assert.ok(heroDemoSource.includes(key === 'Home' ? "'Home'" : `${key}:`));
	}
	assert.ok(heroDemoSource.includes('event.preventDefault()'));
});

test('mobile viewport CSS clips the wide stage and respects reduced motion', () => {
	assert.ok(heroDemoCssSource.includes('@media (width < 640px)'));
	assert.ok(heroDemoCssSource.includes('overflow: hidden'));
	assert.ok(heroDemoCssSource.includes('touch-action: pan-y pinch-zoom'));
	assert.ok(heroDemoCssSource.includes('width: 1180px'));
	assert.ok(heroDemoCssSource.includes('height: 768px'));
	assert.ok(heroDemoCssSource.includes('--hero-camera-x'));
	assert.ok(heroDemoCssSource.includes('.host[data-camera-ready="true"] .stageFrame'));
	assert.ok(heroDemoCssSource.includes('transform: translate3d'));
	assert.ok(heroDemoCssSource.includes('@media (prefers-reduced-motion: reduce)'));
	assert.ok(heroDemoCssSource.includes('transition: none'));
});
