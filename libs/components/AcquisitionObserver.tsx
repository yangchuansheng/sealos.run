'use client';

import React from 'react';
import type { AcquisitionTrackDetail } from '@/libs/utils/acquisition-events';
import {
	type AcquisitionContext,
	buildAcquisitionHandoffUrl,
	createBrowserAcquisitionRuntime,
	decorateConsoleUrl,
	isOfficialConsoleUrl,
	readAcquisitionContext,
	readClarityConsent,
	readInviteCookie,
	readSyncedClarityConsent,
	resolveAcquisitionSource,
	sanitizeLandingPath,
	sanitizeTemplateSlug,
	subscribeAcquisitionConsent,
} from '@/libs/utils/acquisition-handoff';

const TRACK_EVENT_NAME = 'sealos:track';
const ALLOWED_CUSTOM_EVENTS = new Set<string>([
	'cta_click',
	'template_click',
	'console_click',
	'downloads_page_view',
	'migration_prompt_copy',
	'desktop_modal_shown',
	'desktop_modal_download_click',
	'desktop_modal_deeplink_click',
	'desktop_modal_web_continue',
]);
const ALLOWED_CLICK_TRACK_EVENTS = new Set<string>(['cta_click', 'template_click', 'console_click']);
const RESERVED_RYBBIT_KEYS = new Set<string>([
	'visitor_id',
	'surface',
	'source',
	'medium',
	'campaign',
	'term',
	'content',
	'page_path',
	'landing_path',
	'msclkid',
]);

function safeTrackValue(value: unknown, max = 160): string | undefined {
	if (typeof value !== 'string' || !value || value.length > max) return undefined;
	return Array.from(value).some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127) ? undefined : value;
}

function parseUrl(href: string, base?: string): URL | undefined {
	try {
		return base ? new URL(href, base) : new URL(href);
	} catch {
		return undefined;
	}
}

function isSameFrameTarget(target: string | null | undefined): boolean {
	const normalized = (target ?? '').trim().toLowerCase();
	return normalized === '' || normalized === '_self';
}

const SAME_SITE_REFERRER_HOSTS = new Set(['sealos.run', 'www.sealos.run', 'sealos.cn', 'www.sealos.cn']);

function inferDownloadReferrerPath(
	page: URL | undefined,
	referrer: string,
	previousSpaPath?: string,
	hasSpaNavigation = false,
): string | undefined {
	const fromParam = sanitizeLandingPath(page?.searchParams.get('from'));
	if (fromParam && fromParam !== page?.pathname) return fromParam;
	if (hasSpaNavigation) {
		const safePrev = sanitizeLandingPath(previousSpaPath);
		return safePrev && safePrev !== page?.pathname ? safePrev : undefined;
	}
	if (!referrer) return undefined;
	const refUrl = parseUrl(referrer);
	if (!refUrl) return undefined;
	const isSameSite = Boolean(
		(page?.hostname && refUrl.hostname === page.hostname) || SAME_SITE_REFERRER_HOSTS.has(refUrl.hostname),
	);
	if (!isSameSite) return undefined;
	const refPath = sanitizeLandingPath(refUrl.pathname);
	return refPath && refPath !== page?.pathname ? refPath : undefined;
}

const ALLOWED_CTA_POSITIONS = new Set<string>([
	'hero_bar',
	'in_article_card',
	'sticky_bottom',
	'sidebar',
	'footer',
	'downloads_matrix',
	'mobile_copy_link',
]);
const DIRECT_BINARY_EXT_PATTERN = /\.(?:dmg|exe|pkg|msi|zip|tar\.gz|appimage|deb|rpm)$/i;
const AB_VARIANT_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function inferInstallerPlatform(href: string | undefined): string | undefined {
	if (!href) return undefined;
	const parsed = parseUrl(href, window.location.href);
	const pathname = parsed?.pathname.toLowerCase();
	if (!pathname) return undefined;
	if (pathname.endsWith('.exe')) return 'windows';
	if (pathname.endsWith('.dmg')) {
		if (/(?:arm64|aarch64)/i.test(pathname)) return 'mac_arm64';
		if (/(?:x64|x86_64|intel)/i.test(pathname)) return 'mac_x64';
		return 'mac';
	}
	return undefined;
}

function inferOsArch(href: string | undefined, platform: string | undefined): string | undefined {
	if (platform === 'mac_arm64') return 'mac-arm64';
	if (platform === 'mac_x64') return 'mac-x64';
	if (platform === 'mac') return 'mac';
	if (platform === 'windows') {
		const pathname = href ? parseUrl(href, window.location.href)?.pathname.toLowerCase() : undefined;
		return pathname && /(?:arm64|aarch64)/i.test(pathname) ? 'windows-arm64' : 'windows-x64';
	}
	return undefined;
}

function isDirectBinaryUrl(href: string | undefined): 'true' | 'false' {
	if (!href) return 'false';
	const pathname = parseUrl(href, window.location.href)?.pathname;
	return pathname && DIRECT_BINARY_EXT_PATTERN.test(pathname) ? 'true' : 'false';
}

function inferDeviceType(): string | undefined {
	const ua =
		typeof window !== 'undefined' && typeof window.navigator?.userAgent === 'string'
			? window.navigator.userAgent
			: '';
	if (!ua) return undefined;
	if (/ipad|tablet|playbook|silk/i.test(ua)) return 'Tablet';
	if (/mobi|android|iphone|ipod|windows phone/i.test(ua)) return 'Mobile';
	return 'Desktop';
}

function resolveCtaPosition(explicit: string | null | undefined, label: string | undefined): string | undefined {
	const trimmed = explicit?.trim().toLowerCase();
	if (trimmed && ALLOWED_CTA_POSITIONS.has(trimmed)) return trimmed;
	const lowerLabel = label?.toLowerCase();
	if (!lowerLabel) return undefined;
	if (lowerLabel.includes('mobile_copy_link')) return 'mobile_copy_link';
	if (lowerLabel.includes('sticky')) return 'sticky_bottom';
	if (lowerLabel.includes('sidebar')) return 'sidebar';
	if (lowerLabel.includes('footer')) return 'footer';
	if (lowerLabel.includes('hero')) return 'hero_bar';
	if (lowerLabel.startsWith('downloads_')) return 'downloads_matrix';
	if (lowerLabel.startsWith('blog_')) return 'in_article_card';
	return undefined;
}

function sanitizeAbVariant(value: string | null | undefined): string | undefined {
	const trimmed = value?.trim();
	return trimmed && AB_VARIANT_PATTERN.test(trimmed) ? trimmed : undefined;
}

function buildRybbitProperties(context: AcquisitionContext, extra?: Record<string, unknown>): Record<string, string> {
	const properties: Record<string, string> = {
		visitor_id: context.visitor_id ?? '',
		surface: 'website',
		source: context.source?.source || 'direct',
	};
	const page = parseUrl(window.location.href);
	if (page?.pathname) properties['page_path'] = page.pathname;
	if (context.landing_path) properties['landing_path'] = context.landing_path;
	if (context.source?.medium) properties['medium'] = context.source.medium;
	if (context.source?.campaign) properties['campaign'] = context.source.campaign;
	if (context.source?.term) properties['term'] = context.source.term;
	if (context.source?.content) properties['content'] = context.source.content;
	if (extra) {
		for (const [key, value] of Object.entries(extra)) {
			if (RESERVED_RYBBIT_KEYS.has(key)) continue;
			const clean = safeTrackValue(value);
			if (clean) properties[key] = clean;
		}
	}
	return properties;
}

export function AcquisitionObserver({ clarityEnabled = false }: { clarityEnabled?: boolean } = {}) {
	const observations = React.useRef<{
		observedVisitor?: string;
		observedClarityVisit: boolean;
		observedClarityVisitor?: string;
		currentRawPathname?: string;
		currentSafePath?: string;
		previousSpaPath?: string;
		hasSpaNavigation: boolean;
		lastDownloadsViewKey?: string;
		rybbitPending: Array<{ name: string; properties: Record<string, string> }>;
		clarityPending: Array<{ name: string; surface: string; source: string; visitorId?: string }>;
	}>({ observedClarityVisit: false, hasSpaNavigation: false, rybbitPending: [], clarityPending: [] });

	React.useEffect(() => {
		const state = observations.current;
		const initialPage = parseUrl(window.location.href);
		if (state.currentRawPathname === undefined) {
			state.currentRawPathname = initialPage?.pathname;
			state.currentSafePath = sanitizeLandingPath(initialPage?.pathname);
		}
		const runtimeWindow = window as Window & {
			dataLayer?: unknown[];
			rybbit?: {
				event?: (name: string, properties: Record<string, string>) => void;
			};
			clarity?: (...args: unknown[]) => void;
		};

		const buildDownloadContextExtras = (
			page: URL | undefined,
			explicitTemplateSlug?: unknown,
		): Record<string, string> => {
			const extras: Record<string, string> = {};
			const referrerPath = inferDownloadReferrerPath(
				page,
				typeof document !== 'undefined' ? document.referrer : '',
				state.previousSpaPath,
				state.hasSpaNavigation,
			);
			if (referrerPath) extras['referrer_path'] = referrerPath;
			const templateSlug =
				sanitizeTemplateSlug(explicitTemplateSlug) ?? sanitizeTemplateSlug(page?.searchParams.get('template'));
			if (templateSlug) extras['template_slug'] = templateSlug;
			return extras;
		};

		const syncLocation = () => {
			const nextRawPathname = parseUrl(window.location.href)?.pathname;
			if (nextRawPathname && nextRawPathname !== state.currentRawPathname) {
				state.previousSpaPath = state.currentSafePath;
				state.currentRawPathname = nextRawPathname;
				state.currentSafePath = sanitizeLandingPath(nextRawPathname);
				state.hasSpaNavigation = true;
				state.lastDownloadsViewKey = undefined;
			}
		};

		const flush = () => {
			const runtime = createBrowserAcquisitionRuntime();
			const context = readAcquisitionContext(runtime);
			if (context.consent.analytics_storage !== 'granted') {
				state.rybbitPending.length = 0;
			} else if (runtimeWindow.rybbit?.event) {
				for (const item of state.rybbitPending.splice(0)) {
					if (item.properties['visitor_id'] === context.visitor_id) {
						runtimeWindow.rybbit.event(item.name, item.properties);
					}
				}
			}

			if (!clarityEnabled) {
				state.clarityPending.length = 0;
				return;
			}
			const clarityConsent = readClarityConsent(runtime, clarityEnabled);
			if (clarityConsent.analytics_storage !== 'granted') {
				state.clarityPending.length = 0;
				return;
			}
			if (typeof runtimeWindow.clarity === 'function' && readSyncedClarityConsent(runtimeWindow) !== 'denied') {
				for (const item of state.clarityPending.splice(0)) {
					if (item.visitorId === context.visitor_id) {
						runtimeWindow.clarity('set', 'surface', item.surface);
						runtimeWindow.clarity('set', 'source', item.source);
						runtimeWindow.clarity('event', item.name);
					}
				}
			}
		};

		const emit = (name: string, extra?: Record<string, unknown>) => {
			const runtime = createBrowserAcquisitionRuntime();
			const context = readAcquisitionContext(runtime);

			if (context.visitor_id && state.rybbitPending.length < 32) {
				state.rybbitPending.push({
					name,
					properties: buildRybbitProperties(context, extra),
				});
			}

			if (clarityEnabled) {
				const clarityConsent = readClarityConsent(runtime, clarityEnabled);
				if (clarityConsent.analytics_storage === 'granted' && state.clarityPending.length < 32) {
					state.clarityPending.push({
						name,
						surface: 'website',
						source: context.source?.source || resolveAcquisitionSource(runtime).source,
						visitorId: context.visitor_id,
					});
				}
			}

			flush();
		};

		const visit = () => {
			const runtime = createBrowserAcquisitionRuntime();
			const context = readAcquisitionContext(runtime);
			let shouldEmitVisit = false;

			if (!context.visitor_id) {
				state.observedVisitor = undefined;
				state.lastDownloadsViewKey = undefined;
				state.rybbitPending.length = 0;
			} else if (state.observedVisitor !== context.visitor_id) {
				// Queued events from an older journey must not inherit the new visitor.
				state.rybbitPending.length = 0;
				state.observedVisitor = context.visitor_id;
				state.lastDownloadsViewKey = undefined;
				state.rybbitPending.push({
					name: 'acquisition_visit',
					properties: buildRybbitProperties(context),
				});
				shouldEmitVisit = true;
			}

			if (clarityEnabled) {
				const clarityConsent = readClarityConsent(runtime, clarityEnabled);
				if (clarityConsent.analytics_storage !== 'granted') {
					state.observedClarityVisit = false;
					state.observedClarityVisitor = undefined;
					state.clarityPending.length = 0;
				} else if (!state.observedClarityVisit || state.observedClarityVisitor !== context.visitor_id) {
					state.clarityPending.length = 0;
					state.observedClarityVisit = true;
					state.observedClarityVisitor = context.visitor_id;
					state.clarityPending.push({
						name: 'acquisition_visit',
						surface: 'website',
						source: context.source?.source || resolveAcquisitionSource(runtime).source,
						visitorId: context.visitor_id,
					});
					shouldEmitVisit = true;
				}
			}

			if (shouldEmitVisit || state.rybbitPending.length > 0 || state.clarityPending.length > 0) {
				flush();
			}
		};

		const onCustomTrack = (event: Event) => {
			const detail = (event as CustomEvent<AcquisitionTrackDetail>).detail;
			if (!detail || typeof detail !== 'object' || typeof detail.name !== 'string') return;
			if (!ALLOWED_CUSTOM_EVENTS.has(detail.name)) return;
			const properties =
				detail.properties && typeof detail.properties === 'object' && !Array.isArray(detail.properties)
					? (detail.properties as Record<string, unknown>)
					: undefined;
			if (detail.name === 'downloads_page_view') {
				const runtime = createBrowserAcquisitionRuntime();
				const context = readAcquisitionContext(runtime);
				const clarityAllowed =
					clarityEnabled && readClarityConsent(runtime, clarityEnabled).analytics_storage === 'granted';
				if (!context.visitor_id && !clarityAllowed) return;
				const page = parseUrl(window.location.href);
				const viewKey = `${context.visitor_id ?? 'clarity'}|${page?.pathname ?? ''}|${page?.search ?? ''}`;
				if (state.lastDownloadsViewKey === viewKey) return;
				state.lastDownloadsViewKey = viewKey;
				const downloadExtras = buildDownloadContextExtras(page, properties?.['template_slug']);
				emit('downloads_page_view', downloadExtras);
				return;
			}
			emit(detail.name, properties);
		};

		const pendingRestores = new Map<
			HTMLAnchorElement,
			{
				origHref: string;
				appliedHref: string;
				timer: ReturnType<typeof setTimeout>;
			}
		>();

		const restoreAnchorHref = (anchor: HTMLAnchorElement) => {
			const entry = pendingRestores.get(anchor);
			if (!entry) return;
			pendingRestores.delete(anchor);
			clearTimeout(entry.timer);
			if (anchor.href === entry.appliedHref) {
				anchor.href = entry.origHref;
			}
			if (anchor.dataset?.['sealosOrigHref'] !== undefined) {
				delete anchor.dataset['sealosOrigHref'];
			}
		};

		const restoreAllAnchorHrefs = () => {
			for (const anchor of Array.from(pendingRestores.keys())) {
				restoreAnchorHref(anchor);
			}
		};

		const swapAnchorHrefTemporarily = (anchor: HTMLAnchorElement, origHref: string, finalHref: string) => {
			const existing = pendingRestores.get(anchor);
			if (existing) {
				clearTimeout(existing.timer);
			}
			if (anchor.dataset) {
				anchor.dataset['sealosOrigHref'] = origHref;
			}
			anchor.href = finalHref;
			const appliedHref = anchor.href;
			const timer = setTimeout(() => restoreAnchorHref(anchor), 0);
			pendingRestores.set(anchor, { origHref, appliedHref, timer });
		};

		const handlePointerActivation = (event: MouseEvent) => {
			const isAuxClick = event.type === 'auxclick';
			if (isAuxClick) {
				if (event.button !== 1 || event.defaultPrevented || event.altKey) return;
			} else if (event.button !== 0 || event.altKey) {
				return;
			}

			const downloadTarget =
				!isAuxClick && event.target instanceof Element
					? event.target.closest('a[download], a[data-desktop-download]')
					: null;
			if (downloadTarget) {
				if (event.defaultPrevented) return;
				const downloadAnchor = downloadTarget instanceof HTMLAnchorElement ? downloadTarget : null;
				const downloadHref = downloadAnchor?.href;
				const downloadLabel =
					typeof downloadTarget.getAttribute === 'function'
						? safeTrackValue(downloadTarget.getAttribute('data-track-label'))
						: undefined;
				const page = parseUrl(window.location.href);
				const canAttemptHandoff = Boolean(
					downloadAnchor &&
						downloadHref &&
						!event.metaKey &&
						!event.ctrlKey &&
						!event.shiftKey &&
						page &&
						page.protocol === 'https:' &&
						['sealos.cn', 'www.sealos.cn'].includes(page.hostname) &&
						!page.port,
				);
				// sealos.cn 页面无法写入 Domain=sealos.run 的关联 Cookie，普通左键下载改经 sealos.run 中转以交接访客。
				const runtime = createBrowserAcquisitionRuntime();
				const inviteCode = readInviteCookie(runtime.cookie);
				const handoff =
					canAttemptHandoff && downloadHref
						? buildAcquisitionHandoffUrl(readAcquisitionContext(runtime), downloadHref, inviteCode)
						: undefined;
				const downloadExtras = buildDownloadContextExtras(
					page,
					typeof downloadTarget.getAttribute === 'function'
						? downloadTarget.getAttribute('data-template-slug')
						: undefined,
				);
				const installerPlatform = inferInstallerPlatform(downloadHref);
				const explicitPosition =
					typeof downloadTarget.getAttribute === 'function'
						? downloadTarget.getAttribute('data-cta-position')
						: undefined;
				const explicitVariant =
					typeof downloadTarget.getAttribute === 'function'
						? downloadTarget.getAttribute('data-ab-variant')
						: undefined;
				emit('download_click', {
					installer_platform: installerPlatform,
					os_arch: inferOsArch(downloadHref, installerPlatform),
					device_type: inferDeviceType(),
					cta_label: downloadLabel,
					cta_position: resolveCtaPosition(explicitPosition, downloadLabel),
					variant: sanitizeAbVariant(explicitVariant),
					is_direct_binary: isDirectBinaryUrl(downloadHref),
					handoff_mode: handoff ? 'handoff' : 'direct',
					from: downloadExtras['referrer_path'],
					template: downloadExtras['template_slug'],
					...downloadExtras,
				});
				if (!handoff) return;
				event.preventDefault();
				window.location.assign(handoff);
				return;
			}

			const anchorEl = event.target instanceof Element ? event.target.closest('a[href]') : null;
			const anchor = anchorEl instanceof HTMLAnchorElement ? anchorEl : null;
			if (isAuxClick) {
				if (!anchor || anchor.closest('a[download], a[data-desktop-download]')) return;
			}

			let origHref: string | undefined;
			if (anchor) {
				const pending = pendingRestores.get(anchor);
				if (pending && anchor.href === pending.appliedHref) {
					origHref = pending.origHref;
				} else {
					if (pending) restoreAnchorHref(anchor);
					origHref = anchor.href;
				}
			}

			const page = parseUrl(window.location.href);
			const dest = origHref ? parseUrl(origHref, window.location.href) : undefined;
			const isConsoleHref = Boolean(origHref && isOfficialConsoleUrl(origHref));
			// Next.js <Link> calls e.preventDefault() in React's earlier delegated document bubble handler for
			// unmodified same-origin same-frame navigations; allow [data-track] for those SPA navigations while
			// still ignoring canceled external/console links and canceled non-anchor clicks.
			const isLocalSpaNavigation = Boolean(
				!isAuxClick &&
					anchor &&
					origHref &&
					dest &&
					page &&
					page.origin !== 'null' &&
					dest.origin === page.origin &&
					!isConsoleHref &&
					!event.metaKey &&
					!event.ctrlKey &&
					!event.shiftKey &&
					isSameFrameTarget(anchor.target),
			);

			if (!isAuxClick && event.defaultPrevented && !isLocalSpaNavigation) return;

			let tracked = false;
			const trackedEl = event.target instanceof Element ? event.target.closest('[data-track]') : null;
			const trackedLabel =
				trackedEl && typeof trackedEl.getAttribute === 'function'
					? safeTrackValue(trackedEl.getAttribute('data-track-label'))
					: undefined;
			const anchorLabel =
				anchor && typeof anchor.getAttribute === 'function'
					? safeTrackValue(anchor.getAttribute('data-track-label'))
					: undefined;
			if (trackedEl && typeof trackedEl.getAttribute === 'function') {
				const trackName = trackedEl.getAttribute('data-track');
				if (trackName && ALLOWED_CLICK_TRACK_EVENTS.has(trackName)) {
					if (trackName === 'template_click') {
						emit('template_click', {
							template_slug: trackedEl.getAttribute('data-template-slug') ?? undefined,
							destination_host: dest?.hostname,
							cta_label: trackedLabel ?? anchorLabel,
						});
						tracked = true;
					} else if (trackName === 'console_click') {
						emit('console_click', {
							destination_host: dest?.hostname,
							destination_path: dest?.pathname,
							openapp: dest?.searchParams.get('openapp') ?? undefined,
							cta_label: trackedLabel ?? anchorLabel,
						});
						tracked = true;
					} else {
						emit('cta_click', {
							cta_label: trackedLabel,
							destination_path: dest?.pathname,
						});
						tracked = true;
					}
				}
			}

			if (!isAuxClick && event.defaultPrevented) return;
			if (!anchor || !origHref || !isConsoleHref) return;

			if (!tracked) {
				emit('console_click', {
					destination_host: dest?.hostname,
					destination_path: dest?.pathname,
					openapp: dest?.searchParams.get('openapp') ?? undefined,
					cta_label: trackedLabel ?? anchorLabel,
				});
			}

			if (!page || page.protocol !== 'https:' || page.port) return;
			const isCnOrigin = ['sealos.cn', 'www.sealos.cn'].includes(page.hostname);
			const isRunOrigin = ['sealos.run', 'www.sealos.run'].includes(page.hostname);
			if (!isCnOrigin && !isRunOrigin) return;

			const runtime = createBrowserAcquisitionRuntime();
			const context = readAcquisitionContext(runtime);
			const inviteCode = readInviteCookie(runtime.cookie);
			const decorated =
				context.consent.analytics_storage === 'granted'
					? decorateConsoleUrl(origHref, context.source, context.landing_path)
					: origHref;
			const finalHref = isCnOrigin
				? (buildAcquisitionHandoffUrl(context, decorated, inviteCode) ?? decorated)
				: decorated;
			if (finalHref === origHref) return;

			const opensNewContext =
				isAuxClick || event.metaKey || event.ctrlKey || event.shiftKey || !isSameFrameTarget(anchor.target);
			if (opensNewContext) {
				swapAnchorHrefTemporarily(anchor, origHref, finalHref);
				return;
			}

			event.preventDefault();
			window.location.assign(finalHref);
		};

		let disposed = false;
		const browserHistory = runtimeWindow.history;
		const origPushState =
			browserHistory && typeof browserHistory.pushState === 'function' ? browserHistory.pushState : undefined;
		const origReplaceState =
			browserHistory && typeof browserHistory.replaceState === 'function'
				? browserHistory.replaceState
				: undefined;
		const wrappedPushState: History['pushState'] | undefined = origPushState
			? function (this: History, ...args: Parameters<History['pushState']>) {
					const result = origPushState.apply(this, args);
					if (!disposed) syncLocation();
					return result;
				}
			: undefined;
		const wrappedReplaceState: History['replaceState'] | undefined = origReplaceState
			? function (this: History, ...args: Parameters<History['replaceState']>) {
					const result = origReplaceState.apply(this, args);
					if (!disposed) syncLocation();
					return result;
				}
			: undefined;
		if (browserHistory && wrappedPushState) browserHistory.pushState = wrappedPushState;
		if (browserHistory && wrappedReplaceState) browserHistory.replaceState = wrappedReplaceState;

		visit();
		const unsubscribeConsent = subscribeAcquisitionConsent(visit);
		window.addEventListener('popstate', syncLocation);
		window.addEventListener('sealos:analytics-ready', visit);
		window.addEventListener('sealos:clarity-ready', visit);
		window.addEventListener(TRACK_EVENT_NAME, onCustomTrack);
		window.addEventListener('blur', restoreAllAnchorHrefs);
		document.addEventListener('visibilitychange', restoreAllAnchorHrefs);
		document.addEventListener('contextmenu', restoreAllAnchorHrefs, true);
		document.addEventListener('click', handlePointerActivation);
		document.addEventListener('auxclick', handlePointerActivation);
		return () => {
			disposed = true;
			if (browserHistory && wrappedPushState && browserHistory.pushState === wrappedPushState && origPushState) {
				browserHistory.pushState = origPushState;
			}
			if (
				browserHistory &&
				wrappedReplaceState &&
				browserHistory.replaceState === wrappedReplaceState &&
				origReplaceState
			) {
				browserHistory.replaceState = origReplaceState;
			}
			restoreAllAnchorHrefs();
			unsubscribeConsent();
			window.removeEventListener('popstate', syncLocation);
			window.removeEventListener('sealos:analytics-ready', visit);
			window.removeEventListener('sealos:clarity-ready', visit);
			window.removeEventListener(TRACK_EVENT_NAME, onCustomTrack);
			window.removeEventListener('blur', restoreAllAnchorHrefs);
			document.removeEventListener('visibilitychange', restoreAllAnchorHrefs);
			document.removeEventListener('contextmenu', restoreAllAnchorHrefs, true);
			document.removeEventListener('click', handlePointerActivation);
			document.removeEventListener('auxclick', handlePointerActivation);
		};
	}, [clarityEnabled]);

	return null;
}
