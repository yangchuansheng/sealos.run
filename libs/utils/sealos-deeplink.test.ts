import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { registerTsxTestHooks } from '../../scripts/register-tsx-hooks.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('sealos:// deep link helpers classify Class A template and Class B general official console URLs cleanly', async () => {
	const hooks = registerTsxTestHooks();
	try {
		const mod = await import('./sealos-deeplink.ts');

		assert.equal(
			mod.SEALOS_OPEN_DEEPLINK,
			'sealos://sealos/open',
			'Class B deep link must match verified labring/sealox 0.10.12 exact route without trailing slash',
		);

		// Class A: official console URL with system-template?templateName=<name>
		const rustdeskTarget = mod.classifyConsoleInterceptTarget(
			'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk&utm_source=blog',
			'/products/app-store/rustdesk',
		);
		assert.deepEqual(rustdeskTarget, {
			entryType: 'template',
			templateName: 'rustdesk',
			deeplinkUrl: 'sealos://template/deploy?name=rustdesk',
			downloadsHref: '/downloads?from=%2Fproducts%2Fapp-store%2Frustdesk&template=rustdesk',
			webUrl: 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Drustdesk&utm_source=blog',
		});

		const hzhTemplate = mod.classifyConsoleInterceptTarget(
			'https://hzh.sealos.run/?openapp=system-template%3FtemplateName%3Ddeepseek-harness',
			'/use-cases/deepseek-harness',
		);
		assert.equal(hzhTemplate?.entryType, 'template');
		assert.equal(hzhTemplate?.templateName, 'deepseek-harness');
		assert.equal(hzhTemplate?.deeplinkUrl, 'sealos://template/deploy?name=deepseek-harness');

		// Circuit-broken template (maibot) must degrade to Class B general open, never promoting broken template deploy
		const maibotTarget = mod.classifyConsoleInterceptTarget(
			'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dmaibot',
			'/blog/maibot-guide',
		);
		assert.deepEqual(maibotTarget, {
			entryType: 'general',
			deeplinkUrl: 'sealos://sealos/open',
			downloadsHref: '/downloads?from=%2Fblog%2Fmaibot-guide',
			webUrl: 'https://cloud.sealos.run/?openapp=system-template%3FtemplateName%3Dmaibot',
		});

		// Malicious / malformed template names must be rejected (aligned with labring/sealox TEMPLATE_LINK_NAME_PATTERN)
		assert.equal(mod.sanitizeTemplateName('AllinSSL'), 'AllinSSL');
		assert.equal(mod.buildSealosTemplateDeeplink('AllinSSL'), 'sealos://template/deploy?name=AllinSSL');
		assert.equal(mod.sanitizeTemplateName('a'.repeat(63)), 'a'.repeat(63));
		assert.equal(mod.sanitizeTemplateName('a'.repeat(64)), null);
		assert.equal(mod.sanitizeTemplateName('foo.bar'), null);
		assert.equal(mod.sanitizeTemplateName('foo_bar'), null);
		assert.equal(mod.sanitizeTemplateName('../etc/passwd'), null);
		assert.equal(mod.sanitizeTemplateName('foo&bar=1'), null);
		assert.equal(mod.sanitizeTemplateName('foo bar'), null);
		assert.equal(mod.sanitizeTemplateName('order-12345678'), null);
		assert.equal(mod.buildSealosTemplateDeeplink('maibot'), null);

		// Class B: general official console URLs (Navbar, template center without templateName, workorder, regional hosts)
		for (const url of [
			'https://cloud.sealos.run/',
			'https://cloud.sealos.run/?openapp=system-template&utm_content=what-is-sealos',
			'https://cloud.sealos.run/?openapp=system-workorder',
			'https://hzh.sealos.run/',
			'https://bja.sealos.run/',
			'https://gzg.sealos.run/',
			'https://sgp.sealos.run/',
		]) {
			const result = mod.classifyConsoleInterceptTarget(url, '/');
			assert.deepEqual(result, {
				entryType: 'general',
				deeplinkUrl: 'sealos://sealos/open',
				downloadsHref: '/downloads?from=%2F',
				webUrl: url,
			});
		}

		// Source path on /downloads omits redundant ?from=/downloads
		assert.equal(mod.buildDownloadsHrefForIntercept('/downloads'), '/downloads');
		assert.equal(mod.buildDownloadsHrefForIntercept('/downloads', 'dify'), '/downloads?template=dify');
		assert.equal(mod.buildDownloadsHrefForIntercept('https://evil.example/x'), '/downloads');

		// Non-official URLs must never be intercepted
		for (const url of [
			'https://sealos.io/',
			'https://cloud.sealos.run.attacker.test/',
			'https://github.com/labring/sealos',
			'https://sealos.cn/downloads',
			'mailto:support@sealos.run',
		]) {
			assert.equal(mod.classifyConsoleInterceptTarget(url, '/'), null, `Must not intercept ${url}`);
		}

		// Device detection for mobile degradation vs desktop platforms
		assert.equal(
			mod.detectInterceptDeviceKind(
				'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
			),
			'mobile',
		);
		assert.equal(
			mod.detectInterceptDeviceKind('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Mobile'),
			'mobile',
		);
		assert.equal(
			mod.detectInterceptDeviceKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5),
			'mobile',
			'iPadOS desktop-mode UA with touch points must degrade to mobile view',
		);
		assert.equal(
			mod.detectInterceptDeviceKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0),
			'mac',
		);
		assert.equal(mod.detectInterceptDeviceKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 0), 'windows');
		assert.equal(mod.detectInterceptDeviceKind('Mozilla/5.0 (X11; Linux x86_64)', 'Linux x86_64', 0), 'other');
	} finally {
		hooks.deregister();
	}
});

test('#120 WebConsoleInterceptModal wiring enforces capture interception, zero Desktop copy, zero timer redirects, and 4 analytics events', async () => {
	const [modalSource, observerSource, eventsSource, layoutSource] = await Promise.all([
		fs.readFile(path.join(repoRoot, 'libs/components/WebConsoleInterceptModal.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/components/AcquisitionObserver.tsx'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'libs/utils/acquisition-events.ts'), 'utf8'),
		fs.readFile(path.join(repoRoot, 'app/[locale]/layout.tsx'), 'utf8'),
	]);

	assert.ok(
		layoutSource.includes('<WebConsoleInterceptModal />'),
		'RootLayout must mount WebConsoleInterceptModal globally',
	);
	assert.ok(
		modalSource.includes("document.addEventListener('click', handleDocumentClick, true)"),
		'WebConsoleInterceptModal must intercept clicks in capture phase before bubble-phase AcquisitionObserver',
	);
	assert.ok(
		modalSource.includes("data-web-intercept='bypass'"),
		'Continue-in-web anchor must carry bypass attribute so AcquisitionObserver decorates and navigates cleanly',
	);
	assert.equal(
		/Sealos Desktop|桌面端|桌面版/i.test(modalSource),
		false,
		'WebConsoleInterceptModal visible copy must not emphasize Desktop/桌面端',
	);
	assert.equal(
		/window\.location\.(?:href|assign|replace)/.test(modalSource),
		false,
		'WebConsoleInterceptModal must never auto-redirect via window.location fallback timer',
	);
	assert.ok(
		modalSource.includes('首次下载登录并完成实名，赠') && modalSource.includes('¥10'),
		'WebConsoleInterceptModal must show unified ¥10 balance welcome copy',
	);

	for (const eventName of [
		'desktop_modal_shown',
		'desktop_modal_download_click',
		'desktop_modal_deeplink_click',
		'desktop_modal_web_continue',
	]) {
		assert.ok(eventsSource.includes(`'${eventName}'`), `acquisition-events.ts must declare ${eventName}`);
		assert.ok(observerSource.includes(`'${eventName}'`), `AcquisitionObserver.tsx must allowlist ${eventName}`);
		assert.ok(modalSource.includes(`'${eventName}'`), `WebConsoleInterceptModal.tsx must emit ${eventName}`);
	}
});
