import { getHeroCameraFocusPoint as getSharedHeroCameraFocusPoint } from '../../../../../../libs/hero-camera/camera.ts';
import { getHeroCameraFocusXFraction, type HeroCameraTarget } from '../../../../../../libs/hero-camera/story.ts';

export {
	getHeroCameraTranslation,
	getHeroDragAxis,
	getHeroDragTranslation,
	type HeroCameraPoint,
	type HeroCameraRect,
	type HeroCameraSize,
	shouldReleaseHeroCamera,
} from '../../../../../../libs/hero-camera/camera.ts';
export {
	getHeroCameraFocusXFraction,
	getHeroCameraTarget,
	type HeroCameraStory,
	type HeroCameraTarget,
} from '../../../../../../libs/hero-camera/story.ts';

export function getHeroCameraFocusPoint(
	rect: { x: number; y: number; width: number; height: number },
	target: HeroCameraTarget,
) {
	return getSharedHeroCameraFocusPoint(rect, getHeroCameraFocusXFraction(target));
}
