import assert from 'node:assert/strict';
import test from 'node:test';
import { getHeroCameraFocusXFraction, getHeroCameraTarget, type HeroCameraStory } from './story.ts';

const session: HeroCameraStory = {
	view: 'session',
	asked: true,
	app: 1,
	pg: 0,
	redis: 0,
	done: false,
};

test('deployment camera target follows explicit story precedence', () => {
	assert.equal(getHeroCameraTarget({ ...session, view: 'new' }), 'draft');
	assert.equal(getHeroCameraTarget({ ...session, asked: false }), 'ask');
	assert.equal(getHeroCameraTarget(session), 'conversation');
	assert.equal(getHeroCameraTarget({ ...session, pg: 1 }), 'pg');
	assert.equal(getHeroCameraTarget({ ...session, pg: 1, redis: 1 }), 'redis');
	assert.equal(getHeroCameraTarget({ ...session, pg: 2, redis: 2, app: 2 }), 'app');
	assert.equal(getHeroCameraTarget({ ...session, pg: 2, redis: 2, app: 4, done: true }), 'address');
});

test('deployment camera keeps the draft click point left-biased', () => {
	assert.equal(getHeroCameraFocusXFraction('draft'), 0.2);
	for (const target of ['ask', 'conversation', 'pg', 'redis', 'app', 'address'] as const) {
		assert.equal(getHeroCameraFocusXFraction(target), 0.5);
	}
});
