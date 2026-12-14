import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { shouldAccumulatePlaytest, shouldReportPlaytest } from './playtest-timer.ts';

const ready = {
	frameLoaded: true,
	visibilityState: 'visible' as DocumentVisibilityState,
	windowFocused: true,
	activeElementIsIframe: true,
	interacted: true,
	reported: false,
};

test('playtest time accumulates only when every admission condition is true', () => {
	assert.equal(shouldAccumulatePlaytest(ready), true);
	for (const patch of [
		{ frameLoaded: false },
		{ visibilityState: 'hidden' as const },
		{ windowFocused: false },
		{ activeElementIsIframe: false },
		{ interacted: false },
		{ reported: true },
	]) {
		assert.equal(shouldAccumulatePlaytest({ ...ready, ...patch }), false);
	}
});

test('playtest report is bound to the game that accumulated the time', () => {
	assert.equal(shouldReportPlaytest({ gameId: 'a', timerGameId: 'a', activeSeconds: 60, reported: false }), true);
	assert.equal(shouldReportPlaytest({ gameId: 'b', timerGameId: 'a', activeSeconds: 120, reported: false }), false);
	assert.equal(shouldReportPlaytest({ gameId: 'a', timerGameId: 'a', activeSeconds: 59, reported: false }), false);
	assert.equal(shouldReportPlaytest({ gameId: 'a', timerGameId: 'a', activeSeconds: 60, reported: true }), false);
	assert.equal(
		shouldReportPlaytest({ gameId: 'a', timerGameId: 'a', activeSeconds: 60, reported: false, reporting: true }),
		false,
	);
});

test('detail and play pages use real loaders and contain no mock catalog', async () => {
	const [detail, play, plaza, poster, config] = await Promise.all([
		readFile('app/[locale]/(landing)/vibegame/[id]/page.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/vibegame/play/[id]/page.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/vibegame/sections/VibeGamePlaza.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/vibegame/components/SharePosterDialog.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/vibegame/utils/vibegame.config.ts', 'utf8'),
	]);
	assert.equal(detail.includes('MOCK_GAMES'), false);
	assert.equal(play.includes('MOCK_GAMES'), false);
	assert.match(detail, /getVibegameGame/);
	assert.match(detail, /getVibegameRelatedGames/);
	assert.match(play, /getVibegameGame/);
	assert.match(play, /getVibegameRelatedGames/);
	assert.match(plaza, /useSearchParams/);
	assert.match(plaza, /paginateGames/);
	assert.match(plaza, /首批参赛游戏即将上架/);
	assert.match(poster, /\/api\/vibegame\/cover\//);
	assert.equal(poster.includes('el.src = game.coverUrl'), false);
	assert.equal(config.includes('submitForm:'), false);
});
