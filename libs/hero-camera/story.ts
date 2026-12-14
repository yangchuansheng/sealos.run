export type HeroCameraTarget = 'draft' | 'ask' | 'conversation' | 'pg' | 'redis' | 'app' | 'address';

export type HeroCameraStory = {
	view: 'new' | 'session';
	asked: boolean;
	app: number;
	pg: number;
	redis: number;
	done: boolean;
};

export function getHeroCameraTarget(story: HeroCameraStory): HeroCameraTarget {
	if (story.view === 'new') return 'draft';
	if (story.done) return 'address';
	if (story.app >= 2) return 'app';
	if (story.redis > 0) return 'redis';
	if (story.pg > 0) return 'pg';
	if (!story.asked) return 'ask';
	return 'conversation';
}

export function getHeroCameraFocusXFraction(target: HeroCameraTarget) {
	return target === 'draft' ? 0.2 : 0.5;
}
