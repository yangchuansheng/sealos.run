import assert from 'node:assert/strict';
import test from 'node:test';
import { buildClientHash, type ClientHashInput, collectClientHashInput } from './client-hash.ts';

const fixture: ClientHashInput = {
	userAgent: 'Fixture Browser',
	language: 'zh-CN',
	platform: 'MacIntel',
	timezone: 'Asia/Shanghai',
	screen: { width: 1440, height: 900 },
	colorDepth: 24,
	hardwareConcurrency: 8,
};

test('buildClientHash hashes only the stable JSON feature object', async () => {
	assert.equal(await buildClientHash(fixture), '1f25894bcbc533c03030c8b15246d0075766338cae9e4831bc1dba9f42f65551');
	assert.equal(await buildClientHash({ ...fixture }), await buildClientHash(fixture));
});

test('collectClientHashInput reads browser features without fallback values', (t) => {
	const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
	const screenDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'screen');
	Object.defineProperty(globalThis, 'navigator', {
		configurable: true,
		value: {
			userAgent: fixture.userAgent,
			language: fixture.language,
			platform: fixture.platform,
			hardwareConcurrency: fixture.hardwareConcurrency,
		},
	});
	Object.defineProperty(globalThis, 'screen', {
		configurable: true,
		value: { width: fixture.screen.width, height: fixture.screen.height, colorDepth: fixture.colorDepth },
	});
	t.mock.method(Intl.DateTimeFormat.prototype, 'resolvedOptions', () => {
		return { timeZone: fixture.timezone } as Intl.ResolvedDateTimeFormatOptions;
	});
	try {
		assert.deepEqual(collectClientHashInput(), fixture);
	} finally {
		if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor);
		else Reflect.deleteProperty(globalThis, 'navigator');
		if (screenDescriptor) Object.defineProperty(globalThis, 'screen', screenDescriptor);
		else Reflect.deleteProperty(globalThis, 'screen');
	}
});
