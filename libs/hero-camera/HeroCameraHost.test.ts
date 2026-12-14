import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const hostSource = readFileSync(path.resolve(import.meta.dirname, './HeroCameraHost.tsx'), 'utf8');
const hostCssSource = readFileSync(path.resolve(import.meta.dirname, './HeroCameraHost.module.css'), 'utf8');
const focusReporterSource = readFileSync(path.resolve(import.meta.dirname, './HeroCameraFocusReporter.tsx'), 'utf8');

test('shared host owns responsive camera state and accessible semantics', () => {
	assert.ok(hostSource.includes("from './camera'"));
	assert.ok(hostSource.includes('new ResizeObserver('));
	assert.ok(hostSource.includes("matchMedia('(width < 640px)')"));
	assert.ok(hostSource.includes('useState<HeroCameraSize | null>(null)'));
	assert.ok(hostSource.includes('getHeroCameraTranslation('));
	assert.ok(hostSource.includes('data-camera-target={focus?.target}'));
	assert.ok(hostSource.includes("data-camera-ready={cameraReady ? 'true' : 'false'}"));
	assert.ok(hostSource.includes('setCameraReady(true)'));
	assert.ok(hostSource.includes('setCameraReady(false)'));
	assert.ok(hostSource.includes('setFocus(null)'));
	assert.ok(hostSource.includes('tabIndex={isMobile ? 0 : undefined}'));
	assert.ok(hostSource.includes("aria-hidden='true'"));
	assert.ok(hostSource.includes('data-hero-host={hostId}'));
	assert.ok(hostSource.includes('children(isMobile ? handleCameraFocus : undefined)'));
});

test('shared host derives mobile frame size from the scene props', () => {
	for (const token of [
		'sceneWidth',
		'sceneHeight',
		'clipWidth',
		'clipHeight',
		'--hero-scene-width',
		'--hero-scene-height',
	]) {
		assert.ok(hostSource.includes(token), `missing ${token}`);
	}
	assert.ok(hostCssSource.includes('width: var(--hero-scene-width)'));
	assert.ok(hostCssSource.includes('height: var(--hero-scene-height)'));
	assert.ok(hostCssSource.includes('aspect-ratio: var(--hero-box-ratio)'));
	assert.ok(hostCssSource.includes('aspect-ratio: var(--hero-clip-ratio)'));
});

test('shared host handles pointer drag and keyboard pan without trapping page scroll', () => {
	for (const token of [
		'setPointerCapture(',
		'onPointerCancel={releaseDrag}',
		'onLostPointerCapture={releaseDrag}',
		'getHeroDragAxis(',
		'getHeroDragTranslation(',
		'getComputedStyle(',
		'DOMMatrixReadOnly',
		'drag.origin =',
		'shouldReleaseHeroCamera(',
		'getHeroDragTranslation(current, ZERO_POINT, viewport, scene)',
		'ArrowLeft:',
		'ArrowRight:',
		'ArrowUp:',
		'ArrowDown:',
		"'Home'",
		'event.preventDefault()',
	]) {
		assert.ok(hostSource.includes(token), `missing ${token}`);
	}
});

test('shared mobile CSS clips the wide stage and respects reduced motion', () => {
	for (const token of [
		'@media (width < 640px)',
		'overflow: hidden',
		'touch-action: pan-y pinch-zoom',
		'--hero-camera-x',
		'.host[data-camera-ready="true"] .stageFrame',
		'transform: translate3d',
		'@media (prefers-reduced-motion: reduce)',
		'transition: none',
	]) {
		assert.ok(hostCssSource.includes(token), `missing ${token}`);
	}
});

test('shared focus reporter measures each story target and ignores empty rects', () => {
	for (const token of [
		'React.useLayoutEffect',
		'measure(target)',
		'if (!rect.width || !rect.height) return;',
		'getHeroCameraFocusPoint(rect, xFraction)',
		'xFraction = 0.5',
		'onCameraFocus({ target,',
	]) {
		assert.ok(focusReporterSource.includes(token), `missing ${token}`);
	}
});
