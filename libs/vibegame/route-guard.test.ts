import assert from 'node:assert/strict';
import test from 'node:test';
import { createVibegameKillSwitchResponse } from './route-guard.ts';

const disabledEnv = { VIBEGAME_ENABLED: '0' } as const;

test('disabled Vibe Game pages and APIs return an uncached 404', () => {
	for (const pathname of [
		'/vibegame',
		'//vibegame',
		'/vibegame/rec1',
		'//vibegame/rec1',
		'/vibegame/play/rec1',
		'/zh/vibegame',
		'/zh//vibegame',
		'/zh/vibegame/rec1',
		'/zh/vibegame/play/rec1',
		'/%76ibegame',
		'/%76ibegame/rec1',
		'/%7a%68/vibegame',
		'/vibegame%20',
		'/vibegame%09',
		'/%09vibegame',
		'/vibegame%00',
		'/vibegame%5crec1',
		'/api/vibegame',
		'//api/vibegame/games',
		'/api/vibegame/games',
		'/%61pi/vibegame/games',
		'/api/vibegame/cover/rec1',
	]) {
		const response = createVibegameKillSwitchResponse(pathname, disabledEnv);
		assert.ok(response, `${pathname} must be blocked`);
		assert.equal(response.status, 404, pathname);
		assert.equal(response.headers.get('cache-control'), 'no-store', pathname);
	}
});

test('enabled Vibe Game and unrelated paths are not intercepted', () => {
	for (const env of [{}, { VIBEGAME_ENABLED: '1' }, { VIBEGAME_ENABLED: 'false' }]) {
		for (const pathname of ['/vibegame', '/vibegame/rec1', '/api/vibegame/games']) {
			assert.equal(createVibegameKillSwitchResponse(pathname, env), null);
		}
	}
	for (const pathname of ['/', '/downloads', '/api/blog/sync', '/api/vibegame-other']) {
		assert.equal(createVibegameKillSwitchResponse(pathname, disabledEnv), null);
	}
});
