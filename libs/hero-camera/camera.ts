export type HeroCameraPoint = { x: number; y: number };
export type HeroCameraRect = { x: number; y: number; width: number; height: number };
export type HeroCameraSize = { width: number; height: number };
export type HeroCameraFocus = { target: string; x: number; y: number };

const DRAG_THRESHOLD = 8;

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

export function getHeroCameraFocusPoint(rect: HeroCameraRect, xFraction = 0.5): HeroCameraPoint {
	return {
		x: rect.x + rect.width * xFraction,
		y: rect.y + rect.height / 2,
	};
}

export function getHeroCameraTranslation(
	focus: HeroCameraPoint,
	viewport: HeroCameraSize,
	scene: HeroCameraSize,
): HeroCameraPoint {
	return {
		x: clamp(viewport.width / 2 - focus.x, Math.min(0, viewport.width - scene.width), 0),
		y: clamp(viewport.height / 2 - focus.y, Math.min(0, viewport.height - scene.height), 0),
	};
}

export function getHeroDragTranslation(
	origin: HeroCameraPoint,
	delta: HeroCameraPoint,
	viewport: HeroCameraSize,
	scene: HeroCameraSize,
): HeroCameraPoint {
	return {
		x: clamp(origin.x + delta.x, Math.min(0, viewport.width - scene.width), 0),
		y: clamp(origin.y + delta.y, Math.min(0, viewport.height - scene.height), 0),
	};
}

export function getHeroDragAxis(dx: number, dy: number): 'horizontal' | 'vertical' | null {
	if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_THRESHOLD) return null;
	return Math.abs(dx) >= Math.abs(dy) ? 'horizontal' : 'vertical';
}

export function shouldReleaseHeroCamera(axis: 'horizontal' | 'vertical' | null) {
	return axis === 'horizontal';
}
