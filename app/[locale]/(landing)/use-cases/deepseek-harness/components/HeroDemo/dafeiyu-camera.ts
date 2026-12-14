import { getHeroCameraFocusPoint as getSharedHeroCameraFocusPoint } from '../../../../../../../libs/hero-camera/camera.ts';

export type DafeiyuCameraTarget =
	| 'sandbox'
	| 'preset'
	| 'create'
	| 'ask'
	| 'conversation'
	| 'gateway'
	| 'box'
	| 'link'
	| 'web';

export type DafeiyuCameraStory = {
	view: 'new' | 'session';
	form: boolean;
	preset: string;
	asked: boolean;
	steps: number;
	gateway: boolean;
	wired: boolean;
	done: boolean;
	web: number;
};

const FOCUS_X: Record<DafeiyuCameraTarget, number> = {
	sandbox: 0.86,
	preset: 0.74,
	create: 0.62,
	ask: 0.5,
	conversation: 0.5,
	gateway: 0,
	box: 0.5,
	link: 0.7,
	web: 0.5,
};

export function getDafeiyuCameraTarget(story: DafeiyuCameraStory): DafeiyuCameraTarget {
	if (story.view === 'new') {
		if (!story.form) return 'sandbox';
		return story.preset === 'dsh' ? 'create' : 'preset';
	}
	if (story.web > 0) return 'web';
	if (story.done) return 'link';
	if (story.wired) return 'box';
	if (story.gateway) return 'gateway';
	if (story.asked) return 'conversation';
	return 'ask';
}

export function getDafeiyuCameraFocusXFraction(target: DafeiyuCameraTarget) {
	return FOCUS_X[target];
}

export function getDafeiyuCameraFocusPoint(
	rect: { x: number; y: number; width: number; height: number },
	target: DafeiyuCameraTarget,
) {
	return getSharedHeroCameraFocusPoint(rect, getDafeiyuCameraFocusXFraction(target));
}
