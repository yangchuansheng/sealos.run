import assert from 'node:assert/strict';
import test from 'node:test';
import {
	getHeroCameraFocusPoint,
	getHeroCameraTranslation,
	getHeroDragAxis,
	getHeroDragTranslation,
	shouldReleaseHeroCamera,
} from './camera.ts';

test('camera focus uses the requested horizontal fraction', () => {
	const rect = { x: 100, y: 200, width: 720, height: 80 };
	assert.deepEqual(getHeroCameraFocusPoint(rect, 0.2), { x: 244, y: 240 });
	assert.deepEqual(getHeroCameraFocusPoint(rect, 0.5), { x: 460, y: 240 });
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

test('camera math supports a different scene size without hidden constants', () => {
	const viewport = { width: 320, height: 280 };
	const scene = { width: 900, height: 600 };
	assert.deepEqual(getHeroCameraTranslation({ x: 450, y: 300 }, viewport, scene), {
		x: -290,
		y: -160,
	});
	assert.deepEqual(getHeroDragTranslation({ x: -290, y: -160 }, { x: 500, y: 500 }, viewport, scene), {
		x: 0,
		y: 0,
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
