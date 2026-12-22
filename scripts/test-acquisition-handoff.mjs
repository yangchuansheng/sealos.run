import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';

// Transpile the real modules into a temp dir so relative imports
// resolve exactly like production code.
const dir = await mkdtemp(join(tmpdir(), 'sealos-acquisition-'));
const compile = async (file, name) => {
	const code = ts
		.transpileModule(await readFile(file, 'utf8'), {
			compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
		})
		.outputText.replaceAll("'./desktop-download-feed'", "'./desktop-download-feed.mjs'")
		.replaceAll("'./console-links'", "'./console-links.mjs'");
	await writeFile(join(dir, name), code);
};
await compile('libs/utils/console-links.ts', 'console-links.mjs');
await compile('libs/utils/desktop-download-feed.ts', 'desktop-download-feed.mjs');
await compile('libs/utils/acquisition-handoff.ts', 'acquisition-handoff.mjs');
const api = await import(pathToFileURL(join(dir, 'acquisition-handoff.mjs')).href);
function browser() {
	const values = new Map();
	const cookies = [];
	const runtime = {
		storage: {
			getItem: (key) => values.get(key) ?? null,
			setItem: (key, value) => values.set(key, value),
			removeItem: (key) => values.delete(key),
		},
		writeCookie: (value) => cookies.push(value),
		href: 'https://sealos.run/downloads?utm_source=campaign&utm_medium=cpc&utm_campaign=launch&token=secret#fragment',
		referrer: 'https://search.test/results?secret=private',
		cookie: '_ga=GA1.1.12345.67890',
		consentUpdates: [],
		randomId: () => 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643',
	};
	return { runtime, values, cookies };
}
const granted = (runtime) => api.setAcquisitionAnalyticsConsent(runtime, true);
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

test('configured domestic analytics starts a fresh visitor without a manual consent event', () => {
	const { runtime, values, cookies } = browser();
	runtime.analyticsEnabled = true;
	const first = api.readAcquisitionContext(runtime);
	assert.equal(first.visitor_id, runtime.randomId());
	assert.equal(first.consent.analytics_storage, 'granted');
	assert.equal(first.consent.ad_storage, 'unspecified');
	assert.equal(first.consent.ad_user_data, 'unspecified');
	assert.equal(first.consent.ad_personalization, 'unspecified');
	assert.equal(payload(cookies).visitor_id, first.visitor_id);
	assert.equal(values.has('sealos_acquisition_consent_v1'), false, 'configuration is not a saved user choice');
	runtime.href = 'https://sealos.run/downloads?utm_source=later';
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, first.visitor_id);
	assert.equal(api.readAcquisitionContext(runtime).source.source, 'campaign');
});

test('configured domestic analytics never overrides denial or an explicit unspecified update', () => {
	for (const decision of ['denied', 'unspecified']) {
		const { runtime, values, cookies } = browser();
		runtime.analyticsEnabled = true;
		api.readAcquisitionContext(runtime);
		runtime.consentUpdates.push(['consent', 'update', { analytics_storage: decision }]);
		assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
		assert.equal(api.readAcquisitionConsent(runtime).analytics_storage, decision);
		assert.equal(values.has('sealos_acquisition_visitor_v1'), false);
		if (decision === 'denied') assert.match(cookies.at(-1), /Max-Age=0$/);
	}
	const { runtime, values } = browser();
	runtime.analyticsEnabled = true;
	values.set('sealos_acquisition_consent_v1', JSON.stringify({ analytics_storage: 'denied' }));
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
});

test('configured domestic analytics also activates on the sealos.cn marketing domain without writing the legacy Cookie', () => {
	for (const href of ['https://sealos.cn/downloads', 'https://www.sealos.cn/downloads']) {
		const { runtime, values, cookies } = browser();
		runtime.analyticsEnabled = true;
		runtime.href = href;
		const context = api.readAcquisitionContext(runtime);
		assert.equal(context.visitor_id, runtime.randomId());
		assert.equal(context.consent.analytics_storage, 'granted');
		assert.equal(cookies.length, 0, `${href} cannot set a Domain=sealos.run cookie`);
		assert.equal(values.has('sealos_acquisition_consent_v1'), false);
	}
});

test('domestic automatic initialization requires a configured tracker and an official website origin', () => {
	for (const href of [
		'https://sealos.io/',
		'https://hzh.sealos.run/',
		'https://tenant.sealos.cn/',
		'https://sealos.cn.attacker.test/',
		'http://sealos.run/',
		'http://sealos.cn/',
		'https://sealos.run:3000/',
		'https://sealos.cn:3000/',
	]) {
		const { runtime, values } = browser();
		runtime.analyticsEnabled = true;
		runtime.href = href;
		assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
		assert.equal(values.size, 0);
	}
});

test('no identity or source before consent; declined consent deletes stored linkage', () => {
	const { runtime, values } = browser();
	assert.deepEqual(api.readAcquisitionContext(runtime), {
		version: 1,
		realm: 'china',
		consent: {
			analytics_storage: 'unspecified',
			ad_storage: 'unspecified',
			ad_user_data: 'unspecified',
			ad_personalization: 'unspecified',
		},
	});
	assert.equal(values.size, 0);
	granted(runtime);
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643');
	api.setAcquisitionAnalyticsConsent(runtime, false);
	const declined = api.readAcquisitionContext(runtime);
	assert.equal(declined.consent.analytics_storage, 'denied');
	assert.equal(declined.visitor_id, undefined);
	assert.equal(declined.source, undefined);
	assert.equal(declined.platform_ids, undefined);
	assert.equal(values.has('sealos_acquisition_visitor_v1'), false);
});

test('consented visit survives navigation and preserves the first source', () => {
	const { runtime } = browser();
	granted(runtime);
	runtime.consentUpdates.push([
		'consent',
		'update',
		{ ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' },
	]);
	const first = api.readAcquisitionContext(runtime);
	assert.deepEqual(first.source, { source: 'campaign', medium: 'cpc', campaign: 'launch' });
	assert.equal(JSON.stringify(first).includes('secret'), false);
	runtime.href = 'https://sealos.run/downloads';
	const after = api.readAcquisitionContext(runtime);
	assert.equal(after.visitor_id, first.visitor_id);
	assert.deepEqual(after.source, first.source);
	assert.equal(after.consent.ad_user_data, 'granted');
});

test('real consent updates override stored choices; consent defaults do not invent permission', () => {
	const { runtime } = browser();
	runtime.consentUpdates.push({ 0: 'consent', 1: 'default', 2: { analytics_storage: 'denied' } });
	assert.equal(api.readAcquisitionConsent(runtime).analytics_storage, 'unspecified');
	granted(runtime);
	runtime.consentUpdates.push({ 0: 'consent', 1: 'update', 2: { analytics_storage: 'denied' } });
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
	assert.equal(api.readAcquisitionConsent(runtime).analytics_storage, 'denied');
});

test('cross-tab denial wins over stale grants even before the granting tab rereads its choice', () => {
	const { runtime: tabA, values } = browser();
	const { runtime: tabB } = browser();
	tabB.storage = tabA.storage;
	granted(tabA);
	api.setAcquisitionAnalyticsConsent(tabB, false);
	const after = api.readAcquisitionContext(tabA);
	assert.equal(after.consent.analytics_storage, 'denied');
	assert.equal(after.visitor_id, undefined);
	assert.equal(after.platform_ids, undefined);
	assert.equal(JSON.parse(values.get('sealos_acquisition_consent_v1')).analytics_storage, 'denied');
});

test('a persisted denial survives initial queue history but a newly observed update can grant again', () => {
	const { runtime, values } = browser();
	values.set('sealos_acquisition_consent_v1', JSON.stringify({ analytics_storage: 'denied' }));
	runtime.consentUpdates.push({ event: 'sealos_consent_update', analytics_storage: 'granted' });
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
	runtime.consentUpdates.push(['consent', 'update', { analytics_storage: 'granted' }]);
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643');
	assert.equal(api.readAcquisitionConsent(runtime).analytics_storage, 'granted');
});

test('cross-tab revocation also invalidates cached advertising permission', () => {
	const { runtime: tabA } = browser();
	const { runtime: tabB } = browser();
	tabB.storage = tabA.storage;
	granted(tabA);
	tabA.consentUpdates.push([
		'consent',
		'update',
		{ ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' },
	]);
	assert.equal(api.readAcquisitionContext(tabA).consent.ad_storage, 'granted');
	api.setAcquisitionAnalyticsConsent(tabB, false);
	assert.equal(api.readAcquisitionContext(tabA).consent.ad_storage, 'unspecified');
	tabA.consentUpdates.push(['consent', 'update', { analytics_storage: 'granted' }]);
	const renewed = api.readAcquisitionContext(tabA);
	assert.equal(renewed.consent.analytics_storage, 'granted');
	assert.equal(renewed.consent.ad_user_data, 'unspecified');
	assert.equal(renewed.consent.ad_storage, 'unspecified');
	assert.equal(renewed.consent.ad_personalization, 'unspecified');
});

test('a real Data Layer denial withdraws configured domestic linkage without a manual DOM event', async () => {
	const previousWindow = globalThis.window;
	const target = new EventTarget();
	const { runtime, cookies } = browser();
	runtime.analyticsEnabled = true;
	target.dataLayer = runtime.consentUpdates;
	globalThis.window = target;
	try {
		api.readAcquisitionContext(runtime);
		const originalPush = target.dataLayer.push;
		const unsubscribe = api.subscribeAcquisitionConsent(() => api.readAcquisitionContext(runtime));
		target.dataLayer.push(['consent', 'update', { analytics_storage: 'denied' }]);
		await Promise.resolve();
		assert.match(cookies.at(-1), /Max-Age=0$/);
		unsubscribe();
		assert.equal(target.dataLayer.push, originalPush);
	} finally {
		if (previousWindow === undefined) delete globalThis.window;
		else globalThis.window = previousWindow;
	}
});

test('consent subscriptions ignore source and visitor storage writes and detach cleanly', () => {
	const previousWindow = globalThis.window;
	const target = new EventTarget();
	globalThis.window = target;
	try {
		let calls = 0;
		const unsubscribe = api.subscribeAcquisitionConsent(() => calls++);
		const storage = (key) => target.dispatchEvent(Object.assign(new Event('storage'), { key }));
		storage('sealos_acquisition_source_v1');
		storage('sealos_acquisition_visitor_v1');
		assert.equal(calls, 0);
		storage('sealos_acquisition_consent_v1');
		storage(null);
		target.dispatchEvent(new Event('sealos_consent_update'));
		assert.equal(calls, 3);
		unsubscribe();
		storage('sealos_acquisition_consent_v1');
		assert.equal(calls, 3);
	} finally {
		if (previousWindow === undefined) delete globalThis.window;
		else globalThis.window = previousWindow;
	}
});

test('an already queued CMP denial remains fail-closed on a new page with a stored grant', () => {
	const { runtime, values } = browser();
	values.set('sealos_acquisition_consent_v1', JSON.stringify({ analytics_storage: 'granted' }));
	runtime.consentUpdates.push(['consent', 'update', { analytics_storage: 'denied' }]);
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
	assert.equal(api.readAcquisitionConsent(runtime).analytics_storage, 'denied');
});

test('queue truncation cannot replay a grant that preceded a consumed denial', () => {
	const { runtime } = browser();
	granted(runtime);
	runtime.consentUpdates.push(['consent', 'update', { analytics_storage: 'denied' }]);
	assert.equal(api.readAcquisitionConsent(runtime).analytics_storage, 'denied');
	runtime.consentUpdates.splice(1);
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
	runtime.consentUpdates.push(['consent', 'update', { analytics_storage: 'granted' }]);
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643');
});

test('a newer cross-tab grant is not vetoed by already consumed denial history', () => {
	const { runtime: tabA } = browser();
	const { runtime: tabB } = browser();
	tabB.storage = tabA.storage;
	api.setAcquisitionAnalyticsConsent(tabA, false);
	assert.equal(api.readAcquisitionConsent(tabB).analytics_storage, 'denied');
	granted(tabB);
	assert.equal(api.readAcquisitionConsent(tabA).analytics_storage, 'granted');
	assert.equal(api.readAcquisitionConsent(tabB).analytics_storage, 'granted');
});

test('a bounded queue rotation with unchanged length cannot hide a new denial', () => {
	const { runtime } = browser();
	granted(runtime);
	runtime.consentUpdates.splice(0, 1, ['consent', 'update', { analytics_storage: 'denied' }]);
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
	assert.equal(api.readAcquisitionConsent(runtime).analytics_storage, 'denied');
});

function payload(cookies) {
	const value = cookies.at(-1).split(';')[0].split('=')[1];
	return JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
}
test('official root/www Cookie shares a bounded UTF-8 visitor snapshot for console OAuth', () => {
	const { runtime, cookies } = browser();
	granted(runtime);
	runtime.href = 'https://www.sealos.run/downloads?utm_source=搜索&utm_campaign=推广';
	const context = api.readAcquisitionContext(runtime);
	const cookie = cookies.at(-1);
	assert.match(cookie, /^sealos_acquisition_v1=[A-Za-z0-9_-]+;/);
	assert.match(cookie, /Domain=sealos.run; Path=\/; Secure; SameSite=Lax; Max-Age=2592000/);
	const saved = payload(cookies);
	assert.equal(saved.realm, 'china');
	assert.equal(saved.visitor_id, context.visitor_id);
	assert.equal(saved.source.source, '搜索');
	assert.equal(saved.platform_ids, undefined);
	assert.equal(saved.sea_attr, undefined);
	assert.equal('user_id' in saved, false);
	const { runtime: other, cookies: more } = browser();
	granted(other);
	other.cookie = cookie.split(';')[0];
	other.href = 'https://sealos.run/';
	other.randomId = () => {
		throw new Error('must reuse existing shared visitor');
	};
	assert.equal(api.readAcquisitionContext(other).visitor_id, context.visitor_id);
	assert.equal(payload(more).source.source, '搜索');
});
test('tenant, lookalike, insecure, development and new-domain hosts cannot write shared Cookie', () => {
	for (const host of [
		'https://hzh.sealos.run',
		'https://tenant.sealos.run',
		'https://sealos.run.attacker.test',
		'https://sealos.cn',
		'https://www.sealos.cn',
		'http://sealos.run',
		'https://sealos.run:3000',
	]) {
		const { runtime, cookies } = browser();
		runtime.href = host;
		granted(runtime);
		api.readAcquisitionContext(runtime);
		assert.equal(cookies.length, 0, host);
	}
});
test('withdrawal clears shared Cookie, new identity and source without retaining aliases', () => {
	const { runtime, cookies, values } = browser();
	granted(runtime);
	api.readAcquisitionContext(runtime);
	api.setAcquisitionAnalyticsConsent(runtime, false);
	assert.match(cookies.at(-1), /^sealos_acquisition_v1=;.*Max-Age=0$/);
	assert.equal(values.has('sealos_acquisition_visitor_v1'), false);
	assert.equal(values.has('sealos_acquisition_source_v1'), false);
});
test('campaign PII and URL secrets are omitted from the shared snapshot', () => {
	for (const campaign of ['someone@example.com', '13800138000', 'https://attacker.test/token', 'secret%0Avalue']) {
		const { runtime, cookies } = browser();
		granted(runtime);
		runtime.href = `https://sealos.run/downloads?utm_campaign=${campaign}&token=secret#private`;
		runtime.referrer = 'https://user:password@example.com/path?secret=true';
		api.readAcquisitionContext(runtime);
		const saved = payload(cookies);
		assert.equal(saved.source.campaign, undefined);
		assert.equal(saved.source.referrer, undefined);
		assert.equal(saved.source.landing_page, undefined);
		assert.equal(saved.source.timestamp, undefined);
		assert.equal(JSON.stringify(saved).includes('secret'), false);
	}
});
test('Cookie blocked storage cannot create an identity or affect downloads', () => {
	const { runtime, cookies } = browser();
	granted(runtime);
	runtime.storage.setItem = () => {
		throw new Error('blocked');
	};
	assert.equal(api.readAcquisitionContext(runtime).visitor_id, undefined);
	assert.equal(cookies.length, 0);
});

test('unknown permission does not erase an existing root-domain journey before a www choice', () => {
	const { runtime, cookies } = browser();
	runtime.href = 'https://www.sealos.run/downloads';
	api.readAcquisitionContext(runtime);
	assert.equal(cookies.length, 0);
});

// Exercise the installed observer: consent and SDK readiness can arrive in either order.
const observerSource = await readFile('libs/components/AcquisitionObserver.tsx', 'utf8');
function observerHarness(prepare = () => {}) {
	const { runtime, cookies } = browser();
	prepare(runtime);
	const target = new EventTarget();
	const document = new EventTarget();
	const calls = [];
	let identified;
	let cleanup;
	const react = {
		useRef: (current) => ({ current }),
		useEffect: (effect) => {
			cleanup = effect();
		},
	};
	const exports = {};
	const componentCode = ts.transpileModule(observerSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;
	class Anchor {
		constructor(href) {
			this.href = href;
		}
		closest() {
			return this;
		}
	}
	const assigned = [];
	target.location = {
		href: 'https://sealos.run/downloads',
		assign: (url) => assigned.push(url),
	};
	vm.runInNewContext(componentCode, {
		exports,
		require: (name) =>
			name === 'react'
				? react
				: {
						...api,
						createBrowserAcquisitionRuntime: () => runtime,
						subscribeAcquisitionConsent: (listener) => {
							target.addEventListener('sealos_consent_update', listener);
							return () => target.removeEventListener('sealos_consent_update', listener);
						},
					},
		window: target,
		document,
		Element: Anchor,
		HTMLAnchorElement: Anchor,
		URL,
	});
	exports.AcquisitionObserver();
	return {
		runtime,
		cookies,
		calls,
		assigned,
		page: (href) => {
			target.location.href = href;
		},
		consent: (allowed) => {
			api.setAcquisitionAnalyticsConsent(runtime, allowed);
			target.dispatchEvent(new Event('sealos_consent_update'));
		},
		identity: () => identified,
		ready: (notify = true, accountId) => {
			identified = accountId;
			target.rybbit = {
				identify: (id) => {
					identified = id;
					calls.push({ name: 'identify', id });
				},
				getUserId: () => identified || null,
				clearUserId: () => {
					identified = undefined;
					calls.push({ name: 'clearUserId' });
				},
				event: (name, properties) => calls.push({ name, properties }),
			};
			if (notify) target.dispatchEvent(new Event('sealos:analytics-ready'));
		},
		download: (href, options = {}) => {
			const event = Object.defineProperty(new Event('click', { cancelable: true }), 'target', {
				value: new Anchor(href),
			});
			Object.assign(
				event,
				{ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false },
				options,
			);
			if (options.prevent) event.preventDefault();
			document.dispatchEvent(event);
			return event;
		},
		cleanup: () => cleanup(),
	};
}
test('website visitor UUID never becomes an identified account or overwrites an existing account', () => {
	for (const account of [undefined, 'account-uid']) {
		const h = observerHarness((runtime) => {
			runtime.analyticsEnabled = true;
		});
		h.ready(true, account);
		h.download();
		assert.equal(h.identity(), account);
		assert.equal(
			h.calls.some((entry) => ['identify', 'clearUserId'].includes(entry.name)),
			false,
		);
		assert.equal(h.calls[0].properties.visitor_id, payload(h.cookies).visitor_id);
		h.consent(false);
		assert.equal(h.identity(), account);
		assert.equal(
			h.calls.some((entry) => ['identify', 'clearUserId'].includes(entry.name)),
			false,
		);
		h.cleanup();
	}
});
test('a fresh configured Rybbit journey writes its Cookie before SDK load and flushes the same visitor', () => {
	const h = observerHarness((runtime) => {
		runtime.analyticsEnabled = true;
	});
	const visitor = payload(h.cookies).visitor_id;
	h.download();
	assert.equal(h.calls.length, 0);
	h.ready();
	assert.deepEqual(
		h.calls.map((entry) => entry.name),
		['acquisition_visit', 'download_click'],
	);
	assert.equal(h.calls[0].properties.visitor_id, visitor);
	assert.equal(h.calls[1].properties.visitor_id, visitor);
	h.consent(false);
	h.download();
	assert.deepEqual(
		h.calls.map((entry) => entry.name),
		['acquisition_visit', 'download_click'],
	);
	assert.match(h.cookies.at(-1), /Max-Age=0$/);
	h.cleanup();
});

test('browser initialization enables domestic linkage only when both actual build settings exist', () => {
	const previousWindow = globalThis.window;
	const previousDocument = globalThis.document;
	const previousHost = process.env.NEXT_PUBLIC_RYBBIT_HOST;
	const previousSite = process.env.NEXT_PUBLIC_RYBBIT_SITE_ID;
	globalThis.window = { location: { href: 'https://sealos.run/' }, dataLayer: [] };
	globalThis.document = { referrer: '', cookie: '' };
	try {
		for (const [host, siteId, enabled] of [
			['https://analytics.example', 'test-site', true],
			['', 'test-site', false],
			['https://analytics.example', '', false],
		]) {
			process.env.NEXT_PUBLIC_RYBBIT_HOST = host;
			process.env.NEXT_PUBLIC_RYBBIT_SITE_ID = siteId;
			assert.equal(api.createBrowserAcquisitionRuntime().analyticsEnabled, enabled);
		}
	} finally {
		if (previousWindow === undefined) delete globalThis.window;
		else globalThis.window = previousWindow;
		if (previousDocument === undefined) delete globalThis.document;
		else globalThis.document = previousDocument;
		if (previousHost === undefined) delete process.env.NEXT_PUBLIC_RYBBIT_HOST;
		else process.env.NEXT_PUBLIC_RYBBIT_HOST = previousHost;
		if (previousSite === undefined) delete process.env.NEXT_PUBLIC_RYBBIT_SITE_ID;
		else process.env.NEXT_PUBLIC_RYBBIT_SITE_ID = previousSite;
	}
});

test('consented visit and direct download queue until the existing Rybbit SDK is ready', () => {
	const h = observerHarness();
	h.consent(true);
	h.download();
	assert.equal(h.calls.length, 0);
	h.ready();
	assert.deepEqual(
		h.calls.map((entry) => entry.name),
		['acquisition_visit', 'download_click'],
	);
	const saved = payload(h.cookies);
	assert.equal(h.calls[0].properties.visitor_id, saved.visitor_id);
	assert.equal(h.calls[1].properties.visitor_id, saved.visitor_id);
	assert.equal(h.calls[1].properties.surface, 'website');
	assert.equal(h.calls[1].properties.source, 'campaign');
	h.cleanup();
});
test('revocation before SDK readiness discards both queued visit and download events', () => {
	const h = observerHarness();
	h.consent(true);
	h.download();
	h.consent(false);
	h.ready();
	h.download();
	assert.equal(h.calls.length, 0);
	assert.match(h.cookies.at(-1), /Max-Age=0$/);
	h.cleanup();
});

test('withdrawal clears acquisition state and stops subsequent website events without owning account identity', () => {
	const h = observerHarness();
	h.consent(true);
	h.ready();
	h.consent(false);
	h.download();
	assert.deepEqual(
		h.calls.map((entry) => entry.name),
		['acquisition_visit'],
	);
	assert.match(h.cookies.at(-1), /Max-Age=0$/);
	h.cleanup();
});

test('domestic Cookie excludes legacy platform aliases and raw attribution even with ad permission', () => {
	const { runtime, cookies } = browser();
	granted(runtime);
	runtime.consentUpdates.push([
		'consent',
		'update',
		{ ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' },
	]);
	let reads = 0;
	Object.defineProperties(runtime, {
		rawAttribution: {
			get() {
				reads++;
				throw new Error('no domestic producer');
			},
		},
		rybbitUserId: {
			get() {
				reads++;
				throw new Error('alias is not used by matching');
			},
		},
	});
	api.readAcquisitionContext(runtime);
	assert.equal(reads, 0);
	assert.equal(payload(cookies).platform_ids, undefined);
	assert.equal(payload(cookies).sea_attr, undefined);
});
test('old Cookie extras are unnecessary when reusing an existing visitor on another official origin', () => {
	const { runtime, cookies } = browser();
	granted(runtime);
	runtime.cookie =
		'sealos_acquisition_v1=' +
		encode({
			version: 1,
			realm: 'china',
			visitor_id: runtime.randomId(),
			consent: { analytics_storage: 'granted' },
			platform_ids: { ga_client_id: '123.456' },
			sea_attr: 'legacy-value',
		});
	runtime.randomId = () => {
		throw new Error('existing visitor must be reused');
	};
	api.readAcquisitionContext(runtime);
	const saved = payload(cookies);
	assert.equal(saved.visitor_id, 'c85cd505-fb10-4ff9-a8f4-4ba89fbe6643');
	assert.equal(saved.platform_ids, undefined);
	assert.equal(saved.sea_attr, undefined);
});
test('maximum-length Unicode source fits the budget or is omitted while the core Cookie remains valid', () => {
	const { runtime, cookies } = browser();
	granted(runtime);
	runtime.href =
		'https://sealos.run/' +
		'a'.repeat(230) +
		'?utm_source=' +
		'中'.repeat(100) +
		'&utm_medium=' +
		'中'.repeat(100) +
		'&utm_campaign=' +
		'中'.repeat(100);
	runtime.referrer = `https://search.example/${'b'.repeat(230)}`;
	api.readAcquisitionContext(runtime);
	const saved = payload(cookies);
	assert.ok(Buffer.byteLength(JSON.stringify(saved), 'utf8') <= 1800);
	assert.equal(saved.visitor_id, runtime.randomId());
	assert.equal(saved.consent.analytics_storage, 'granted');
});

test('download pages remain ordinary installer anchors when acquisition UI and handoff APIs are absent', async () => {
	const downloads = {
		macArm64: 'https://installer.example/sealos-arm64.dmg',
		macX64: 'https://installer.example/sealos-x64.dmg',
		windows: 'https://installer.example/sealos.exe',
	};
	const file = 'app/[locale]/(landing)/downloads/components/DownloadButtons.tsx';
	const exports = {};
	const jsx = (type, props) => ({ type, props });
	const react = {
		useState: (value) => [value, () => {}],
		useRef: (current) => ({ current }),
		useEffect: () => {},
		useCallback: (fn) => fn,
		useId: () => 'mac-menu-test-id',
	};
	const stub = new Proxy(
		{},
		{
			get: (_target, key) => {
				if (key === 'cn') return (...values) => values.filter(Boolean).join(' ');
				if (key === 'usePathname') return () => '/downloads';
				if (key === 'Link') return (props) => jsx('a', props);
				return key === 'useTranslations' ? () => (key) => key : String(key);
			},
		},
	);
	vm.runInNewContext(
		ts.transpileModule(await readFile(file, 'utf8'), {
			compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
		}).outputText,
		{
			exports,
			require: (name) => (name === 'react' ? react : name === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : stub),
			fetch: () => {
				throw new Error('installer links cannot depend on a handoff API');
			},
		},
	);
	const anchors = [];
	const texts = [];
	const walk = (node) => {
		if (typeof node === 'string') texts.push(node);
		if (!node || typeof node !== 'object') return;
		if (node.type === 'a') anchors.push(node.props);
		for (const child of [node.props?.children].flat(Infinity)) walk(child);
	};
	const expand = (node) => {
		if (!node || typeof node !== 'object') return node;
		if (typeof node.type === 'function') return expand(node.type(node.props || {}));
		return { ...node, props: { ...node.props, children: [node.props?.children].flat(Infinity).map(expand) } };
	};
	walk(expand(exports.DownloadButtons({ downloads, enabled: true, trackLabelPrefix: 'download_btn' })));
	assert.ok(texts.includes('在电脑上下载 Sealos'), 'mobile visitors must receive the computer download guide');
	assert.ok(anchors.length >= 2, file);
	const installers = anchors.filter((anchor) => Object.values(downloads).includes(anchor.href));
	for (const anchor of installers) {
		assert.ok(Object.values(downloads).includes(anchor.href));
		assert.equal(anchor.download, true);
		assert.equal(anchor.onClick, undefined);
		assert.equal(anchor['data-desktop-download'], '', file);
		assert.equal(typeof anchor['data-track-label'], 'string', file);
	}
	assert.deepEqual(
		installers.map((anchor) => anchor['data-track-label']),
		['download_btn_mac_arm64', 'download_btn_mac_x64', 'download_btn_windows'],
	);
	const mobileGuide = anchors.find(
		(anchor) => anchor.href === '/downloads' && anchor['data-track-label'] === 'mobile_downloads_guide',
	);
	assert.equal(mobileGuide?.['data-track'], 'cta_click');
	assert.equal(mobileGuide?.['data-track-label'], 'mobile_downloads_guide');
});

test('legacy first-touch URL and timestamp fields are discarded in both Cookie and localStorage', () => {
	for (const location of ['localStorage', 'Cookie']) {
		const { runtime, values, cookies } = browser();
		granted(runtime);
		const source = {
			source: 'google',
			medium: 'cpc',
			campaign: 'legacy-launch',
			landing_page: 'https://sealos.run/downloads?token=secret',
			referrer: 'https://search.example/private?secret=true',
			timestamp: '2026-10-29T00:00:00Z',
		};
		if (location === 'localStorage') {
			values.set('sealos_acquisition_visitor_v1', runtime.randomId());
			values.set('sealos_acquisition_source_v1', JSON.stringify({ version: 1, first_touch: source }));
		} else
			runtime.cookie = `sealos_acquisition_v1=${encode({ version: 1, realm: 'china', visitor_id: runtime.randomId(), consent: { analytics_storage: 'granted' }, source })}`;
		api.readAcquisitionContext(runtime);
		const expected = { source: 'google', medium: 'cpc', campaign: 'legacy-launch' };
		assert.deepEqual(payload(cookies).source, expected);
		assert.deepEqual(JSON.parse(values.get('sealos_acquisition_source_v1')).first_touch, expected);
		assert.equal(JSON.stringify(payload(cookies)).includes('secret'), false);
		assert.equal(values.get('sealos_acquisition_source_v1').includes('secret'), false);
	}
});
test('referrer hostname may derive source transiently without persisting a URL or time', () => {
	const { runtime, values, cookies } = browser();
	granted(runtime);
	runtime.href = 'https://sealos.run/downloads?token=secret#fragment';
	runtime.referrer = 'https://search.example/private?query=secret#fragment';
	api.readAcquisitionContext(runtime);
	assert.deepEqual(payload(cookies).source, { source: 'search.example' });
	assert.deepEqual(JSON.parse(values.get('sealos_acquisition_source_v1')).first_touch, { source: 'search.example' });
	assert.equal(JSON.stringify(payload(cookies)).includes('secret'), false);
});

test('current shared journey replaces an older origin-local visitor and first source', () => {
	const { runtime, values, cookies } = browser();
	granted(runtime);
	const old = api.readAcquisitionContext(runtime);
	const visitor = '27c53b12-9f46-44dd-b1aa-c6fef8dca455';
	const source = { source: 'fresh-www', medium: 'organic', campaign: 'new-consented-journey' };
	runtime.cookie = `sealos_acquisition_v1=${encode({ version: 1, realm: 'china', visitor_id: visitor, consent: { analytics_storage: 'granted' }, source })}`;
	const current = api.readAcquisitionContext(runtime);
	assert.notEqual(old.visitor_id, visitor);
	assert.equal(current.visitor_id, visitor);
	assert.deepEqual(current.source, source);
	assert.equal(values.get('sealos_acquisition_visitor_v1'), visitor);
	assert.deepEqual(JSON.parse(values.get('sealos_acquisition_source_v1')).first_touch, source);
	assert.equal(payload(cookies).visitor_id, visitor);
});
test('a shared visitor without source cannot inherit a different local visitor campaign', () => {
	const { runtime } = browser();
	granted(runtime);
	api.readAcquisitionContext(runtime);
	const visitor = '27c53b12-9f46-44dd-b1aa-c6fef8dca455';
	runtime.cookie = `sealos_acquisition_v1=${encode({ version: 1, realm: 'china', visitor_id: visitor, consent: { analytics_storage: 'granted' } })}`;
	runtime.href = 'https://sealos.run/downloads?utm_source=current-origin';
	const current = api.readAcquisitionContext(runtime);
	assert.equal(current.visitor_id, visitor);
	assert.equal(current.source.source, 'current-origin');
	assert.equal(current.source.campaign, undefined);
});
test('local first touch remains available for the same shared visitor or when no shared Cookie exists', () => {
	for (const shared of [true, false]) {
		const { runtime } = browser();
		granted(runtime);
		const first = api.readAcquisitionContext(runtime);
		if (shared)
			runtime.cookie = `sealos_acquisition_v1=${encode({ version: 1, realm: 'china', visitor_id: first.visitor_id, consent: { analytics_storage: 'granted' } })}`;
		runtime.href = 'https://sealos.run/downloads?utm_source=later';
		const current = api.readAcquisitionContext(runtime);
		assert.equal(current.visitor_id, first.visitor_id);
		assert.deepEqual(current.source, first.source);
	}
});

test('SDK-late queue cannot send an old journey A after adopting shared journey B', () => {
	const h = observerHarness();
	h.consent(true);
	h.download();
	assert.equal(h.calls.length, 0);
	const visitor = '27c53b12-9f46-44dd-b1aa-c6fef8dca455';
	h.runtime.cookie = `sealos_acquisition_v1=${encode({ version: 1, realm: 'china', visitor_id: visitor, consent: { analytics_storage: 'granted' }, source: { source: 'fresh-www' } })}`;
	h.ready();
	assert.deepEqual(
		h.calls.map((entry) => entry.name),
		['acquisition_visit'],
	);
	assert.equal(h.calls[0].properties.visitor_id, visitor);
	assert.equal(h.calls[0].properties.source, 'fresh-www');
	h.cleanup();
});

test('Rybbit component requires both public build settings and signals readiness on the configured script', async () => {
	const componentCode = ts.transpileModule(await readFile('libs/components/RybbitAnalytics.tsx', 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;
	for (const [host, siteId] of [
		[undefined, '1'],
		['https://analytics.example', undefined],
		['https://analytics.example/', '1'],
	]) {
		const exports = {};
		const signals = [];
		const jsx = (type, props) => ({ type, props });
		vm.runInNewContext(componentCode, {
			exports,
			require: (name) => (name === 'react/jsx-runtime' ? { jsx } : 'NextScript'),
			process: { env: { NEXT_PUBLIC_RYBBIT_HOST: host, NEXT_PUBLIC_RYBBIT_SITE_ID: siteId } },
			window: { dispatchEvent: (event) => signals.push(event.type) },
			Event,
		});
		const rendered = exports.RybbitAnalytics();
		if (!host || !siteId) assert.equal(rendered, null);
		else {
			assert.equal(rendered.props.src, 'https://analytics.example/api/script.js');
			assert.equal(rendered.props['data-site-id'], siteId);
			rendered.props.onReady();
			assert.deepEqual(signals, ['sealos:analytics-ready']);
		}
	}
});

test('direct download flush drops old journey A when SDK becomes available without a ready event', () => {
	const h = observerHarness();
	h.consent(true);
	h.download();
	assert.equal(h.calls.length, 0);
	const visitor = '27c53b12-9f46-44dd-b1aa-c6fef8dca455';
	h.runtime.cookie = `sealos_acquisition_v1=${encode({ version: 1, realm: 'china', visitor_id: visitor, consent: { analytics_storage: 'granted' }, source: { source: 'fresh-www' } })}`;
	h.ready(false);
	h.download();
	assert.deepEqual(
		h.calls.map((entry) => entry.name),
		['download_click'],
	);
	assert.equal(h.calls[0].properties.visitor_id, visitor);
	assert.equal(h.calls[0].properties.source, 'fresh-www');
	h.cleanup();
});

// --- sealos.run download handoff ---
const INSTALLER = 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.9.13/Sealos-Desktop-0.9.13-mac-arm64.dmg';
const handoffUrl = (params) => `${api.ACQUISITION_HANDOFF_URL}?${new URLSearchParams(params)}`;
const decodeSetCookie = (setCookie) =>
	JSON.parse(
		Buffer.from(setCookie.split(';')[0].slice('sealos_acquisition_v1='.length), 'base64url').toString('utf8'),
	);
const HANDOFF_VISITOR = '27c53b12-9f46-44dd-b1aa-c6fef8dca455';
const HANDOFF_CONSENT = {
	analytics_storage: 'granted',
	ad_storage: 'unspecified',
	ad_user_data: 'unspecified',
	ad_personalization: 'unspecified',
};

test('handoff on the exact sealos.run host writes the shared Cookie and redirects to the installer', () => {
	const result = api.resolveAcquisitionHandoff(
		handoffUrl({ vid: HANDOFF_VISITOR, source: 'google', medium: 'cpc', campaign: 'launch', to: INSTALLER }),
		'sealos.run',
	);
	assert.equal(result.status, 302);
	assert.equal(result.location, INSTALLER);
	assert.match(result.setCookie, /^sealos_acquisition_v1=[A-Za-z0-9_-]+;/);
	assert.match(result.setCookie, /Domain=sealos\.run; Path=\/; Secure; SameSite=Lax; Max-Age=2592000/);
	assert.deepEqual(decodeSetCookie(result.setCookie), {
		version: 1,
		realm: 'china',
		visitor_id: HANDOFF_VISITOR,
		consent: HANDOFF_CONSENT,
		source: { source: 'google', medium: 'cpc', campaign: 'launch' },
	});
});

test('handoff redirects without a Cookie on every non-exact host including the 301 fallback', () => {
	for (const host of ['sealos.cn', 'www.sealos.cn', 'www.sealos.run', 'sealos.run:8443', null]) {
		const result = api.resolveAcquisitionHandoff(
			handoffUrl({ vid: HANDOFF_VISITOR, source: 'google', to: INSTALLER }),
			host,
		);
		assert.deepEqual(result, { status: 302, location: INSTALLER }, String(host));
	}
	const clearedElsewhere = api.resolveAcquisitionHandoff(handoffUrl({ clear: '1', to: INSTALLER }), 'sealos.cn');
	assert.deepEqual(clearedElsewhere, { status: 302, location: INSTALLER });
});

test('handoff rejects every non-installer redirect target', () => {
	for (const to of [
		'https://evil.test/app/releases/x.dmg',
		'http://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/x.dmg',
		'https://user:pass@sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/x.dmg',
		`${INSTALLER}?token=1`,
		`${INSTALLER}#frag`,
		'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/other/x.dmg',
		'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/x.zip',
		'javascript:alert(1)',
		'//evil.test/x.dmg',
	]) {
		assert.deepEqual(
			api.resolveAcquisitionHandoff(handoffUrl({ vid: HANDOFF_VISITOR, to }), 'sealos.run'),
			{ status: 400 },
			to,
		);
	}
	assert.deepEqual(api.resolveAcquisitionHandoff(handoffUrl({ vid: HANDOFF_VISITOR }), 'sealos.run'), {
		status: 400,
	});
});

test('handoff ignores invalid vid and unsanitary source labels but still redirects', () => {
	for (const params of [
		{ vid: 'not-a-uuid', to: INSTALLER },
		{ source: 'google', to: INSTALLER },
	]) {
		assert.deepEqual(api.resolveAcquisitionHandoff(handoffUrl(params), 'sealos.run'), {
			status: 302,
			location: INSTALLER,
		});
	}
	for (const source of ['someone@example.com', '13800138000', 'https://attacker.test/x']) {
		const result = api.resolveAcquisitionHandoff(
			handoffUrl({ vid: HANDOFF_VISITOR, source, to: INSTALLER }),
			'sealos.run',
		);
		assert.equal(result.status, 302);
		assert.equal(decodeSetCookie(result.setCookie).visitor_id, HANDOFF_VISITOR);
		assert.equal(decodeSetCookie(result.setCookie).source, undefined, source);
	}
	const partial = api.resolveAcquisitionHandoff(
		handoffUrl({ vid: HANDOFF_VISITOR, source: 'google', medium: 'https://evil.test/x', to: INSTALLER }),
		'sealos.run',
	);
	assert.deepEqual(decodeSetCookie(partial.setCookie).source, { source: 'google' });
});

test('handoff rejects separated phone numbers and long IDs in every core source label', () => {
	for (const field of ['source', 'medium', 'campaign']) {
		for (const value of [
			'138-1234-5678',
			'138 1234 5678',
			'138.1234.5678',
			'138_1234_5678',
			'0086-138-1234-5678',
			'1234567890',
		]) {
			const result = api.resolveAcquisitionHandoff(
				handoffUrl({ vid: HANDOFF_VISITOR, [field]: value, to: INSTALLER }),
				'sealos.run',
			);
			assert.equal(result.status, 302);
			assert.equal(decodeSetCookie(result.setCookie).source, undefined, `${field}=${value}`);
		}
	}
});

test('handoff preserves legitimate core source labels and explicit date tags', () => {
	for (const value of ['google', 'organic', 'zhihu', '2026-12-15', '20261207', 'v1-20261207']) {
		const result = api.resolveAcquisitionHandoff(
			handoffUrl({ vid: HANDOFF_VISITOR, source: value, to: INSTALLER }),
			'sealos.run',
		);
		assert.equal(result.status, 302);
		assert.deepEqual(decodeSetCookie(result.setCookie).source, { source: value });
	}
});

test('clear=1 expires the shared Cookie only on the exact sealos.run host', () => {
	const result = api.resolveAcquisitionHandoff(handoffUrl({ clear: '1', to: INSTALLER }), 'sealos.run');
	assert.equal(result.status, 302);
	assert.equal(result.location, INSTALLER);
	assert.match(result.setCookie, /^sealos_acquisition_v1=;/);
	assert.match(result.setCookie, /Max-Age=0$/);
});

test('buildAcquisitionHandoffUrl only routes linked or denied contexts to the handoff endpoint', () => {
	const consent = {
		analytics_storage: 'unspecified',
		ad_storage: 'unspecified',
		ad_user_data: 'unspecified',
		ad_personalization: 'unspecified',
	};
	const context = { version: 1, realm: 'china', consent };
	assert.equal(api.buildAcquisitionHandoffUrl(context, INSTALLER), undefined);
	const denied = api.buildAcquisitionHandoffUrl(
		{ ...context, consent: { ...consent, analytics_storage: 'denied' } },
		INSTALLER,
	);
	const deniedParams = new URL(denied).searchParams;
	assert.equal(deniedParams.get('clear'), '1');
	assert.equal(deniedParams.get('to'), INSTALLER);
	const linked = api.buildAcquisitionHandoffUrl(
		{ ...context, visitor_id: HANDOFF_VISITOR, source: { source: 'google', medium: 'cpc' } },
		INSTALLER,
	);
	assert.ok(linked.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	const params = new URL(linked).searchParams;
	assert.equal(params.get('vid'), HANDOFF_VISITOR);
	assert.equal(params.get('source'), 'google');
	assert.equal(params.get('medium'), 'cpc');
	assert.equal(params.get('campaign'), null);
	assert.equal(params.get('to'), INSTALLER);
	for (const value of ['https://evil.test/x.dmg', 'not a url', INSTALLER.replace('https:', 'http:')]) {
		assert.equal(
			api.buildAcquisitionHandoffUrl({ ...context, visitor_id: HANDOFF_VISITOR }, value),
			undefined,
			value,
		);
	}
});

test('observer sends a plain sealos.cn installer click through the sealos.run handoff', () => {
	const h = observerHarness((runtime) => {
		runtime.href = 'https://sealos.cn/downloads';
	});
	h.consent(true);
	h.ready();
	h.page('https://sealos.cn/downloads');
	h.runtime.href = 'https://sealos.cn/downloads';
	h.calls.length = 0;
	const event = h.download(INSTALLER);
	assert.equal(event.defaultPrevented, true);
	assert.equal(h.assigned.length, 1);
	const url = new URL(h.assigned[0]);
	assert.equal(`${url.origin}${url.pathname}`, api.ACQUISITION_HANDOFF_URL);
	assert.equal(url.searchParams.get('vid'), api.readAcquisitionContext(h.runtime).visitor_id);
	assert.equal(url.searchParams.get('to'), INSTALLER);
	assert.deepEqual(
		h.calls.map((entry) => entry.name),
		['download_click'],
	);
	h.cleanup();
});

test('observer never intercepts modified clicks, other pages, or non-installer links, and ignores canceled or non-primary download clicks', () => {
	const h = observerHarness();
	h.consent(true);
	h.ready();
	for (const { page, href, options, expectedEvents } of [
		{
			page: 'https://sealos.cn/downloads',
			href: INSTALLER,
			options: { metaKey: true },
			expectedEvents: ['download_click'],
		},
		{
			page: 'https://sealos.cn/downloads',
			href: INSTALLER,
			options: { ctrlKey: true },
			expectedEvents: ['download_click'],
		},
		{
			page: 'https://sealos.cn/downloads',
			href: INSTALLER,
			options: { shiftKey: true },
			expectedEvents: ['download_click'],
		},
		{ page: 'https://www.sealos.cn/downloads', href: INSTALLER, options: { button: 1 }, expectedEvents: [] },
		{ page: 'https://www.sealos.cn/downloads', href: INSTALLER, options: { button: 2 }, expectedEvents: [] },
		{ page: 'https://sealos.cn/downloads', href: INSTALLER, options: { altKey: true }, expectedEvents: [] },
		{ page: 'https://sealos.cn/downloads', href: INSTALLER, options: { prevent: true }, expectedEvents: [] },
		{
			page: 'https://sealos.cn/downloads',
			href: `${INSTALLER}?x=1`,
			options: {},
			expectedEvents: ['download_click'],
		},
		{
			page: 'https://sealos.cn/downloads',
			href: 'https://example.com/page',
			options: {},
			expectedEvents: ['download_click'],
		},
		{ page: 'http://localhost:3000/downloads', href: INSTALLER, options: {}, expectedEvents: ['download_click'] },
		{ page: 'https://sealos.run/downloads', href: INSTALLER, options: {}, expectedEvents: ['download_click'] },
		{ page: 'https://sealos.cn:8443/downloads', href: INSTALLER, options: {}, expectedEvents: ['download_click'] },
	]) {
		h.page(page);
		h.runtime.href = page;
		h.calls.length = 0;
		const event = h.download(href, options);
		assert.equal(event.defaultPrevented, Boolean(options.prevent), `${page} ${href}`);
		assert.equal(h.assigned.length, 0, page);
		assert.deepEqual(
			h.calls.map((entry) => entry.name),
			expectedEvents,
			`${page} ${href} ${JSON.stringify(options)}`,
		);
	}
	h.cleanup();
});

test('AcquisitionObserver dispatches Rybbit and Clarity simultaneously without leaking visitor_id', () => {
	const target = new EventTarget();
	const doc = new EventTarget();
	const { runtime, cookies } = browser();
	runtime.analyticsEnabled = true;
	const rybbitCalls = [];
	const clarityCalls = [];
	let cleanup;
	class Anchor {
		constructor(href) {
			this.href = href;
		}
		closest() {
			return this;
		}
	}
	target.location = { href: 'https://sealos.cn/downloads', assign: () => {} };
	target.rybbit = {
		event: (name, properties) => rybbitCalls.push({ name, properties }),
	};
	target.clarity = (...args) => clarityCalls.push(args);

	const exports = {};
	const componentCode = ts.transpileModule(observerSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;
	vm.runInNewContext(componentCode, {
		exports,
		require: (name) =>
			name === 'react'
				? {
						useRef: (current) => ({ current }),
						useEffect: (effect) => {
							cleanup = effect();
						},
					}
				: {
						...api,
						createBrowserAcquisitionRuntime: () => runtime,
						subscribeAcquisitionConsent: (listener) => {
							target.addEventListener('sealos_consent_update', listener);
							return () => target.removeEventListener('sealos_consent_update', listener);
						},
					},
		window: target,
		document: doc,
		Element: Anchor,
		HTMLAnchorElement: Anchor,
		URL,
	});

	exports.AcquisitionObserver({ clarityEnabled: true });
	const event = Object.defineProperty(new Event('click', { cancelable: true }), 'target', {
		value: new Anchor('https://dl.example/Sealos.dmg'),
	});
	Object.assign(event, { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false });
	doc.dispatchEvent(event);

	assert.deepEqual(
		rybbitCalls.map((entry) => entry.name),
		['acquisition_visit', 'download_click'],
	);
	assert.deepEqual(clarityCalls, [
		['set', 'surface', 'website'],
		['set', 'source', 'campaign'],
		['event', 'acquisition_visit'],
		['set', 'surface', 'website'],
		['set', 'source', 'campaign'],
		['event', 'download_click'],
	]);
	const serializedClarity = JSON.stringify(clarityCalls);
	assert.equal(serializedClarity.includes(payload(cookies).visitor_id), false);
	assert.equal(serializedClarity.includes('identify'), false);
	cleanup?.();
});

test('AcquisitionObserver dispatches Clarity events even when Rybbit is not configured', () => {
	const target = new EventTarget();
	const doc = new EventTarget();
	const { runtime, cookies, values } = browser();
	runtime.analyticsEnabled = false;
	runtime.href = 'https://sealos.run/downloads?utm_source=bing';
	const clarityCalls = [];
	let cleanup;
	class Anchor {
		constructor(href) {
			this.href = href;
		}
		closest() {
			return this;
		}
	}
	target.location = { href: runtime.href, assign: () => {} };
	target.clarity = (...args) => clarityCalls.push(args);

	const exports = {};
	const componentCode = ts.transpileModule(observerSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;
	vm.runInNewContext(componentCode, {
		exports,
		require: (name) =>
			name === 'react'
				? {
						useRef: (current) => ({ current }),
						useEffect: (effect) => {
							cleanup = effect();
						},
					}
				: {
						...api,
						createBrowserAcquisitionRuntime: () => runtime,
						subscribeAcquisitionConsent: (listener) => {
							target.addEventListener('sealos_consent_update', listener);
							return () => target.removeEventListener('sealos_consent_update', listener);
						},
					},
		window: target,
		document: doc,
		Element: Anchor,
		HTMLAnchorElement: Anchor,
		URL,
	});

	exports.AcquisitionObserver({ clarityEnabled: true });
	assert.deepEqual(clarityCalls, [
		['set', 'surface', 'website'],
		['set', 'source', 'bing'],
		['event', 'acquisition_visit'],
	]);
	assert.equal(cookies.length, 0, 'Clarity-only mode on sealos.run must not write Rybbit acquisition cookie');
	assert.equal(values.size, 0, 'Clarity-only mode must not persist Rybbit visitor/source storage');

	api.setAcquisitionAnalyticsConsent(runtime, false);
	target.dispatchEvent(new Event('sealos_consent_update'));
	const event = Object.defineProperty(new Event('click', { cancelable: true }), 'target', {
		value: new Anchor('https://dl.example/Sealos.dmg'),
	});
	Object.assign(event, { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false });
	doc.dispatchEvent(event);
	assert.equal(clarityCalls.length, 3, 'Denied consent must block subsequent Clarity events');
	cleanup?.();
});

test('multi-subscriber subscribeAcquisitionConsent restores dataLayer.push regardless of unmount order', async () => {
	const previousWindow = globalThis.window;
	const target = new EventTarget();
	target.dataLayer = [];
	globalThis.window = target;
	try {
		const originalPush = target.dataLayer.push;
		const calls = [];
		const unsub1 = api.subscribeAcquisitionConsent(() => calls.push('first'));
		const unsub2 = api.subscribeAcquisitionConsent(() => calls.push('second'));
		assert.notEqual(target.dataLayer.push, originalPush);
		target.dataLayer.push(['consent', 'update', { analytics_storage: 'denied' }]);
		await Promise.resolve();
		assert.deepEqual(calls, ['first', 'second']);

		// Unmount in mount order (first before second) must still restore native push cleanly.
		unsub1();
		assert.notEqual(target.dataLayer.push, originalPush);
		unsub2();
		assert.equal(target.dataLayer.push, originalPush);
	} finally {
		if (previousWindow === undefined) delete globalThis.window;
		else globalThis.window = previousWindow;
	}
});

test('AcquisitionObserver handles visitor_id rotation for Clarity and waits for Clarity consentv2 re-grant ordering', async () => {
	const previousWindow = globalThis.window;
	const target = new EventTarget();
	const doc = new EventTarget();
	const { runtime, values } = browser();
	runtime.analyticsEnabled = true;
	runtime.href = 'https://sealos.cn/downloads?utm_source=bing';
	target.dataLayer = runtime.consentUpdates;
	target.location = { href: runtime.href, assign: () => {} };
	globalThis.window = target;
	const clarityCalls = [];
	const rybbitCalls = [];
	target.rybbit = { event: (name, properties) => rybbitCalls.push({ name, properties }) };
	target.clarity = (...args) => clarityCalls.push(args);

	class Anchor {
		constructor(href) {
			this.href = href;
		}
		closest() {
			return this;
		}
	}

	const claritySource = await readFile('libs/components/ClarityAnalytics.tsx', 'utf8');
	const observerCode = ts.transpileModule(observerSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;
	const clarityCode = ts.transpileModule(claritySource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;

	let observerCleanup;
	let clarityCleanup;
	try {
		const obsExports = {};
		vm.runInNewContext(observerCode, {
			exports: obsExports,
			require: (name) =>
				name === 'react'
					? {
							useRef: (current) => ({ current }),
							useEffect: (effect) => {
								observerCleanup = effect();
							},
						}
					: { ...api, createBrowserAcquisitionRuntime: () => runtime },
			window: target,
			document: doc,
			Element: Anchor,
			HTMLAnchorElement: Anchor,
			URL,
		});

		const clrExports = {};
		vm.runInNewContext(clarityCode, {
			exports: clrExports,
			require: (name) => {
				if (name === 'react') {
					const reactHooks = {
						useState: (initial) => [initial, () => {}],
						useEffect: (effect) => {
							clarityCleanup = effect();
						},
					};
					return {
						__esModule: true,
						...reactHooks,
						default: reactHooks,
					};
				}
				if (name === 'next/script') return 'NextScript';
				if (name === '@/libs/seo/clarity') {
					return { normalizeClarityProjectId: (v) => v, getClarityScriptUrl: (v) => v };
				}
				return { ...api, createBrowserAcquisitionRuntime: () => runtime };
			},
			window: target,
			Event,
		});

		// Deliberately mount AcquisitionObserver BEFORE ClarityAnalytics (worst-case registration order).
		obsExports.AcquisitionObserver({ clarityEnabled: true });
		clrExports.ClarityAnalytics({ projectId: 'proj_1234' });

		// Visitor rotation while granted must reset Clarity journey and re-emit acquisition_visit.
		values.set('sealos_acquisition_visitor_v1', '11111111-1111-4111-8111-111111111111');
		target.dispatchEvent(Object.assign(new Event('storage'), { key: 'sealos_acquisition_consent_v1' }));

		assert.deepEqual(
			rybbitCalls.map((c) => c.properties.visitor_id),
			['c85cd505-fb10-4ff9-a8f4-4ba89fbe6643', '11111111-1111-4111-8111-111111111111'],
		);
		assert.equal(clarityCalls.filter((args) => args[0] === 'event' && args[1] === 'acquisition_visit').length, 2);

		// Deny then re-grant: consentv2 granted MUST precede the re-granted acquisition_visit event.
		target.dataLayer.push(['consent', 'update', { analytics_storage: 'denied' }]);
		await Promise.resolve();
		const deniedIdx = clarityCalls.findIndex(
			(args) => args[0] === 'consentv2' && args[1]?.analytics_Storage === 'denied',
		);
		assert.notEqual(deniedIdx, -1);

		const beforeRegrantLen = clarityCalls.length;
		target.dataLayer.push(['consent', 'update', { analytics_storage: 'granted' }]);
		await Promise.resolve();
		const tail = JSON.parse(JSON.stringify(clarityCalls.slice(beforeRegrantLen)));
		assert.deepEqual(tail, [
			['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
			['set', 'surface', 'website'],
			['set', 'source', 'bing'],
			['event', 'acquisition_visit'],
		]);
		observerCleanup?.();
		clarityCleanup?.();
	} finally {
		if (previousWindow === undefined) delete globalThis.window;
		else globalThis.window = previousWindow;
	}
});

test('captures and sanitizes utm_term, utm_content, and msclkid while preserving legacy shape when absent', () => {
	const legacy = browser();
	granted(legacy.runtime);
	const legacyFirst = api.readAcquisitionContext(legacy.runtime);
	assert.deepEqual(legacyFirst.source, { source: 'campaign', medium: 'cpc', campaign: 'launch' });

	const { runtime } = browser();
	granted(runtime);
	runtime.href =
		'https://sealos.cn/use-cases/zeabur-alternative?utm_source=bing&utm_medium=cpc&utm_campaign=zeabur&utm_term=docker+%E9%83%A8%E7%BD%B2/2026&utm_content=zeabur-alt-20261207&msclkid=AbCd1234_ef-5678';
	const first = api.readAcquisitionContext(runtime);
	assert.deepEqual(first.source, {
		source: 'bing',
		medium: 'cpc',
		campaign: 'zeabur',
		term: 'docker 部署/2026',
		content: 'zeabur-alt-20261207',
		msclkid: 'AbCd1234_ef-5678',
	});
	runtime.href = 'https://sealos.cn/use-cases/migrate-from-zeabur';
	const next = api.readAcquisitionContext(runtime);
	assert.deepEqual(next.source, first.source);

	for (const query of [
		'utm_source=bing&utm_term=13812345678',
		'utm_source=bing&utm_term=%2B86%20138%201234%205678',
		'utm_source=bing&utm_term=138-1234-5678',
		'utm_source=bing&utm_term=138%201234%205678',
		'utm_source=bing&utm_term=138.1234.5678',
		'utm_source=bing&utm_term=138_1234_5678',
		'utm_source=bing&utm_term=0086-138-1234-5678',
		'utm_source=bing&utm_content=tel:138-1234-5678',
		'utm_source=bing&utm_term=010-12345678',
		'utm_source=bing&utm_term=1234567890',
		'utm_source=bing&utm_content=812345678901',
		'utm_source=bing&utm_term=%2B1-555-123-4567',
		'utm_source=bing&utm_term=555-1234',
		'utm_source=bing&utm_term=user@example.com',
		'utm_source=bing&utm_content=https://evil.test/x',
		'utm_source=bing&utm_content=bad%0Aline',
		'utm_source=bing&msclkid=short',
		'utm_source=bing&msclkid=bad@id123456',
	]) {
		const check = browser();
		granted(check.runtime);
		check.runtime.href = `https://sealos.cn/use-cases/zeabur-alternative?${query}`;
		const source = api.readAcquisitionContext(check.runtime).source;
		assert.equal(source.term, undefined, query);
		assert.equal(source.content, undefined, query);
		assert.equal(source.msclkid, undefined, query);
	}

	const isoDateTag = browser();
	granted(isoDateTag.runtime);
	isoDateTag.runtime.href = 'https://sealos.cn/use-cases/zeabur-alternative?utm_source=bing&utm_content=2026-12-07';
	assert.equal(api.readAcquisitionContext(isoDateTag.runtime).source.content, '2026-12-07');
});

test('acquisition content and term accept the 128-character console contract boundary', () => {
	const { runtime } = browser();
	granted(runtime);
	runtime.href = `https://sealos.cn/blog/guide?utm_source=zhihu&utm_content=${'a'.repeat(128)}&utm_term=${'b'.repeat(128)}`;
	const accepted = api.readAcquisitionContext(runtime).source;
	assert.equal(accepted.content, 'a'.repeat(128));
	assert.equal(accepted.term, 'b'.repeat(128));

	const oversized = browser();
	granted(oversized.runtime);
	oversized.runtime.href = `https://sealos.cn/blog/guide?utm_source=zhihu&utm_content=${'a'.repeat(129)}&utm_term=${'b'.repeat(129)}`;
	const rejected = api.readAcquisitionContext(oversized.runtime).source;
	assert.equal(rejected.content, undefined);
	assert.equal(rejected.term, undefined);
});

test('acquisition-handoff client source avoids regex lookbehinds for Safari < 16.4 compatibility', async () => {
	const handoffSource = await readFile('libs/utils/acquisition-handoff.ts', 'utf8');
	assert.equal(/\(\?<[=!]/.test(handoffSource), false, 'acquisition-handoff.ts must not use regex lookbehinds');
});

test('readAcquisitionContext merges landing URL ad params when a matching 3-field shared cookie exists without localStorage', () => {
	const { runtime, cookies } = browser();
	granted(runtime);
	const sharedCookie = encode({
		version: 1,
		realm: 'china',
		visitor_id: HANDOFF_VISITOR,
		consent: {
			analytics_storage: 'granted',
			ad_storage: 'unspecified',
			ad_user_data: 'unspecified',
			ad_personalization: 'unspecified',
		},
		source: { source: 'bing', medium: 'cpc', campaign: 'zeabur' },
	});
	runtime.cookie = `${api.ACQUISITION_COOKIE}=${sharedCookie}`;
	runtime.href =
		'https://sealos.run/use-cases/zeabur-alternative?utm_source=bing&utm_medium=cpc&utm_campaign=zeabur&utm_term=kw&utm_content=ad1&msclkid=AbCd1234_ef-5678';

	const context = api.readAcquisitionContext(runtime);
	assert.equal(context.visitor_id, HANDOFF_VISITOR);
	assert.deepEqual(context.source, {
		source: 'bing',
		medium: 'cpc',
		campaign: 'zeabur',
		term: 'kw',
		content: 'ad1',
		msclkid: 'AbCd1234_ef-5678',
	});
	// Shared cookie must remain 3-field.
	assert.deepEqual(payload(cookies).source, { source: 'bing', medium: 'cpc', campaign: 'zeabur' });

	// Subsequent page without UTM params retains origin-local ad params from first_touch.
	runtime.href = 'https://sealos.run/pricing/payg';
	const next = api.readAcquisitionContext(runtime);
	assert.deepEqual(next.source, context.source);

	// Different campaign on URL must NOT inject unrelated term/content/msclkid into shared cookie's journey.
	const mismatch = browser();
	granted(mismatch.runtime);
	mismatch.runtime.cookie = `${api.ACQUISITION_COOKIE}=${sharedCookie}`;
	mismatch.runtime.href =
		'https://sealos.run/use-cases/zeabur-alternative?utm_source=google&utm_medium=cpc&utm_campaign=other&utm_term=unrelated&msclkid=AbCd1234_ef-5678';
	const mismatchContext = api.readAcquisitionContext(mismatch.runtime);
	assert.deepEqual(mismatchContext.source, { source: 'bing', medium: 'cpc', campaign: 'zeabur' });
});

test('encodeAcquisitionCookie omits term, content, and msclkid from Domain=sealos.run cookie while keeping origin-local ad params intact', () => {
	const context = {
		version: 1,
		realm: 'china',
		visitor_id: HANDOFF_VISITOR,
		source: {
			source: 'bing',
			medium: 'cpc',
			campaign: 'zeabur',
			term: 'Zeabur 替代',
			content: 'zeabur-alt-20261207',
			msclkid: 'AbCd1234_ef-5678',
		},
		consent: {
			analytics_storage: 'granted',
			ad_storage: 'unspecified',
			ad_user_data: 'unspecified',
			ad_personalization: 'unspecified',
		},
	};
	const encoded = api.encodeAcquisitionCookie(context);
	const rawJson = Buffer.from(encoded, 'base64url').toString('utf8');
	assert.ok(Buffer.byteLength(rawJson, 'utf8') <= 1800);
	const parsed = JSON.parse(rawJson);
	assert.equal(parsed.visitor_id, HANDOFF_VISITOR);
	assert.equal(parsed.consent.analytics_storage, 'granted');
	assert.deepEqual(parsed.source, { source: 'bing', medium: 'cpc', campaign: 'zeabur' });
	assert.equal('term' in parsed.source, false);
	assert.equal('content' in parsed.source, false);
	assert.equal('msclkid' in parsed.source, false);
	// Caller context must not be mutated.
	assert.equal(context.source.term, 'Zeabur 替代');
	assert.equal(context.source.content, 'zeabur-alt-20261207');
	assert.equal(context.source.msclkid, 'AbCd1234_ef-5678');

	// On sealos.run, repeated reads keep ad fields in origin-local storage while cookie stays 3-field.
	const { runtime, cookies } = browser();
	granted(runtime);
	runtime.href =
		'https://sealos.run/use-cases/zeabur-alternative?utm_source=bing&utm_medium=cpc&utm_campaign=zeabur&utm_term=Zeabur+%E6%9B%BF%E4%BB%A3&utm_content=v1&msclkid=AbCd1234_ef-5678';
	const first = api.readAcquisitionContext(runtime);
	assert.equal(first.source.term, 'Zeabur 替代');
	assert.equal(first.source.msclkid, 'AbCd1234_ef-5678');
	const savedCookie = payload(cookies);
	assert.deepEqual(savedCookie.source, { source: 'bing', medium: 'cpc', campaign: 'zeabur' });

	runtime.href = 'https://sealos.run/pricing/payg';
	const second = api.readAcquisitionContext(runtime);
	assert.deepEqual(second.source, first.source);
	assert.deepEqual(payload(cookies).source, { source: 'bing', medium: 'cpc', campaign: 'zeabur' });
});

test('isOfficialConsoleUrl and isAllowedHandoffTarget enforce exact HTTPS host whitelist', () => {
	for (const url of [
		'https://cloud.sealos.run/',
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk',
		'https://hzh.sealos.run/?openapp=system-workorder',
		'https://bja.sealos.run/',
		'https://gzg.sealos.run/',
		'https://sgp.sealos.run/',
	]) {
		assert.equal(api.isOfficialConsoleUrl(url), true, url);
		assert.equal(api.isAllowedHandoffTarget(url), true, url);
	}
	assert.equal(api.isAllowedHandoffTarget(INSTALLER), true);
	for (const url of [
		'https://tenant.sealos.run/',
		'https://cloud.sealos.run:8443/',
		'https://user:pass@cloud.sealos.run/',
		'http://cloud.sealos.run/',
		'https://cloud.sealos.run.evil.test/',
		'javascript:alert(1)',
	]) {
		assert.equal(api.isOfficialConsoleUrl(url), false, url);
		assert.equal(api.isAllowedHandoffTarget(url), false, url);
	}
});

test('decorateConsoleUrl appends attribution params without clobbering openapp or non-console URLs', () => {
	const decorated = api.decorateConsoleUrl(
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk',
		{
			source: 'bing',
			medium: 'cpc',
			campaign: 'rustdesk',
			term: 'RustDesk 自建',
			content: 'zeabur-alt-20261207',
			msclkid: 'AbCd1234_ef-5678',
		},
	);
	const parsed = new URL(decorated);
	assert.equal(parsed.searchParams.get('openapp'), 'system-template?templateName=rustdesk');
	assert.equal(parsed.searchParams.get('utm_source'), 'bing');
	assert.equal(parsed.searchParams.get('utm_medium'), 'cpc');
	assert.equal(parsed.searchParams.get('utm_campaign'), 'rustdesk');
	assert.equal(parsed.searchParams.get('utm_term'), 'RustDesk 自建');
	assert.equal(parsed.searchParams.get('utm_content'), 'zeabur-alt-20261207');
	assert.equal(parsed.searchParams.get('msclkid'), 'AbCd1234_ef-5678');

	const directUrl = 'https://cloud.sealos.run/?openapp=system-applaunchpad';
	assert.equal(api.decorateConsoleUrl(directUrl, { source: 'direct' }), directUrl);

	const existing = api.decorateConsoleUrl('https://cloud.sealos.run/?utm_source=existing', {
		source: 'bing',
		medium: 'cpc',
	});
	assert.equal(new URL(existing).searchParams.get('utm_source'), 'existing');
	assert.equal(new URL(existing).searchParams.get('utm_medium'), 'cpc');

	const external = 'https://example.com/?a=1';
	assert.equal(api.decorateConsoleUrl(external, { source: 'bing' }), external);
});

test('buildAcquisitionHandoffUrl and resolveAcquisitionHandoff round-trip console URLs with 3-field cookie and decorated Location', () => {
	const context = {
		version: 1,
		realm: 'china',
		visitor_id: HANDOFF_VISITOR,
		source: {
			source: 'bing',
			medium: 'cpc',
			campaign: 'rustdesk',
			term: 'RustDesk 自建',
			content: 'zeabur-alt-20261207',
			msclkid: 'AbCd1234_ef-5678',
		},
		consent: {
			analytics_storage: 'granted',
			ad_storage: 'unspecified',
			ad_user_data: 'unspecified',
			ad_personalization: 'unspecified',
		},
	};
	const consoleUrl = api.decorateConsoleUrl(
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk',
		context.source,
	);
	const handoff = api.buildAcquisitionHandoffUrl(context, consoleUrl);
	assert.ok(handoff?.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	const handoffParams = new URL(handoff).searchParams;
	assert.equal(handoffParams.get('term'), null);
	assert.equal(handoffParams.get('content'), null);
	assert.equal(handoffParams.get('msclkid'), null);

	const resolved = api.resolveAcquisitionHandoff(handoff, 'sealos.run');
	assert.equal(resolved.status, 302);
	assert.equal(resolved.location, consoleUrl);
	const cookiePayload = decodeSetCookie(resolved.setCookie);
	assert.equal(cookiePayload.visitor_id, HANDOFF_VISITOR);
	assert.deepEqual(cookiePayload.source, { source: 'bing', medium: 'cpc', campaign: 'rustdesk' });
	assert.equal('term' in cookiePayload.source, false);
	assert.equal('content' in cookiePayload.source, false);
	assert.equal('msclkid' in cookiePayload.source, false);
	assert.equal('platform_ids' in cookiePayload, false);
	assert.equal('sea_attr' in cookiePayload, false);

	// Even if a caller manually passes term/content/msclkid on the handoff query, the shared cookie strips them.
	const spoofed = api.resolveAcquisitionHandoff(
		handoffUrl({
			vid: HANDOFF_VISITOR,
			source: 'bing',
			medium: 'cpc',
			campaign: 'rustdesk',
			term: 'secret keyword',
			content: 'ad1',
			msclkid: 'AbCd1234_ef-5678',
			to: consoleUrl,
		}),
		'sealos.run',
	);
	assert.equal(spoofed.status, 302);
	assert.deepEqual(decodeSetCookie(spoofed.setCookie).source, {
		source: 'bing',
		medium: 'cpc',
		campaign: 'rustdesk',
	});

	const otherHost = api.resolveAcquisitionHandoff(handoff, 'sealos.cn');
	assert.deepEqual(otherHost, { status: 302, location: consoleUrl });
});

test('official console handoff preserves full first-touch attribution without widening the shared Cookie', () => {
	const { runtime } = browser();
	granted(runtime);
	runtime.href =
		'https://sealos.cn/blog/openclaw-guide?utm_source=zhihu&utm_medium=social&utm_campaign=agents&utm_term=openclaw&utm_content=openclaw-guide';
	const context = api.readAcquisitionContext(runtime);
	const consoleUrl = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dopenclaw';
	const handoff = api.buildAcquisitionHandoffUrl(context, consoleUrl);
	assert.ok(handoff);
	const handoffParams = new URL(handoff).searchParams;
	assert.equal(handoffParams.get('term'), null);
	assert.equal(handoffParams.get('content'), null);
	assert.equal(handoffParams.get('landing_page'), null);
	const target = new URL(handoffParams.get('to'));
	assert.equal(target.searchParams.get('openapp'), 'system-template?templateName=openclaw');
	assert.equal(target.searchParams.get('utm_source'), 'zhihu');
	assert.equal(target.searchParams.get('utm_medium'), 'social');
	assert.equal(target.searchParams.get('utm_campaign'), 'agents');
	assert.equal(target.searchParams.get('utm_term'), 'openclaw');
	assert.equal(target.searchParams.get('utm_content'), 'openclaw-guide');
	assert.equal(target.searchParams.get('landing_page'), '/blog/openclaw-guide');

	const resolved = api.resolveAcquisitionHandoff(handoff, 'sealos.run');
	assert.equal(resolved.status, 302);
	const location = new URL(resolved.location);
	assert.equal(location.searchParams.get('utm_content'), 'openclaw-guide');
	assert.equal(location.searchParams.get('utm_term'), 'openclaw');
	assert.equal(location.searchParams.get('landing_page'), '/blog/openclaw-guide');
	const saved = decodeSetCookie(resolved.setCookie);
	assert.deepEqual(saved.source, { source: 'zhihu', medium: 'social', campaign: 'agents' });
	assert.equal('term' in saved.source, false);
	assert.equal('content' in saved.source, false);
	assert.equal('landing_path' in saved, false);
	assert.equal('landing_page' in saved.source, false);
});

test('console handoff sanitizes existing attribution and never adds it to installer targets', () => {
	const context = {
		version: 1,
		realm: 'china',
		visitor_id: HANDOFF_VISITOR,
		source: { source: 'zhihu', term: 'safe-term', content: 'safe-content' },
		landing_path: '/blog/safe-guide',
		consent: HANDOFF_CONSENT,
	};
	const unsafeConsole =
		'https://cloud.sealos.run/?openapp=system-template&utm_content=bad%0Aline&utm_term=138-1234-5678&landing_page=%2Fblog%2F%25250Asecret';
	const handoff = api.buildAcquisitionHandoffUrl(context, unsafeConsole);
	assert.ok(handoff);
	const target = new URL(new URL(handoff).searchParams.get('to'));
	assert.equal(target.searchParams.get('utm_content'), 'safe-content');
	assert.equal(target.searchParams.get('utm_term'), 'safe-term');
	assert.equal(target.searchParams.get('landing_page'), '/blog/safe-guide');
	const resolved = api.resolveAcquisitionHandoff(handoff, 'sealos.run');
	assert.equal(resolved.status, 302);
	assert.equal(new URL(resolved.location).searchParams.get('landing_page'), '/blog/safe-guide');

	const installerHandoff = api.buildAcquisitionHandoffUrl(context, INSTALLER);
	assert.ok(installerHandoff);
	assert.equal(new URL(installerHandoff).searchParams.get('to'), INSTALLER);
	const installer = api.resolveAcquisitionHandoff(installerHandoff, 'sealos.run');
	assert.equal(installer.status, 302);
	assert.equal(installer.location, INSTALLER);
	assert.ok(installer.setCookie);
	assert.equal(new URL(installer.location).search, '');
});

test('console handoff removes separated PII from existing core attribution query parameters', () => {
	for (const [field, safeFallback] of [
		['utm_source', 'google'],
		['utm_medium', 'organic'],
		['utm_campaign', 'agents'],
	]) {
		const handoff = api.buildAcquisitionHandoffUrl(
			{
				version: 1,
				realm: 'china',
				visitor_id: HANDOFF_VISITOR,
				source: { source: 'google', medium: 'organic', campaign: 'agents' },
				consent: HANDOFF_CONSENT,
			},
			`https://cloud.sealos.run/?${field}=138-1234-5678`,
		);
		assert.ok(handoff);
		const target = new URL(new URL(handoff).searchParams.get('to'));
		assert.equal(target.searchParams.get(field), safeFallback, field);
		assert.equal(target.searchParams.get('utm_source'), 'google');

		const resolved = api.resolveAcquisitionHandoff(
			handoffUrl({
				vid: HANDOFF_VISITOR,
				to: `https://cloud.sealos.run/?${field}=138-1234-5678`,
			}),
			'sealos.run',
		);
		assert.equal(resolved.status, 302);
		assert.equal(new URL(resolved.location).searchParams.has(field), false, field);
	}
});

test('console handoff rejects encoded control characters at every landing-path decoding depth', () => {
	for (const landingPage of [
		'/blog/%0Asecret',
		'/blog/%00secret',
		'/blog/%C2%85secret',
		'/blog/%25250Asecret',
		'/blog/%252525250Asecret',
		'/blog/line\nbreak',
	]) {
		const context = {
			version: 1,
			realm: 'china',
			visitor_id: HANDOFF_VISITOR,
			source: { source: 'zhihu' },
			landing_path: '/blog/safe-guide',
			consent: HANDOFF_CONSENT,
		};
		const handoff = api.buildAcquisitionHandoffUrl(
			context,
			`https://cloud.sealos.run/?landing_page=${encodeURIComponent(landingPage)}`,
		);
		assert.ok(handoff);
		const target = new URL(new URL(handoff).searchParams.get('to'));
		assert.equal(target.searchParams.get('landing_page'), '/blog/safe-guide', landingPage);
	}
	for (const landingPage of ['/blog/%0Asecret', '/blog/%25250Asecret', '/blog/%C2%85secret']) {
		assert.equal(api.sanitizeLandingPath(landingPage), undefined, landingPage);
	}
});

test('console handoff keeps legacy URLs and consent boundaries while rejecting attributed non-console targets', () => {
	const context = {
		version: 1,
		realm: 'china',
		visitor_id: HANDOFF_VISITOR,
		source: { source: 'zhihu', term: 'safe-term', content: 'safe-content' },
		landing_path: '/blog/guide',
		consent: HANDOFF_CONSENT,
	};
	const legacy = api.resolveAcquisitionHandoff(
		handoffUrl({ vid: HANDOFF_VISITOR, source: 'google', to: 'https://cloud.sealos.run/' }),
		'sealos.run',
	);
	assert.equal(legacy.status, 302);
	assert.equal(legacy.location, 'https://cloud.sealos.run/');
	assert.deepEqual(decodeSetCookie(legacy.setCookie).source, { source: 'google' });

	const denied = api.buildAcquisitionHandoffUrl(
		{ ...context, visitor_id: undefined, consent: { ...HANDOFF_CONSENT, analytics_storage: 'denied' } },
		'https://cloud.sealos.run/',
	);
	assert.ok(denied);
	const deniedParams = new URL(denied).searchParams;
	assert.equal(deniedParams.get('clear'), '1');
	assert.equal(deniedParams.get('to'), 'https://cloud.sealos.run/');

	for (const to of [
		`${INSTALLER}?utm_source=zhihu`,
		'https://example.com/?utm_source=zhihu&landing_page=%2Fblog%2Fguide',
		'https://tenant.sealos.run/?utm_content=guide',
	]) {
		assert.deepEqual(api.resolveAcquisitionHandoff(handoffUrl({ vid: HANDOFF_VISITOR, to }), 'sealos.run'), {
			status: 400,
		});
	}
});

test('handoff rejects spoofed console subdomains, credentials, ports, and non-HTTPS targets with 400', () => {
	for (const to of [
		'https://tenant.sealos.run/',
		'https://cloud.sealos.run:8443/',
		'https://user:pass@cloud.sealos.run/',
		'http://cloud.sealos.run/',
		'https://cloud.sealos.run.evil.test/',
	]) {
		assert.deepEqual(
			api.resolveAcquisitionHandoff(handoffUrl({ vid: HANDOFF_VISITOR, to }), 'sealos.run'),
			{ status: 400 },
			to,
		);
	}
});

function funnelObserverHarness(prepare = () => {}, { clarityEnabled = false } = {}) {
	const { runtime, cookies } = browser();
	prepare(runtime);
	const target = new EventTarget();
	const doc = new EventTarget();
	doc.referrer = runtime.referrer;
	const docListeners = [];
	const origDocAdd = doc.addEventListener.bind(doc);
	doc.addEventListener = (type, listener, options) => {
		docListeners.push({ type, options });
		return origDocAdd(type, listener, options);
	};
	const rybbitCalls = [];
	const clarityCalls = [];
	const assigned = [];
	const timeouts = new Map();
	let nextTimerId = 1;
	let cleanup;
	const react = {
		useRef: (current) => ({ current }),
		useEffect: (effect) => {
			cleanup = effect();
		},
	};
	class MockElement {
		constructor(attrs = {}, parentElement = null) {
			this.attrs = { ...attrs };
			this.dataset = {};
			this.parentElement = parentElement;
		}
		getAttribute(name) {
			return name in this.attrs ? this.attrs[name] : null;
		}
		matches(selector) {
			for (const part of selector.split(',').map((s) => s.trim())) {
				if (part === 'a[download]' && this instanceof MockAnchor && 'download' in this.attrs) return true;
				if (
					part === 'a[data-desktop-download]' &&
					this instanceof MockAnchor &&
					'data-desktop-download' in this.attrs
				)
					return true;
				if (part === '[data-track]' && 'data-track' in this.attrs) return true;
				if (
					part === 'a[href]' &&
					this instanceof MockAnchor &&
					typeof this.href === 'string' &&
					this.href.length > 0
				)
					return true;
			}
			return false;
		}
		closest(selector) {
			for (let cur = this; cur; cur = cur.parentElement) {
				if (cur.matches(selector)) return cur;
			}
			return null;
		}
	}
	class MockAnchor extends MockElement {
		constructor(href, attrs = {}) {
			super(attrs);
			this.href = href;
			this.target = attrs.target ?? '';
		}
	}
	target.location = {
		href: runtime.href,
		assign: (url) => assigned.push(url),
	};
	const updateUrl = (url) => {
		if (url !== undefined && url !== null) {
			const resolved = new URL(String(url), target.location.href).toString();
			target.location.href = resolved;
			runtime.href = resolved;
		}
	};
	const nativePushCalls = [];
	const nativeReplaceCalls = [];
	const history = {
		pushState(_state, _unused, url) {
			nativePushCalls.push(url);
			updateUrl(url);
		},
		replaceState(_state, _unused, url) {
			nativeReplaceCalls.push(url);
			updateUrl(url);
		},
	};
	target.history = history;
	target.dataLayer = runtime.consentUpdates;
	const scheduleTimeout = (fn) => {
		const id = nextTimerId++;
		timeouts.set(id, fn);
		return id;
	};
	const cancelTimeout = (id) => {
		timeouts.delete(id);
	};
	target.setTimeout = scheduleTimeout;
	target.clearTimeout = cancelTimeout;
	const exports = {};
	const componentCode = ts.transpileModule(observerSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
	}).outputText;
	vm.runInNewContext(componentCode, {
		exports,
		require: (name) =>
			name === 'react'
				? react
				: {
						...api,
						createBrowserAcquisitionRuntime: () => runtime,
						subscribeAcquisitionConsent: (listener) => {
							target.addEventListener('sealos_consent_update', listener);
							return () => target.removeEventListener('sealos_consent_update', listener);
						},
					},
		window: target,
		document: doc,
		Element: MockElement,
		HTMLAnchorElement: MockAnchor,
		URL,
		CustomEvent,
		setTimeout: scheduleTimeout,
		clearTimeout: cancelTimeout,
	});
	exports.AcquisitionObserver({ clarityEnabled });
	return {
		runtime,
		cookies,
		window: target,
		document: doc,
		history,
		nativePushCalls,
		nativeReplaceCalls,
		docListeners,
		rybbitCalls,
		clarityCalls,
		assigned,
		timeouts,
		MockElement,
		MockAnchor,
		flushTimeouts: () => {
			for (const [id, fn] of Array.from(timeouts.entries())) {
				timeouts.delete(id);
				fn();
			}
		},
		consent: (allowed) => {
			api.setAcquisitionAnalyticsConsent(runtime, allowed);
			target.dispatchEvent(new Event('sealos_consent_update'));
		},
		ready: () => {
			target.rybbit = { event: (name, properties) => rybbitCalls.push({ name, properties }) };
			target.clarity = (...args) => clarityCalls.push(args);
			target.dispatchEvent(new Event('sealos:analytics-ready'));
			target.dispatchEvent(new Event('sealos:clarity-ready'));
		},
		clickElement: (el, options = {}) => {
			const event = Object.defineProperty(new Event('click', { cancelable: true }), 'target', {
				value: el,
			});
			Object.assign(
				event,
				{ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false },
				options,
			);
			if (options.prevent) event.preventDefault();
			doc.dispatchEvent(event);
			return event;
		},
		auxclickElement: (el, options = {}) => {
			const event = Object.defineProperty(new Event('auxclick', { cancelable: true }), 'target', {
				value: el,
			});
			Object.assign(
				event,
				{ button: 1, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false },
				options,
			);
			if (options.prevent) event.preventDefault();
			doc.dispatchEvent(event);
			return event;
		},
		cleanup: () => cleanup?.(),
	};
}

test('Rybbit events include page_path and campaign/term/content while omitting msclkid and keeping Clarity contract unchanged', () => {
	const h = funnelObserverHarness(
		(runtime) => {
			runtime.analyticsEnabled = true;
			runtime.href =
				'https://sealos.cn/use-cases/zeabur-alternative?utm_source=bing&utm_medium=cpc&utm_campaign=zeabur&utm_term=Zeabur+%E6%9B%BF%E4%BB%A3&utm_content=v1-20261207&msclkid=AbCd1234_ef-5678&secret=leak';
		},
		{ clarityEnabled: true },
	);
	h.ready();
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'acquisition_visit');
	const props = h.rybbitCalls[0].properties;
	assert.equal(props.visitor_id, api.readAcquisitionContext(h.runtime).visitor_id);
	assert.equal(props.surface, 'website');
	assert.equal(props.source, 'bing');
	assert.equal(props.medium, 'cpc');
	assert.equal(props.campaign, 'zeabur');
	assert.equal(props.term, 'Zeabur 替代');
	assert.equal(props.content, 'v1-20261207');
	assert.equal(props.page_path, '/use-cases/zeabur-alternative');
	assert.equal('msclkid' in props, false);
	assert.equal('secret' in props, false);
	assert.deepEqual(h.clarityCalls, [
		['set', 'surface', 'website'],
		['set', 'source', 'bing'],
		['event', 'acquisition_visit'],
	]);
	h.cleanup();
});

test('declarative data-track attributes emit template_click and cta_click, and unmarked official console links auto-emit console_click', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/use-cases/remote-self-hosted?utm_source=bing&utm_campaign=remote';
	});
	h.ready();
	h.rybbitCalls.length = 0;

	const templateAnchor = new h.MockAnchor(
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk',
		{
			'data-track': 'template_click',
			'data-template-slug': 'rustdesk',
			target: '_blank',
		},
	);
	h.clickElement(templateAnchor);
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'template_click');
	assert.equal(h.rybbitCalls[0].properties.template_slug, 'rustdesk');
	assert.equal(h.rybbitCalls[0].properties.destination_host, 'cloud.sealos.run');

	const ctaAnchor = new h.MockAnchor('/use-cases/migrate-from-zeabur', {
		'data-track': 'cta_click',
		'data-track-label': 'zeabur_to_migrate',
	});
	h.clickElement(ctaAnchor);
	assert.equal(h.rybbitCalls.length, 2);
	assert.equal(h.rybbitCalls[1].name, 'cta_click');
	assert.equal(h.rybbitCalls[1].properties.cta_label, 'zeabur_to_migrate');
	assert.equal(h.rybbitCalls[1].properties.destination_path, '/use-cases/migrate-from-zeabur');

	const consoleAnchor = new h.MockAnchor('https://cloud.sealos.run/?openapp=system-dbprovider', {
		target: '_blank',
	});
	h.clickElement(consoleAnchor);
	assert.equal(h.rybbitCalls.length, 3);
	assert.equal(h.rybbitCalls[2].name, 'console_click');
	assert.equal(h.rybbitCalls[2].properties.destination_host, 'cloud.sealos.run');
	assert.equal(h.rybbitCalls[2].properties.destination_path, '/');
	assert.equal(h.rybbitCalls[2].properties.openapp, 'system-dbprovider');
	assert.equal('cta_label' in h.rybbitCalls[2].properties, false);

	// Official console links explicitly marked data-track='cta_click' (e.g. Navbar, Launchpad, Zeabur workorder)
	// preserve cta_click so existing Rybbit cta_click funnels do not break.
	const labeledCtaConsoleAnchor = new h.MockAnchor('https://cloud.sealos.run/?openapp=system-applaunchpad', {
		'data-track': 'cta_click',
		'data-track-label': 'launchpad_create',
		target: '_blank',
	});
	h.clickElement(labeledCtaConsoleAnchor);
	assert.equal(h.rybbitCalls.length, 4);
	assert.equal(h.rybbitCalls[3].name, 'cta_click');
	assert.equal(h.rybbitCalls[3].properties.cta_label, 'launchpad_create');
	assert.equal(h.rybbitCalls[3].properties.destination_path, '/');

	// Official console links explicitly marked data-track='console_click' emit console_click with cta_label.
	const labeledConsoleAnchor = new h.MockAnchor('https://cloud.sealos.run/?openapp=system-devbox', {
		'data-track': 'console_click',
		'data-track-label': 'devbox_hero_create',
		target: '_blank',
	});
	h.clickElement(labeledConsoleAnchor);
	assert.equal(h.rybbitCalls.length, 5);
	assert.equal(h.rybbitCalls[4].name, 'console_click');
	assert.equal(h.rybbitCalls[4].properties.cta_label, 'devbox_hero_create');
	assert.equal(h.rybbitCalls[4].properties.destination_host, 'cloud.sealos.run');
	assert.equal(h.rybbitCalls[4].properties.openapp, 'system-devbox');

	// Empty data-track-label='' on a nested [data-track] child falls back to the enclosing console anchor's label.
	const nestedEmptyLabelAnchor = new h.MockAnchor('https://cloud.sealos.run/?openapp=system-devbox', {
		'data-track-label': 'anchor_fallback_label',
		target: '_blank',
	});
	const nestedChild = new h.MockElement(
		{ 'data-track': 'console_click', 'data-track-label': '' },
		nestedEmptyLabelAnchor,
	);
	h.clickElement(nestedChild);
	assert.equal(h.rybbitCalls.length, 6);
	assert.equal(h.rybbitCalls[5].name, 'console_click');
	assert.equal(h.rybbitCalls[5].properties.cta_label, 'anchor_fallback_label');
	h.cleanup();
});

test('sealos.cn _blank official console click swaps href for native tab open, survives rapid double-click without double-wrapping, and restores after macrotask', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/use-cases/remote-self-hosted?utm_source=bing&msclkid=AbCd1234_ef-5678';
	});
	h.ready();
	const origHref = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk';
	const anchor = new h.MockAnchor(origHref, { target: '_blank' });

	const firstEvent = h.clickElement(anchor);
	const secondEvent = h.clickElement(anchor);
	assert.equal(firstEvent.defaultPrevented, false);
	assert.equal(secondEvent.defaultPrevented, false);
	assert.ok(anchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	const handoff = new URL(anchor.href);
	const innerTo = handoff.searchParams.get('to');
	assert.ok(innerTo?.startsWith('https://cloud.sealos.run/'));
	assert.equal(innerTo?.includes('/api/acquisition/handoff'), false);
	assert.equal(new URL(innerTo).searchParams.get('openapp'), 'system-template?templateName=rustdesk');
	assert.equal(new URL(innerTo).searchParams.get('msclkid'), 'AbCd1234_ef-5678');
	assert.equal(anchor.dataset.sealosOrigHref, origHref);

	h.flushTimeouts();
	assert.equal(anchor.href, origHref);
	assert.equal(anchor.dataset.sealosOrigHref, undefined);
	h.cleanup();
});

test('sealos.cn _self official console click prevents default and assigns handoff URL; sealos.run same-domain console click decorates directly without handoff hop', () => {
	const cn = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/products/launchpad?utm_source=bing&utm_campaign=docker';
	});
	cn.ready();
	const selfAnchor = new cn.MockAnchor('https://cloud.sealos.run/?openapp=system-applaunchpad');
	const evSelf = cn.clickElement(selfAnchor);
	assert.equal(evSelf.defaultPrevented, true);
	assert.equal(cn.assigned.length, 1);
	assert.ok(cn.assigned[0].startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));

	const metaEvent = cn.clickElement(selfAnchor, { metaKey: true });
	const rightEvent = cn.clickElement(selfAnchor, { button: 2 });
	assert.equal(metaEvent.defaultPrevented, false);
	assert.equal(rightEvent.defaultPrevented, false);
	assert.equal(cn.assigned.length, 1);
	cn.cleanup();

	const run = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.run/products/launchpad?utm_source=bing&utm_campaign=docker';
	});
	run.ready();
	const runAnchor = new run.MockAnchor('https://cloud.sealos.run/?openapp=system-applaunchpad');
	const evRun = run.clickElement(runAnchor);
	assert.equal(evRun.defaultPrevented, true);
	assert.equal(run.assigned.length, 1);
	assert.equal(run.assigned[0].includes('/api/acquisition/handoff'), false);
	assert.equal(new URL(run.assigned[0]).searchParams.get('utm_source'), 'bing');
	assert.equal(new URL(run.assigned[0]).searchParams.get('utm_campaign'), 'docker');
	run.cleanup();
});

test('dispatchAcquisitionEvent routes migration_prompt_copy through AcquisitionObserver consent queue and drops on denial', async () => {
	const eventsSource = await readFile('libs/utils/acquisition-events.ts', 'utf8');
	const eventsCode = ts.transpileModule(eventsSource, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	}).outputText;
	const h = funnelObserverHarness((runtime) => {
		runtime.href = 'https://sealos.cn/use-cases/migrate-from-zeabur?utm_source=bing';
	});
	const evExports = {};
	vm.runInNewContext(eventsCode, {
		exports: evExports,
		window: h.window,
		CustomEvent,
	});

	// Before consent: must not queue.
	evExports.dispatchAcquisitionEvent('migration_prompt_copy', { deployment_type: 'shared' });
	h.ready();
	assert.equal(h.rybbitCalls.length, 0);

	// After consent before SDK ready (reset rybbit to undefined): queues and flushes once ready.
	delete h.window.rybbit;
	h.consent(true);
	evExports.dispatchAcquisitionEvent('migration_prompt_copy', { deployment_type: 'shared' });
	assert.equal(h.rybbitCalls.length, 0);
	h.ready();
	const copyEvent = h.rybbitCalls.find((c) => c.name === 'migration_prompt_copy');
	assert.ok(copyEvent);
	assert.equal(copyEvent.properties.deployment_type, 'shared');
	assert.equal(copyEvent.properties.page_path, '/use-cases/migrate-from-zeabur');

	// Denial clears queued events before ready.
	delete h.window.rybbit;
	h.rybbitCalls.length = 0;
	evExports.dispatchAcquisitionEvent('migration_prompt_copy', { deployment_type: 'shared' });
	h.consent(false);
	h.ready();
	assert.equal(h.rybbitCalls.length, 0);
	h.cleanup();
});

test('resolveAcquisitionHandoff rejects control characters with 400 and emits ASCII-safe Location headers for non-ASCII paths', () => {
	// CR/LF header injection in decoded `to` must return 400 rather than throwing in Headers.
	const crlf = api.resolveAcquisitionHandoff(
		'https://sealos.run/api/acquisition/handoff?to=https%3A%2F%2Fcloud.sealos.run%2F%250D%250ASet-Cookie%3A%2520x%3D1',
		'sealos.run',
	);
	// Even double-decoded or directly percent-encoded CR/LF (`%0D%0A` inside query param value) must be rejected:
	const rawCrlf = api.resolveAcquisitionHandoff(
		`https://sealos.run/api/acquisition/handoff?to=${encodeURIComponent('https://cloud.sealos.run/\r\nSet-Cookie: x=1')}`,
		'sealos.run',
	);
	assert.equal(rawCrlf.status, 400);

	const rawTab = api.resolveAcquisitionHandoff(
		`https://sealos.run/api/acquisition/handoff?to=${encodeURIComponent('https://cloud.sealos.run/\tpath')}`,
		'sealos.run',
	);
	assert.equal(rawTab.status, 400);

	// Double-encoded `%0D%0A` is literal ASCII `%250D` (safe), whereas single-encoded `%0D%0A` decodes to `\r\n`:
	assert.equal(crlf.status, 302);
	assert.doesNotThrow(() => new Headers({ Location: crlf.location }));

	// Raw non-ASCII path characters must be normalized by URL serialization so `new Headers({ Location })` never throws ByteString TypeError.
	const unicode = api.resolveAcquisitionHandoff(
		`https://sealos.run/api/acquisition/handoff?to=${encodeURIComponent('https://cloud.sealos.run/中文?openapp=system-template%3FtemplateName%3Drustdesk')}`,
		'sealos.run',
	);
	assert.equal(unicode.status, 302);
	assert.equal(
		unicode.location,
		'https://cloud.sealos.run/%E4%B8%AD%E6%96%87?openapp=system-template%3FtemplateName%3Drustdesk',
	);
	assert.doesNotThrow(() => new Headers({ Location: unicode.location }));
});

test('sealos:track protects all reserved attribution keys and safely drops non-string property values without crashing', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href =
			'https://sealos.cn/use-cases/zeabur-alternative?utm_source=bing&utm_medium=cpc&utm_campaign=zeabur&utm_term=kw&utm_content=ad1&msclkid=AbCd1234_ef-5678';
	});
	h.ready();
	h.rybbitCalls.length = 0;

	// Attempt to overwrite all reserved attribution keys and inject non-string / array / object values.
	assert.doesNotThrow(() => {
		h.window.dispatchEvent(
			new CustomEvent('sealos:track', {
				detail: {
					name: 'cta_click',
					properties: {
						source: 'attacker',
						medium: 'spoof-medium',
						campaign: 'spoof-campaign',
						term: 'spoof-term',
						content: 'spoof-content',
						page_path: '/fake',
						visitor_id: 'fake-vid',
						surface: 'fake-surface',
						msclkid: 'spoof-click',
						ids: [1, 2],
						count: 3,
						nested: { a: 1 },
						cta_label: 'valid_label',
					},
				},
			}),
		);
	});

	assert.equal(h.rybbitCalls.length, 1);
	const props = h.rybbitCalls[0].properties;
	assert.equal(props.source, 'bing');
	assert.equal(props.medium, 'cpc');
	assert.equal(props.campaign, 'zeabur');
	assert.equal(props.term, 'kw');
	assert.equal(props.content, 'ad1');
	assert.equal(props.page_path, '/use-cases/zeabur-alternative');
	assert.equal(props.surface, 'website');
	assert.equal('msclkid' in props, false);
	assert.equal('ids' in props, false);
	assert.equal('count' in props, false);
	assert.equal('nested' in props, false);
	assert.equal(props.cta_label, 'valid_label');

	// Non-object properties payload must not crash.
	assert.doesNotThrow(() => {
		h.window.dispatchEvent(
			new CustomEvent('sealos:track', {
				detail: { name: 'cta_click', properties: ['bad'] },
			}),
		);
	});
	assert.equal(h.rybbitCalls.length, 2);
	h.cleanup();
});

test('AcquisitionObserver uses bubble click/auxclick listeners, skips canceled/alt/right clicks, and keeps modified + middle-click handoff in sync with tracking', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/products/app-store/reactive-resume?utm_source=bing&utm_campaign=appstore';
	});
	h.ready();
	h.rybbitCalls.length = 0;

	// Must attach click in bubble phase (capture not true) so React bubble onClick preventDefault runs first.
	const clickReg = h.docListeners.find((entry) => entry.type === 'click');
	assert.ok(clickReg);
	assert.notEqual(clickReg.options, true);
	const auxReg = h.docListeners.find((entry) => entry.type === 'auxclick');
	assert.ok(auxReg);
	assert.notEqual(auxReg.options, true);

	const origHref = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3DReactive-Resume';
	const selfConsoleAnchor = new h.MockAnchor(origHref, {
		'data-track': 'template_click',
		'data-template-slug': 'Reactive-Resume',
	});

	// Canceled click (e.g., React e.preventDefault()): no tracking, no navigation, no href mutation.
	h.clickElement(selfConsoleAnchor, { prevent: true });
	assert.equal(h.rybbitCalls.length, 0);
	assert.equal(h.assigned.length, 0);
	assert.equal(selfConsoleAnchor.href, origHref);

	// Alt-click ("Save Link As") and right-click: no tracking, no navigation, no href mutation.
	h.clickElement(selfConsoleAnchor, { altKey: true });
	h.clickElement(selfConsoleAnchor, { button: 2 });
	h.auxclickElement(selfConsoleAnchor, { button: 2 });
	assert.equal(h.rybbitCalls.length, 0);
	assert.equal(h.assigned.length, 0);
	assert.equal(selfConsoleAnchor.href, origHref);

	// Cmd-click (metaKey): emits tracking AND swaps href to handoff URL for native new-tab attribution.
	const cmdEvent = h.clickElement(selfConsoleAnchor, { metaKey: true });
	assert.equal(cmdEvent.defaultPrevented, false);
	assert.equal(h.assigned.length, 0);
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'template_click');
	assert.ok(selfConsoleAnchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	h.flushTimeouts();
	assert.equal(selfConsoleAnchor.href, origHref);

	// Middle-click (auxclick button === 1): emits tracking AND swaps href to handoff URL.
	const midEvent = h.auxclickElement(selfConsoleAnchor, { button: 1 });
	assert.equal(midEvent.defaultPrevented, false);
	assert.equal(h.assigned.length, 0);
	assert.equal(h.rybbitCalls.length, 2);
	assert.equal(h.rybbitCalls[1].name, 'template_click');
	assert.ok(selfConsoleAnchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	h.flushTimeouts();
	assert.equal(selfConsoleAnchor.href, origHref);

	// Middle-click on non-anchor button must not emit tracking.
	const nonAnchorBtn = new h.MockElement({ 'data-track': 'cta_click', 'data-track-label': 'btn_only' });
	h.auxclickElement(nonAnchorBtn, { button: 1 });
	assert.equal(h.rybbitCalls.length, 2);

	h.cleanup();
});

test('AcquisitionObserver restores swapped _blank href immediately on blur/contextmenu and never overwrites concurrent href updates', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/use-cases/remote-self-hosted?utm_source=bing';
	});
	h.ready();

	const origHref = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk';
	const anchor = new h.MockAnchor(origHref, { target: '_blank' });

	// 1. Window blur restores href immediately even when setTimeout is background-throttled.
	h.clickElement(anchor);
	assert.ok(anchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	h.window.dispatchEvent(new Event('blur'));
	assert.equal(anchor.href, origHref);
	assert.equal(anchor.dataset.sealosOrigHref, undefined);

	// 2. Contextmenu restores href immediately before copy-link menu opens.
	h.clickElement(anchor);
	assert.ok(anchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	h.document.dispatchEvent(new Event('contextmenu'));
	assert.equal(anchor.href, origHref);

	// 3. Concurrent href mutation before restore timer fires must NOT be clobbered.
	h.clickElement(anchor);
	assert.ok(anchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	const updatedHref = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dcrossdesk';
	anchor.href = updatedHref;
	h.flushTimeouts();
	assert.equal(anchor.href, updatedHref);
	assert.equal(anchor.dataset.sealosOrigHref, undefined);

	// 4. Unmount restores any still-swapped anchor immediately.
	h.clickElement(anchor);
	assert.ok(anchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	h.cleanup();
	assert.equal(anchor.href, updatedHref);
});

test('AcquisitionObserver tracks internal Next.js Link cta_click even after next/link calls preventDefault in bubble phase', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/use-cases/uu-remote-alternative?utm_source=bing&utm_campaign=remote';
	});
	h.ready();
	h.rybbitCalls.length = 0;

	// Internal Next.js <Link> calls event.preventDefault() in React's earlier bubble handler.
	const internalLink = new h.MockAnchor('https://sealos.cn/products/app-store/rustdesk', {
		'data-track': 'cta_click',
		'data-track-label': 'uu_compare_rustdesk',
	});
	h.clickElement(internalLink, { prevent: true });
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'cta_click');
	assert.equal(h.rybbitCalls[0].properties.cta_label, 'uu_compare_rustdesk');
	assert.equal(h.rybbitCalls[0].properties.destination_path, '/products/app-store/rustdesk');
	assert.equal(h.assigned.length, 0);

	// Relative internal href with explicit _self target also tracks.
	const relativeLink = new h.MockAnchor('/pricing/payg', {
		target: '_SELF',
		'data-track': 'cta_click',
		'data-track-label': 'pricing_payg',
	});
	h.clickElement(relativeLink, { prevent: true });
	assert.equal(h.rybbitCalls.length, 2);
	assert.equal(h.rybbitCalls[1].properties.cta_label, 'pricing_payg');
	assert.equal(h.rybbitCalls[1].properties.destination_path, '/pricing/payg');

	// Canceled external link or canceled non-anchor button must still be ignored.
	const canceledExternal = new h.MockAnchor('https://external.example/docs', {
		'data-track': 'cta_click',
		'data-track-label': 'ext',
	});
	h.clickElement(canceledExternal, { prevent: true });
	const canceledButton = new h.MockElement({
		'data-track': 'cta_click',
		'data-track-label': 'btn',
	});
	h.clickElement(canceledButton, { prevent: true });
	assert.equal(h.rybbitCalls.length, 2);
	h.cleanup();
});

test('AcquisitionObserver treats uppercase _BLANK and named targets as new-context links without hijacking current tab', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/use-cases/remote-self-hosted?utm_source=bing';
	});
	h.ready();

	const origHref = 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk';
	for (const targetAttr of ['_BLANK', ' _Blank ', 'sealos', '_parent', '_top']) {
		const anchor = new h.MockAnchor(origHref, { target: targetAttr });
		const event = h.clickElement(anchor);
		assert.equal(event.defaultPrevented, false, `target=${targetAttr} must not preventDefault`);
		assert.equal(h.assigned.length, 0, `target=${targetAttr} must not hijack current tab`);
		assert.ok(anchor.href.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`), `target=${targetAttr} swaps href`);
		h.flushTimeouts();
		assert.equal(anchor.href, origHref, `target=${targetAttr} restores href`);
	}

	// Explicit case-insensitive _SELF still uses same-tab handoff navigation.
	const selfAnchor = new h.MockAnchor(origHref, { target: '_SELF' });
	const selfEvent = h.clickElement(selfAnchor);
	assert.equal(selfEvent.defaultPrevented, true);
	assert.equal(h.assigned.length, 1);
	assert.ok(h.assigned[0].startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	h.cleanup();
});

test('resolveAcquisitionSource classifies search engines as organic and AI engines as ai_referral without overriding explicit UTM params', () => {
	for (const host of [
		'www.google.com',
		'www.google.com.hk',
		'm.baidu.com',
		'cn.bing.com',
		'www.sogou.com',
		'www.so.com',
		'm.sm.cn',
		'quark.cn',
	]) {
		const resolved = api.resolveAcquisitionSource({
			href: 'https://sealos.cn/blog/what-is-sealos',
			referrer: `https://${host}/search?q=sealos`,
		});
		assert.equal(resolved.source, host, host);
		assert.equal(resolved.medium, 'organic', host);
	}

	for (const host of [
		'chatgpt.com',
		'claude.ai',
		'perplexity.ai',
		'chat.deepseek.com',
		'kimi.moonshot.cn',
		'www.doubao.com',
		'yuanbao.tencent.com',
		'metaso.cn',
		'gemini.google.com',
	]) {
		const resolved = api.resolveAcquisitionSource({
			href: 'https://sealos.cn/blog/what-is-sealos',
			referrer: `https://${host}/`,
		});
		assert.equal(resolved.source, host, host);
		assert.equal(resolved.medium, 'ai_referral', host);
	}

	// Unknown external referrer stays without medium; direct stays without medium.
	const unknownRef = api.resolveAcquisitionSource({
		href: 'https://sealos.cn/blog/what-is-sealos',
		referrer: 'https://www.zhihu.com/question/123',
	});
	assert.equal(unknownRef.source, 'www.zhihu.com');
	assert.equal(unknownRef.medium, undefined);

	const direct = api.resolveAcquisitionSource({
		href: 'https://sealos.cn/blog/what-is-sealos',
		referrer: '',
	});
	assert.equal(direct.source, 'direct');
	assert.equal(direct.medium, undefined);

	// Explicit UTM params always take precedence and never inherit referrer medium.
	const taggedSocial = api.resolveAcquisitionSource({
		href: 'https://sealos.cn/blog/what-is-sealos?utm_source=zhihu&utm_medium=social&utm_content=what-is-sealos',
		referrer: 'https://www.google.com/',
	});
	assert.equal(taggedSocial.source, 'zhihu');
	assert.equal(taggedSocial.medium, 'social');
	assert.equal(taggedSocial.content, 'what-is-sealos');

	const taggedSourceOnly = api.resolveAcquisitionSource({
		href: 'https://sealos.cn/blog/what-is-sealos?utm_source=zhihu',
		referrer: 'https://www.google.com/',
	});
	assert.equal(taggedSourceOnly.source, 'zhihu');
	assert.equal(taggedSourceOnly.medium, undefined);

	// Auto-tagged paid search clicks (msclkid / e_keywordid / bd_vid / gclid) must not be misclassified as organic.
	for (const [href, referrer, expectedSource] of [
		['https://sealos.cn/?msclkid=AbCd1234_ef-5678', 'https://cn.bing.com/', 'cn.bing.com'],
		['https://sealos.cn/?e_keywordid=612345678901', 'https://www.baidu.com/', 'www.baidu.com'],
		['https://sealos.cn/?bd_vid=9876543210', 'https://www.baidu.com/', 'www.baidu.com'],
		['https://sealos.cn/?gclid=CjwKCAiA123456', 'https://www.google.com/', 'www.google.com'],
	]) {
		const paidAutoTag = api.resolveAcquisitionSource({ href, referrer });
		assert.equal(paidAutoTag.source, expectedSource, href);
		assert.equal(paidAutoTag.medium, undefined, href);
	}

	// End-to-end organic Google click decorates console URL and persists 3-field cookie with medium=organic.
	const { runtime } = browser();
	runtime.analyticsEnabled = true;
	runtime.href = 'https://sealos.cn/blog/deepseek-whale-persona-diary-template';
	runtime.referrer = 'https://www.google.com/search?q=deepseek';
	const context = api.readAcquisitionContext(runtime);
	assert.deepEqual(context.source, { source: 'www.google.com', medium: 'organic' });
	const decorated = api.decorateConsoleUrl(
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dastrbot&utm_content=deepseek-whale-persona-diary-template',
		context.source,
	);
	const parsedDecorated = new URL(decorated);
	assert.equal(parsedDecorated.searchParams.get('utm_source'), 'www.google.com');
	assert.equal(parsedDecorated.searchParams.get('utm_medium'), 'organic');
	assert.equal(parsedDecorated.searchParams.get('utm_content'), 'deepseek-whale-persona-diary-template');
	const handoff = api.buildAcquisitionHandoffUrl(context, decorated);
	const resolvedHandoff = api.resolveAcquisitionHandoff(handoff, 'sealos.run');
	assert.equal(resolvedHandoff.status, 302);
	assert.deepEqual(decodeSetCookie(resolvedHandoff.setCookie).source, {
		source: 'www.google.com',
		medium: 'organic',
	});
});

test('readAcquisitionContext persists sanitized first-touch landing_path in localStorage across navigation and excludes it from shared Cookie', () => {
	const { runtime, values } = browser();
	runtime.analyticsEnabled = true;
	runtime.href =
		'https://sealos.cn/blog/deepseek-whale-persona-diary-template?utm_source=zhihu&utm_medium=social&utm_content=deepseek-whale-persona-diary-template&token=secret#top';
	runtime.referrer = '';

	const first = api.readAcquisitionContext(runtime);
	assert.equal(first.landing_path, '/blog/deepseek-whale-persona-diary-template');
	assert.equal(values.get('sealos_acquisition_source_v1').includes('secret'), false);

	// Subsequent page navigation preserves first-touch landing_path.
	runtime.href = 'https://sealos.cn/pricing/payg';
	const second = api.readAcquisitionContext(runtime);
	assert.equal(second.landing_path, '/blog/deepseek-whale-persona-diary-template');

	// Shared Domain=sealos.run Cookie must never include landing_path.
	const encoded = api.encodeAcquisitionCookie(second);
	const decodedCookie = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
	assert.equal('landing_path' in decodedCookie, false);

	// Unsafe landing paths (raw or percent-encoded phone/long digits, email, control chars, tampered URL) are rejected;
	// ISO date slugs and valid UTF-8 percent-encoded paths pass.
	for (const unsafeHref of [
		'https://sealos.cn/invite/13812345678',
		'https://sealos.cn/blog/user@example.com',
		'https://sealos.cn/blog/user%40example.com',
		'https://sealos.cn/invite/%31%33%38%31%32%33%34%35%36%37%38',
		'https://sealos.cn/blog/line%0abreak',
		'https://sealos.cn/blog/bad%ZZencoding',
	]) {
		const b = browser();
		b.runtime.analyticsEnabled = true;
		b.runtime.href = unsafeHref;
		assert.equal(api.readAcquisitionContext(b.runtime).landing_path, undefined, unsafeHref);
	}

	const utf8Path = browser();
	utf8Path.runtime.analyticsEnabled = true;
	utf8Path.runtime.href = 'https://sealos.cn/blog/%E5%BF%AB%E9%80%9F%E5%BC%80%E5%A7%8B';
	assert.equal(
		api.readAcquisitionContext(utf8Path.runtime).landing_path,
		'/blog/%E5%BF%AB%E9%80%9F%E5%BC%80%E5%A7%8B',
	);

	const isoDate = browser();
	isoDate.runtime.analyticsEnabled = true;
	isoDate.runtime.href = 'https://sealos.cn/blog/2026-12-07-release';
	assert.equal(api.readAcquisitionContext(isoDate.runtime).landing_path, '/blog/2026-12-07-release');

	// Tampered non-path URL stored in localStorage landing_path is ignored and replaced by current pathname.
	values.set(
		'sealos_acquisition_source_v1',
		JSON.stringify({
			version: 1,
			first_touch: first.source,
			landing_path: 'https://evil.test/leak?secret=1',
		}),
	);
	const repaired = api.readAcquisitionContext(runtime);
	assert.equal(repaired.landing_path, '/pricing/payg');

	// Visitor rotation adopts current page's landing_path rather than old visitor's path.
	const rotated = browser();
	rotated.runtime.analyticsEnabled = true;
	rotated.runtime.href = 'https://sealos.run/blog/old-article';
	api.readAcquisitionContext(rotated.runtime);
	rotated.runtime.href = 'https://sealos.run/products/app-store';
	rotated.runtime.cookie = `${api.ACQUISITION_COOKIE}=${encode({
		version: 1,
		realm: 'china',
		visitor_id: '27c53b12-9f46-44dd-b1aa-c6fef8dca455',
		consent: { analytics_storage: 'granted' },
		source: { source: 'www.google.com', medium: 'organic' },
	})}`;
	assert.equal(api.readAcquisitionContext(rotated.runtime).landing_path, '/products/app-store');
});

test('AcquisitionObserver emits landing_path across multi-page clicks and enriches download_click with platform, label, and handoff_mode', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/blog/deepseek-whale-persona-diary-template';
		runtime.referrer = 'https://www.google.com/search?q=dafeiyu';
	});
	h.ready();

	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'acquisition_visit');
	assert.equal(h.rybbitCalls[0].properties.source, 'www.google.com');
	assert.equal(h.rybbitCalls[0].properties.medium, 'organic');
	assert.equal(h.rybbitCalls[0].properties.page_path, '/blog/deepseek-whale-persona-diary-template');
	assert.equal(h.rybbitCalls[0].properties.landing_path, '/blog/deepseek-whale-persona-diary-template');

	// Simulate in-site navigation to homepage, then click Mac Apple Silicon download (plain left click -> handoff).
	h.window.location.href = 'https://sealos.cn/';
	h.runtime.href = 'https://sealos.cn/';
	h.rybbitCalls.length = 0;

	const macArmHref = 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/Sealos-Desktop-1.2.3-arm64.dmg';
	const macAnchor = new h.MockAnchor(macArmHref, {
		download: '',
		'data-track-label': 'home_hero_mac_arm64',
	});
	const macEvent = h.clickElement(macAnchor);
	assert.equal(macEvent.defaultPrevented, true);
	assert.equal(h.assigned.length, 1);
	const handoffParams = new URL(h.assigned[0]).searchParams;
	assert.equal(handoffParams.get('source'), 'www.google.com');
	assert.equal(handoffParams.get('medium'), 'organic');
	assert.equal(handoffParams.get('to'), macArmHref);
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'download_click');
	assert.equal(h.rybbitCalls[0].properties.page_path, '/');
	assert.equal(h.rybbitCalls[0].properties.landing_path, '/blog/deepseek-whale-persona-diary-template');
	assert.equal(h.rybbitCalls[0].properties.installer_platform, 'mac_arm64');
	assert.equal(h.rybbitCalls[0].properties.cta_label, 'home_hero_mac_arm64');
	assert.equal(h.rybbitCalls[0].properties.handoff_mode, 'handoff');

	// Modified click on Windows installer goes direct and reports handoff_mode=direct + installer_platform=windows.
	const winHref = 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/Sealos-Desktop-1.2.3-x64.exe';
	const winAnchor = new h.MockAnchor(winHref, { download: '' });
	const winEvent = h.clickElement(winAnchor, { metaKey: true });
	assert.equal(winEvent.defaultPrevented, false);
	assert.equal(h.assigned.length, 1);
	assert.equal(h.rybbitCalls.length, 2);
	assert.equal(h.rybbitCalls[1].name, 'download_click');
	assert.equal(h.rybbitCalls[1].properties.installer_platform, 'windows');
	assert.equal(h.rybbitCalls[1].properties.handoff_mode, 'direct');
	assert.equal(h.rybbitCalls[1].properties.landing_path, '/blog/deepseek-whale-persona-diary-template');

	// Custom sealos:track event cannot spoof reserved landing_path key.
	h.window.dispatchEvent(
		new CustomEvent('sealos:track', {
			detail: {
				name: 'cta_click',
				properties: { landing_path: '/spoofed', cta_label: 'safe_label' },
			},
		}),
	);
	assert.equal(h.rybbitCalls.length, 3);
	assert.equal(h.rybbitCalls[2].properties.landing_path, '/blog/deepseek-whale-persona-diary-template');
	assert.equal(h.rybbitCalls[2].properties.cta_label, 'safe_label');
	h.cleanup();
});

test('AcquisitionObserver attaches same-site referrer_path on /downloads click via document.referrer or ?from= while rejecting unsafe values', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/';
		runtime.referrer = 'https://cn.bing.com/search?q=sealos';
	});
	h.ready();
	h.rybbitCalls.length = 0;

	// Case 1: User navigated from a blog article to /downloads (same-site document.referrer)
	h.window.location.href = 'https://sealos.cn/downloads';
	h.runtime.href = 'https://sealos.cn/downloads';
	h.document.referrer = 'https://sealos.cn/blog/what-is-sealos?utm_source=ignored';
	const macArmHref = 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg';
	const macAnchor = new h.MockAnchor(macArmHref, {
		download: '',
		'data-desktop-download': '',
		'data-track-label': 'downloads_card_mac_arm64',
	});
	const macEvent = h.clickElement(macAnchor);
	assert.equal(macEvent.defaultPrevented, true);
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'download_click');
	assert.equal(h.rybbitCalls[0].properties.page_path, '/downloads');
	assert.equal(h.rybbitCalls[0].properties.landing_path, '/');
	assert.equal(h.rybbitCalls[0].properties.referrer_path, '/blog/what-is-sealos');
	assert.equal(h.rybbitCalls[0].properties.installer_platform, 'mac_arm64');
	assert.equal(h.rybbitCalls[0].properties.cta_label, 'downloads_card_mac_arm64');
	assert.equal(h.rybbitCalls[0].properties.handoff_mode, 'handoff');

	// Case 2: Explicit ?from= query parameter takes precedence for in-site SPA navigation
	h.rybbitCalls.length = 0;
	h.window.location.href = 'https://sealos.cn/downloads?from=%2Fblog%2Fopenclaw-guide';
	h.runtime.href = 'https://sealos.cn/downloads?from=%2Fblog%2Fopenclaw-guide';
	h.document.referrer = '';
	const winHref = 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-win-x64.exe';
	const winAnchor = new h.MockAnchor(winHref, {
		download: '',
		'data-desktop-download': '',
		'data-track-label': 'downloads_card_windows',
	});
	h.clickElement(winAnchor, { metaKey: true });
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].properties.referrer_path, '/blog/openclaw-guide');
	assert.equal(h.rybbitCalls[0].properties.installer_platform, 'windows');
	assert.equal(h.rybbitCalls[0].properties.handoff_mode, 'direct');

	// Case 3: External referrer and unsafe ?from= (phone/long digits or full URL) are omitted
	h.rybbitCalls.length = 0;
	h.window.location.href = 'https://sealos.cn/downloads?from=https://evil.example/13800138000';
	h.runtime.href = 'https://sealos.cn/downloads?from=https://evil.example/13800138000';
	h.document.referrer = 'https://www.google.com/search?q=sealos+download';
	h.clickElement(winAnchor, { metaKey: true });
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].properties.referrer_path, undefined);
	h.cleanup();
});

test('decorateConsoleUrl passes sanitized landing_page without clobbering existing params or writing it into shared Cookie', () => {
	const organicDecorated = api.decorateConsoleUrl(
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dastrbot',
		{ source: 'www.baidu.com', medium: 'organic' },
		'/blog/openclaw-guide',
	);
	const organicParsed = new URL(organicDecorated);
	assert.equal(organicParsed.searchParams.get('openapp'), 'system-template?templateName=astrbot');
	assert.equal(organicParsed.searchParams.get('utm_source'), 'www.baidu.com');
	assert.equal(organicParsed.searchParams.get('utm_medium'), 'organic');
	assert.equal(organicParsed.searchParams.get('landing_page'), '/blog/openclaw-guide');

	// Direct visits pass landing_page without inventing utm_source=direct.
	const directWithLanding = api.decorateConsoleUrl('https://cloud.sealos.run/', { source: 'direct' }, '/downloads');
	const directParsed = new URL(directWithLanding);
	assert.equal(directParsed.searchParams.get('utm_source'), null);
	assert.equal(directParsed.searchParams.get('landing_page'), '/downloads');

	// Existing landing_page on target URL is preserved.
	const preserved = api.decorateConsoleUrl(
		'https://cloud.sealos.run/?landing_page=%2Fcustom',
		{ source: 'bing', medium: 'cpc' },
		'/blog/other',
	);
	assert.equal(new URL(preserved).searchParams.get('landing_page'), '/custom');

	// Unsafe landing_page values and non-console hosts are rejected.
	const unsafeLanding = api.decorateConsoleUrl(
		'https://cloud.sealos.run/',
		{ source: 'direct' },
		'/invite/13812345678',
	);
	assert.equal(unsafeLanding, 'https://cloud.sealos.run/');
	assert.equal(
		api.decorateConsoleUrl('https://example.com/', { source: 'bing' }, '/blog/guide'),
		'https://example.com/',
	);

	// Observer end-to-end console click carries landing_page to console URL while keeping shared Cookie 3-field only.
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/blog/openclaw-guide';
		runtime.referrer = 'https://www.baidu.com/s?wd=openclaw';
	});
	h.ready();
	const consoleAnchor = new h.MockAnchor(
		'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dopenclaw',
	);
	const ev = h.clickElement(consoleAnchor);
	assert.equal(ev.defaultPrevented, true);
	assert.equal(h.assigned.length, 1);
	const handoff = new URL(h.assigned[0]);
	const innerTo = new URL(handoff.searchParams.get('to'));
	assert.equal(innerTo.searchParams.get('utm_source'), 'www.baidu.com');
	assert.equal(innerTo.searchParams.get('utm_medium'), 'organic');
	assert.equal(innerTo.searchParams.get('landing_page'), '/blog/openclaw-guide');
	const resolved = api.resolveAcquisitionHandoff(h.assigned[0], 'sealos.run');
	assert.equal(resolved.status, 302);
	const cookiePayload = decodeSetCookie(resolved.setCookie);
	assert.equal('landing_path' in cookiePayload, false);
	assert.equal('landing_page' in cookiePayload, false);
	assert.deepEqual(cookiePayload.source, { source: 'www.baidu.com', medium: 'organic' });
	h.cleanup();
});

test('sanitizeTemplateSlug accepts valid template slugs and rejects circuit-broken slugs, numeric PII, control chars, and malformed values', () => {
	for (const valid of ['dify', 'astrbot', 'deepseek-harness', 'Reactive-Resume', 'v2026-12-07']) {
		assert.equal(api.sanitizeTemplateSlug(valid), valid, valid);
	}
	for (const invalid of [
		'',
		'   ',
		'maibot',
		'MAIBOT',
		'13812345678',
		'order-12345678',
		'https://evil.test/dify',
		'dify/sub',
		'-leading-dash',
		'a'.repeat(64),
		'bad\nline',
		null,
		undefined,
		123,
	]) {
		assert.equal(api.sanitizeTemplateSlug(invalid), undefined, String(invalid));
	}
});

test('AcquisitionObserver tracks SPA previous path for downloads_page_view and download_click, dedupes views, enforces allowlist & circuit-breaker, supports Clarity-only delivery, and preserves third-party history wrappers', () => {
	const makeHistoryObserver = (configure, opts) => {
		const h = funnelObserverHarness((runtime) => {
			runtime.analyticsEnabled = true;
			configure?.(runtime);
		}, opts);
		h.ready();
		return h;
	};

	// 1. Organic landing on blog -> SPA pushState to /downloads -> downloads_page_view carries SPA referrer_path & dedupes.
	const h = makeHistoryObserver((runtime) => {
		runtime.href = 'https://sealos.cn/blog/openclaw-guide';
		runtime.referrer = 'https://www.baidu.com/s?wd=openclaw';
	});
	h.rybbitCalls.length = 0;

	h.history.pushState({}, '', '/downloads');
	h.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	// Duplicate mount dispatch (e.g., React StrictMode) must be deduped.
	h.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'downloads_page_view');
	assert.equal(h.rybbitCalls[0].properties.source, 'www.baidu.com');
	assert.equal(h.rybbitCalls[0].properties.medium, 'organic');
	assert.equal(h.rybbitCalls[0].properties.landing_path, '/blog/openclaw-guide');
	assert.equal(h.rybbitCalls[0].properties.page_path, '/downloads');
	assert.equal(h.rybbitCalls[0].properties.referrer_path, '/blog/openclaw-guide');

	// 2. Navigate away to /pricing/payg then back to /downloads?template=dify -> strips extra PII keys, emits fresh view, enriches download_click & template_click.
	h.rybbitCalls.length = 0;
	h.history.pushState({}, '', '/pricing/payg');
	h.history.pushState({}, '', '/downloads?template=dify');
	h.window.dispatchEvent(
		new CustomEvent('sealos:track', {
			detail: {
				name: 'downloads_page_view',
				properties: {
					referrer_path: 'https://evil.test/spoof',
					template_slug: 'dify',
					user_phone: '13812345678',
				},
			},
		}),
	);
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].name, 'downloads_page_view');
	assert.equal(h.rybbitCalls[0].properties.referrer_path, '/pricing/payg');
	assert.equal(h.rybbitCalls[0].properties.template_slug, 'dify');
	assert.equal(
		'user_phone' in h.rybbitCalls[0].properties,
		false,
		'downloads_page_view must allowlist only referrer_path and template_slug',
	);

	const macHref = 'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg';
	const macAnchor = new h.MockAnchor(macHref, {
		download: '',
		'data-desktop-download': '',
		'data-track-label': 'downloads_hero_mac_arm64',
	});
	h.clickElement(macAnchor);
	assert.equal(h.rybbitCalls.length, 2);
	assert.equal(h.rybbitCalls[1].name, 'download_click');
	assert.equal(h.rybbitCalls[1].properties.referrer_path, '/pricing/payg');
	assert.equal(h.rybbitCalls[1].properties.template_slug, 'dify');
	assert.equal(h.rybbitCalls[1].properties.cta_label, 'downloads_hero_mac_arm64');

	const deeplinkAnchor = new h.MockAnchor('sealos://template/deploy?name=dify', {
		'data-track': 'template_click',
		'data-template-slug': 'dify',
		'data-track-label': 'downloads_template_deeplink',
	});
	h.clickElement(deeplinkAnchor);
	assert.equal(h.rybbitCalls.length, 3);
	assert.equal(h.rybbitCalls[2].name, 'template_click');
	assert.equal(h.rybbitCalls[2].properties.template_slug, 'dify');
	assert.equal(h.rybbitCalls[2].properties.cta_label, 'downloads_template_deeplink');

	// 2b. Search-only SPA navigation (/downloads?template=dify -> /downloads) emits fresh view without template_slug and keeps previousSpaPath.
	h.rybbitCalls.length = 0;
	h.history.pushState({}, '', '/downloads');
	h.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].properties.referrer_path, '/pricing/payg');
	assert.equal(h.rybbitCalls[0].properties.template_slug, undefined);

	// 2c. Circuit-broken ?template=maibot must not attach template_slug on downloads_page_view or download_click.
	h.rybbitCalls.length = 0;
	h.history.pushState({}, '', '/downloads?template=maibot');
	h.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	h.clickElement(macAnchor);
	assert.equal(h.rybbitCalls.length, 2);
	assert.equal(h.rybbitCalls[0].properties.template_slug, undefined);
	assert.equal(h.rybbitCalls[1].properties.template_slug, undefined);

	// 3. Unsafe SPA path before /downloads must NOT fall back to stale initial document.referrer, and unsafe ?template= is dropped.
	h.rybbitCalls.length = 0;
	h.document.referrer = 'https://sealos.cn/stale-initial';
	h.history.pushState({}, '', '/invite/13812345678');
	h.history.pushState({}, '', '/downloads?template=13812345678');
	h.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	assert.equal(h.rybbitCalls.length, 1);
	assert.equal(h.rybbitCalls[0].properties.referrer_path, undefined);
	assert.equal(h.rybbitCalls[0].properties.template_slug, undefined);

	// 4. Third-party history wrapper (e.g., Rybbit SPA hook) installed AFTER mount survives observer cleanup intact.
	const thirdPartyCalls = [];
	const afterObserverPush = h.history.pushState;
	h.history.pushState = function (...args) {
		thirdPartyCalls.push(args[2]);
		return afterObserverPush.apply(this, args);
	};
	h.cleanup();
	h.history.pushState({}, '', '/after-cleanup');
	assert.deepEqual(thirdPartyCalls, ['/after-cleanup']);
	assert.equal(h.nativePushCalls.at(-1), '/after-cleanup');

	// 5. Same-path hydration replaceState on initial /downloads load preserves same-site document.referrer.
	const hardLoad = makeHistoryObserver((runtime) => {
		runtime.href = 'https://sealos.cn/downloads';
		runtime.referrer = 'https://sealos.cn/changelog';
	});
	hardLoad.rybbitCalls.length = 0;
	hardLoad.history.replaceState({ hydrated: true }, '', '/downloads');
	hardLoad.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	assert.equal(hardLoad.rybbitCalls.length, 1);
	assert.equal(hardLoad.rybbitCalls[0].properties.referrer_path, '/changelog');

	// Consent denial blocks downloads_page_view.
	hardLoad.rybbitCalls.length = 0;
	hardLoad.consent(false);
	hardLoad.history.pushState({}, '', '/pricing/payg');
	hardLoad.history.pushState({}, '', '/downloads');
	hardLoad.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	assert.equal(hardLoad.rybbitCalls.length, 0);
	hardLoad.cleanup();

	// 6. Clarity-only delivery still works when acquisition storage is blocked (visitor_id undefined) and Clarity consent is granted.
	const clarityOnly = makeHistoryObserver(
		(runtime) => {
			runtime.href = 'https://sealos.cn/downloads';
			runtime.storage = {
				getItem: () => {
					throw new Error('blocked');
				},
				setItem: () => {
					throw new Error('blocked');
				},
				removeItem: () => {
					throw new Error('blocked');
				},
			};
		},
		{ clarityEnabled: true },
	);
	clarityOnly.rybbitCalls.length = 0;
	clarityOnly.clarityCalls.length = 0;
	clarityOnly.window.dispatchEvent(new CustomEvent('sealos:track', { detail: { name: 'downloads_page_view' } }));
	assert.equal(
		clarityOnly.rybbitCalls.length,
		0,
		'blocked storage leaves visitor_id undefined so Rybbit stays silent',
	);
	assert.ok(
		clarityOnly.clarityCalls.some((call) => call[0] === 'event' && call[1] === 'downloads_page_view'),
		'Clarity-only deployment must still emit downloads_page_view when Clarity consent is granted',
	);
	clarityOnly.cleanup();
});

test('downloads funnel entry points, layout mount order, and installer anchors keep clean SSR routes and explicit data-track-label contracts', async () => {
	const [
		layoutSource,
		platformCards,
		landingDownloadBtns,
		downloadContentSource,
		productsHeroSource,
		footerSource,
		configSource,
		changelogSource,
		modalSource,
		inviteHeroSource,
	] = await Promise.all([
		readFile('app/[locale]/layout.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/downloads/components/DownloadButtons.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/downloads/sections/DownloadContent.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/(home)/sections/HeroSection.tsx', 'utf8'),
		readFile('libs/components/Footer.tsx', 'utf8'),
		readFile('libs/config.tsx', 'utf8'),
		readFile('app/[locale]/(landing)/changelog/components/ChangelogPageView.tsx', 'utf8'),
		readFile('libs/components/WebConsoleInterceptModal.tsx', 'utf8'),
		readFile('app/[locale]/(invite)/invite/[code]/sections/HeroSection.tsx', 'utf8'),
	]);

	assert.ok(
		layoutSource.indexOf('<AcquisitionObserver') > -1 &&
			layoutSource.indexOf('<AcquisitionObserver') < layoutSource.indexOf('{children}'),
		'AcquisitionObserver must mount before {children} so hard-load downloads_page_view reaches the listener',
	);
	assert.ok(platformCards.includes('useSearchParams()'));
	assert.ok(platformCards.includes('<React.Suspense fallback={null}>'));
	assert.ok(platformCards.includes("dispatchAcquisitionEvent('downloads_page_view'"));
	assert.ok(platformCards.includes("data-track-label='downloads_template_deeplink'"));
	assert.ok(!landingDownloadBtns.includes("trackLabelPrefix = 'download_btn'"));
	assert.ok(downloadContentSource.includes("trackLabelPrefix='download_btn'"));
	assert.ok(productsHeroSource.includes("trackLabelPrefix='products_hero'"));
	const trackLabelPrefixExpression = '$' + '{trackLabelPrefix}';
	assert.ok(landingDownloadBtns.includes(`trackLabel: \`${trackLabelPrefixExpression}_mac_arm64\``));
	assert.ok(landingDownloadBtns.includes(`data-track-label={\`${trackLabelPrefixExpression}_windows\`}`));
	assert.ok(
		inviteHeroSource.includes("href='/downloads?from=/invite'") &&
			inviteHeroSource.includes("preview.status === 'valid' && <GiftCard />"),
		'Invite hero must use a clean download CTA and only promise the referral card for valid invites',
	);
	assert.ok(footerSource.includes('data-track-label={link.trackLabel}'));
	assert.ok(configSource.includes("trackLabel: 'footer_downloads'"));
	assert.ok(changelogSource.includes("data-track-label='changelog_header_downloads'"));
	assert.ok(
		changelogSource.includes("'/downloads?from=/changelog'") &&
			changelogSource.includes('/downloads?from=/changelog/page/') &&
			changelogSource.includes('href={downloadsHref}'),
		'SSR changelog links must preserve source attribution on page one and paginated pages',
	);
	assert.equal(changelogSource.includes("href='/downloads'"), false);
	assert.ok(modalSource.includes("data-track-label='desktop_modal_web_continue'"));
});

test('PR-B behavioral: DownloadButtons Mac menu supports hover -> first click stays open -> second click closes -> Escape closes with focus restore', async () => {
	const downloads = {
		macArm64: 'https://installer.example/sealos-arm64.dmg',
		macX64: 'https://installer.example/sealos-x64.dmg',
		windows: 'https://installer.example/sealos.exe',
	};
	const states = [];
	const refs = [];
	let stateCursor = 0;
	let refCursor = 0;
	let triggerFocused = false;
	const triggerEl = {
		focus: () => {
			triggerFocused = true;
		},
	};
	const react = {
		useState: (initial) => {
			const idx = stateCursor++;
			if (!(idx in states)) {
				states[idx] = typeof initial === 'function' ? initial() : initial;
			}
			const setState = (next) => {
				states[idx] = typeof next === 'function' ? next(states[idx]) : next;
			};
			return [states[idx], setState];
		},
		useRef: (initial) => {
			const idx = refCursor++;
			if (!(idx in refs)) {
				refs[idx] = { current: initial };
			}
			return refs[idx];
		},
		useEffect: () => {},
		useCallback: (fn) => fn,
		useId: () => 'mac-menu-behavioral-id',
	};
	const jsx = (type, props) => ({ type, props });
	const stub = new Proxy(
		{},
		{
			get: (_target, key) => {
				if (key === 'cn') return (...values) => values.filter(Boolean).join(' ');
				if (key === 'usePathname') return () => '/products';
				return String(key);
			},
		},
	);
	const exports = {};
	const source = await readFile('app/[locale]/(landing)/downloads/components/DownloadButtons.tsx', 'utf8');
	vm.runInNewContext(
		ts.transpileModule(source, {
			compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
		}).outputText,
		{
			exports,
			require: (name) =>
				name === 'react'
					? { default: react, ...react }
					: name === 'react/jsx-runtime'
						? { jsx, jsxs: jsx, Fragment: 'Fragment' }
						: stub,
			requestAnimationFrame: (cb) => cb(),
			setTimeout,
			clearTimeout,
			document: { activeElement: null },
			HTMLAnchorElement: class {},
		},
	);

	const renderTree = () => {
		stateCursor = 0;
		refCursor = 0;
		return exports.DownloadButtons({ downloads, enabled: true });
	};
	const findNode = (node, pred) => {
		if (!node || typeof node !== 'object') return null;
		if (pred(node)) return node;
		for (const child of [node.props?.children].flat(Infinity)) {
			const hit = findNode(child, pred);
			if (hit) return hit;
		}
		return null;
	};

	let tree = renderTree();
	let trigger = findNode(tree, (n) => n.type === 'button' && n.props?.['aria-haspopup'] === 'menu');
	assert.ok(trigger, 'Mac trigger button must exist');
	assert.equal(trigger.props['aria-expanded'], false, 'menu starts closed');
	// Wire triggerRef so Escape restores focus
	if (trigger.props.ref) trigger.props.ref.current = triggerEl;

	// 1. Hover opens the menu
	trigger.props.onPointerEnter({ pointerType: 'mouse' });
	tree = renderTree();
	trigger = findNode(tree, (n) => n.type === 'button' && n.props?.['aria-haspopup'] === 'menu');
	assert.equal(trigger.props['aria-expanded'], true, 'mouse hover must open menu');

	// 2. First click after hover keeps menu open (does NOT flicker shut)
	trigger.props.onClick();
	tree = renderTree();
	trigger = findNode(tree, (n) => n.type === 'button' && n.props?.['aria-haspopup'] === 'menu');
	assert.equal(trigger.props['aria-expanded'], true, 'first click after hover must keep menu open');

	// 3. Second click closes the menu
	trigger.props.onClick();
	tree = renderTree();
	trigger = findNode(tree, (n) => n.type === 'button' && n.props?.['aria-haspopup'] === 'menu');
	assert.equal(trigger.props['aria-expanded'], false, 'second click must close menu');

	// 4. ArrowDown opens menu, then Escape closes it and restores trigger focus
	trigger.props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
	tree = renderTree();
	const menu = findNode(tree, (n) => n.props?.role === 'menu');
	assert.equal(menu.props['aria-hidden'], false, 'ArrowDown must open menu');

	triggerFocused = false;
	menu.props.onKeyDown({ key: 'Escape', preventDefault() {} });
	tree = renderTree();
	trigger = findNode(tree, (n) => n.type === 'button' && n.props?.['aria-haspopup'] === 'menu');
	assert.equal(trigger.props['aria-expanded'], false, 'Escape must close menu');
	assert.equal(triggerFocused, true, 'Escape must restore focus to Mac trigger button');
});

test('PR-B behavioral: DownloadsPlatformCards renders mobile guide with zero .dmg/.exe links for iOS/Android UAs and exact notice for invalid/prototype ?template=', async () => {
	const releaseInfo = {
		version: '0.10.12',
		releaseDate: '2026-12-10T00:00:00Z',
		downloads: {
			macArm64: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
			macX64: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
			windows: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-win-x64.exe',
		},
		assets: {
			macArm64: {
				key: 'macArm64',
				url: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-arm64.dmg',
				fileName: 'Sealos-0.10.12-mac-arm64.dmg',
				sha512: 'arm-sha',
			},
			macX64: {
				key: 'macX64',
				url: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-mac-x64.dmg',
				fileName: 'Sealos-0.10.12-mac-x64.dmg',
				sha512: 'x64-sha',
			},
			windows: {
				key: 'windows',
				url: 'https://download.sealos.run/releases/0.10.12/Sealos-0.10.12-win-x64.exe',
				fileName: 'Sealos-0.10.12-win-x64.exe',
				sha512: 'win-sha',
			},
		},
	};

	const deeplinkSource = await readFile('libs/utils/sealos-deeplink.ts', 'utf8');
	const consoleLinksSource = await readFile('libs/utils/console-links.ts', 'utf8');
	const handoffSource = await readFile('libs/utils/acquisition-handoff.ts', 'utf8');
	const cardsSource = await readFile(
		'app/[locale]/(landing)/downloads/components/DownloadsPlatformCards.tsx',
		'utf8',
	);

	const runCardsScenario = ({ userAgent, platform, maxTouchPoints, search }) => {
		const states = [];
		const refs = [];
		const effects = [];
		let stateCursor = 0;
		let refCursor = 0;
		const react = {
			Suspense: ({ children }) => children,
			useState: (initial) => {
				const idx = stateCursor++;
				if (!(idx in states)) {
					states[idx] = typeof initial === 'function' ? initial() : initial;
				}
				const setState = (next) => {
					states[idx] = typeof next === 'function' ? next(states[idx]) : next;
				};
				return [states[idx], setState];
			},
			useRef: (initial) => {
				const idx = refCursor++;
				if (!(idx in refs)) refs[idx] = { current: initial };
				return refs[idx];
			},
			useEffect: (fn) => {
				effects.push(fn);
			},
			useCallback: (fn) => fn,
			useId: () => 'downloads-behavioral-id',
		};
		const jsx = (type, props) => ({ type, props });
		const moduleCache = new Map();
		const loadTs = (key, src, extraRequire) => {
			if (moduleCache.has(key)) return moduleCache.get(key);
			const mod = { exports: {} };
			moduleCache.set(key, mod.exports);
			vm.runInNewContext(
				ts.transpileModule(src, {
					compilerOptions: {
						module: ts.ModuleKind.CommonJS,
						jsx: ts.JsxEmit.ReactJSX,
						esModuleInterop: true,
					},
				}).outputText,
				{
					exports: mod.exports,
					module: mod,
					require: extraRequire,
					navigator: { userAgent, platform, maxTouchPoints },
					URL,
					URLSearchParams,
					setTimeout,
					clearTimeout,
					Object,
				},
			);
			return mod.exports;
		};
		const stub = new Proxy(
			{
				cn: (...xs) => xs.filter(Boolean).join(' '),
				formatReleaseDateZh: () => '2026-12-10',
				dispatchAcquisitionEvent: () => {},
				Link: (props) => jsx('a', props),
				Icon: () => null,
				useSearchParams: () => new URLSearchParams(search),
			},
			{ get: (target, key) => (key in target ? target[key] : String(key)) },
		);
		const requireFn = (name) => {
			if (name === 'react') return { default: react, ...react };
			if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' };
			if (name === 'next/navigation') return { useSearchParams: () => new URLSearchParams(search) };
			if (name.endsWith('sealos-deeplink')) return loadTs('deeplink', deeplinkSource, requireFn);
			if (name.endsWith('console-links')) return loadTs('console-links', consoleLinksSource, requireFn);
			if (name.endsWith('acquisition-handoff')) return loadTs('handoff', handoffSource, requireFn);
			return stub;
		};

		const mod = loadTs('cards', cardsSource, requireFn);
		const renderOnce = () => {
			stateCursor = 0;
			refCursor = 0;
			effects.length = 0;
			const expand = (node) => {
				if (!node || typeof node !== 'object') return node;
				if (typeof node.type === 'function') {
					return expand(node.type(node.props || {}));
				}
				const children = [node.props?.children].flat(Infinity).map(expand);
				return { ...node, props: { ...node.props, children } };
			};
			return expand(
				mod.DownloadsPlatformCards({
					releaseInfo,
					enabled: true,
					h1: '下载 Sealos',
					lead: 'lead',
					templateTitles: { dify: 'Dify' },
				}),
			);
		};

		// Initial render + run hydration effects + re-render
		renderOnce();
		for (const fn of [...effects]) fn();
		const hydratedTree = renderOnce();

		const anchors = [];
		const texts = [];
		const collect = (node) => {
			if (typeof node === 'string' || typeof node === 'number') {
				texts.push(String(node));
				return;
			}
			if (!node || typeof node !== 'object') return;
			if (node.type === 'a' && node.props?.href) anchors.push(String(node.props.href));
			for (const child of [node.props?.children].flat(Infinity)) collect(child);
		};
		collect(hydratedTree);
		return { anchors, text: texts.join(' ') };
	};

	// 1. iPhone Safari UA & Android Chrome UA: zero .dmg/.exe anchors anywhere in Hero or Matrix
	for (const mobileUa of [
		{
			label: 'iPhone Safari',
			userAgent:
				'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
			platform: 'iPhone',
			maxTouchPoints: 5,
		},
		{
			label: 'Android Chrome',
			userAgent:
				'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
			platform: 'Linux armv81',
			maxTouchPoints: 5,
		},
	]) {
		const res = runCardsScenario({ ...mobileUa, search: '' });
		assert.ok(res.text.includes('请在电脑上下载并安装 Sealos'), `${mobileUa.label} must render mobile-only guide`);
		assert.equal(
			res.anchors.some((href) => /\.(dmg|exe)$/i.test(href)),
			false,
			`${mobileUa.label} must contain ZERO .dmg/.exe anchors in Hero or Matrix (found: ${res.anchors.join(', ')})`,
		);
	}

	// 2. Unknown and Object.prototype ?template= values render exact neutral notice instead of crashing or emitting deep links
	for (const badQuery of ['template=does-not-exist', 'template=maibot', 'template=constructor']) {
		const res = runCardsScenario({
			userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
			platform: 'MacIntel',
			maxTouchPoints: 0,
			search: badQuery,
		});
		assert.ok(
			res.text.includes('未找到对应模板，可下载 Sealos 后在应用商店搜索'),
			`?${badQuery} must render exact Boundary 3 invalid-template notice`,
		);
		assert.equal(
			res.anchors.some((href) => href.startsWith('sealos://')),
			false,
			`?${badQuery} must never render a sealos:// template deeplink`,
		);
	}
});

test('invite cookie persists on sealos.cn and sealos.run with first-touch semantics', () => {
	const cnWrites = [];
	const cnRuntime = {
		href: 'https://sealos.cn/invite/JNA5H59Y',
		cookie: '',
		writeCookie: (value) => cnWrites.push(value),
	};
	assert.equal(api.persistBrowserInviteCookie(cnRuntime, 'JNA5H59Y'), 'JNA5H59Y');
	assert.equal(
		cnWrites[0],
		'sealos_invite=JNA5H59Y; Domain=sealos.cn; Path=/; Secure; SameSite=Lax; Max-Age=2592000',
	);

	const runWrites = [];
	const runRuntime = {
		href: 'https://sealos.run/invite/JNA5H59Y',
		cookie: '',
		writeCookie: (value) => runWrites.push(value),
	};
	assert.equal(api.persistBrowserInviteCookie(runRuntime, 'JNA5H59Y'), 'JNA5H59Y');
	assert.equal(
		runWrites[0],
		'sealos_invite=JNA5H59Y; Domain=sealos.run; Path=/; Secure; SameSite=Lax; Max-Age=2592000',
	);

	// First-touch wins: existing valid sealos_invite cookie is never overwritten.
	const overwriteWrites = [];
	assert.equal(
		api.persistBrowserInviteCookie(
			{
				href: 'https://sealos.cn/invite/ABCDEFGH',
				cookie: 'foo=1; sealos_invite=JNA5H59Y',
				writeCookie: (value) => overwriteWrites.push(value),
			},
			'ABCDEFGH',
		),
		'JNA5H59Y',
	);
	assert.equal(overwriteWrites.length, 0);

	// Malformed codes are ignored.
	assert.equal(api.persistBrowserInviteCookie(cnRuntime, 'bad-code'), undefined);
	assert.equal(cnWrites.length, 1);
});

test('acquisition handoff forwards valid invite code to sealos.run and sealos.cn cookies without overwriting', () => {
	const unconsentedContext = {
		version: 1,
		realm: 'china',
		consent: {
			analytics_storage: 'unspecified',
			ad_storage: 'unspecified',
			ad_user_data: 'unspecified',
			ad_personalization: 'unspecified',
		},
	};
	// Even without analytics consent or visitor_id, a valid invite code still uses the handoff hop.
	const inviteOnly = api.buildAcquisitionHandoffUrl(unconsentedContext, INSTALLER, 'JNA5H59Y');
	assert.ok(inviteOnly?.startsWith(`${api.ACQUISITION_HANDOFF_URL}?`));
	const inviteParams = new URL(inviteOnly).searchParams;
	assert.equal(inviteParams.get('invite'), 'JNA5H59Y');
	assert.equal(inviteParams.get('vid'), null);
	assert.equal(inviteParams.get('to'), INSTALLER);

	const resolvedRun = api.resolveAcquisitionHandoff(inviteOnly, 'sealos.run');
	assert.deepEqual(resolvedRun, {
		status: 302,
		location: INSTALLER,
		inviteSetCookie:
			'sealos_invite=JNA5H59Y; Domain=sealos.run; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000',
	});

	// Combined visitor + invite sets both cookies on sealos.run.
	const combined = api.resolveAcquisitionHandoff(
		handoffUrl({ vid: HANDOFF_VISITOR, source: 'google', invite: 'JNA5H59Y', to: INSTALLER }),
		'sealos.run',
	);
	assert.equal(combined.status, 302);
	assert.equal(combined.location, INSTALLER);
	assert.match(combined.setCookie, /^sealos_acquisition_v1=/);
	assert.equal(
		combined.inviteSetCookie,
		'sealos_invite=JNA5H59Y; Domain=sealos.run; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000',
	);

	// Existing valid sealos_invite cookie on request is not overwritten.
	const existing = api.resolveAcquisitionHandoff(
		handoffUrl({ invite: 'ABCDEFGH', to: INSTALLER }),
		'sealos.run',
		'sealos_invite=JNA5H59Y',
	);
	assert.deepEqual(existing, { status: 302, location: INSTALLER });

	// Fallback on sealos.cn writes Domain=sealos.cn invite cookie.
	const resolvedCn = api.resolveAcquisitionHandoff(inviteOnly, 'sealos.cn');
	assert.deepEqual(resolvedCn, {
		status: 302,
		location: INSTALLER,
		inviteSetCookie: 'sealos_invite=JNA5H59Y; Domain=sealos.cn; Path=/; Secure; SameSite=Lax; Max-Age=2592000',
	});

	// Invalid invite param is ignored cleanly.
	assert.deepEqual(api.resolveAcquisitionHandoff(handoffUrl({ invite: 'INVALID0', to: INSTALLER }), 'sealos.run'), {
		status: 302,
		location: INSTALLER,
	});
});

test('observer carries sealos.cn invite cookie through sealos.run handoff on installer download even without analytics consent', () => {
	const harness = observerHarness((runtime) => {
		runtime.href = 'https://sealos.cn/downloads?from=/invite';
		runtime.cookie = 'sealos_invite=JNA5H59Y';
	});
	harness.page('https://sealos.cn/downloads?from=/invite');
	const event = harness.download(INSTALLER);
	assert.equal(event.defaultPrevented, true);
	assert.equal(harness.assigned.length, 1);
	const assignedUrl = new URL(harness.assigned[0]);
	assert.equal(`${assignedUrl.origin}${assignedUrl.pathname}`, api.ACQUISITION_HANDOFF_URL);
	assert.equal(assignedUrl.searchParams.get('invite'), 'JNA5H59Y');
	assert.equal(assignedUrl.searchParams.get('to'), INSTALLER);
	harness.cleanup();
});

test('AcquisitionObserver enriches download_click with from, template, cta_position, os_arch, device_type, variant, and is_direct_binary', () => {
	const h = funnelObserverHarness((runtime) => {
		runtime.analyticsEnabled = true;
		runtime.href = 'https://sealos.cn/downloads?from=%2Fblog%2Frustdesk-guide';
		runtime.referrer = 'https://www.baidu.com/s?wd=rustdesk';
	});
	Object.defineProperty(h.window, 'navigator', {
		configurable: true,
		value: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131.0' },
	});
	h.ready();
	h.rybbitCalls.length = 0;

	const macArmAnchor = new h.MockAnchor(
		'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/1.0.0/Sealos-1.0.0-arm64.dmg',
		{
			download: '',
			'data-desktop-download': '',
			'data-template-slug': 'rustdesk',
			'data-track-label': 'appstore_hero_installer_mac_arm64',
			'data-cta-position': 'in_article_card',
			'data-ab-variant': 'h1_exp_a',
		},
	);
	h.clickElement(macArmAnchor);
	assert.equal(h.rybbitCalls.length, 1);
	const p1 = h.rybbitCalls[0].properties;
	assert.equal(p1.from, '/blog/rustdesk-guide');
	assert.equal(p1.referrer_path, '/blog/rustdesk-guide');
	assert.equal(p1.template, 'rustdesk');
	assert.equal(p1.template_slug, 'rustdesk');
	assert.equal(p1.cta_position, 'in_article_card');
	assert.equal(p1.os_arch, 'mac-arm64');
	assert.equal(p1.device_type, 'Desktop');
	assert.equal(p1.variant, 'h1_exp_a');
	assert.equal(p1.is_direct_binary, 'true');

	// Fallback position inference, Windows arm64/x64, mobile UA, non-binary href, and invalid explicit attrs dropped.
	Object.defineProperty(h.window, 'navigator', {
		configurable: true,
		value: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148' },
	});
	const winAnchor = new h.MockAnchor(
		'https://sealox.oss-cn-hangzhou.aliyuncs.com/app/releases/1.0.0/Sealos-1.0.0-x64.exe',
		{
			download: '',
			'data-desktop-download': '',
			'data-track-label': 'downloads_card_windows',
			'data-cta-position': 'not_in_enum',
			'data-ab-variant': 'bad variant!',
		},
	);
	h.clickElement(winAnchor, { metaKey: true });
	const p2 = h.rybbitCalls[1].properties;
	assert.equal(p2.cta_position, 'downloads_matrix');
	assert.equal(p2.os_arch, 'windows-x64');
	assert.equal(p2.device_type, 'Mobile');
	assert.equal(p2.variant, undefined);
	assert.equal(p2.is_direct_binary, 'true');

	const nonBinaryAnchor = new h.MockAnchor('https://sealos.cn/downloads', {
		'data-desktop-download': '',
		'data-track-label': 'appstore_sidebar_download',
	});
	h.clickElement(nonBinaryAnchor, { metaKey: true });
	const p3 = h.rybbitCalls[2].properties;
	assert.equal(p3.cta_position, 'sidebar');
	assert.equal(p3.os_arch, undefined);
	assert.equal(p3.is_direct_binary, 'false');
	h.cleanup();
});
