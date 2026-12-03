'use client';

import React from 'react';
import {
	buildAcquisitionHandoffUrl,
	createBrowserAcquisitionRuntime,
	readAcquisitionContext,
	readClarityConsent,
	readSyncedClarityConsent,
	resolveAcquisitionSource,
	subscribeAcquisitionConsent,
} from '@/libs/utils/acquisition-handoff';

export function AcquisitionObserver({ clarityEnabled = false }: { clarityEnabled?: boolean } = {}) {
	const observations = React.useRef<{
		observedVisitor?: string;
		observedClarityVisit: boolean;
		observedClarityVisitor?: string;
		rybbitPending: Array<{ name: string; properties: Record<string, string> }>;
		clarityPending: Array<{ name: string; surface: string; source: string; visitorId?: string }>;
	}>({ observedClarityVisit: false, rybbitPending: [], clarityPending: [] });

	React.useEffect(() => {
		const state = observations.current;
		const runtimeWindow = window as Window & {
			dataLayer?: unknown[];
			rybbit?: {
				event?: (name: string, properties: Record<string, string>) => void;
			};
			clarity?: (...args: unknown[]) => void;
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

		const emit = (name: string) => {
			const runtime = createBrowserAcquisitionRuntime();
			const context = readAcquisitionContext(runtime);

			if (context.visitor_id && state.rybbitPending.length < 32) {
				state.rybbitPending.push({
					name,
					properties: {
						visitor_id: context.visitor_id,
						surface: 'website',
						source: context.source?.source || 'direct',
					},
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
				state.rybbitPending.length = 0;
			} else if (state.observedVisitor !== context.visitor_id) {
				// Queued events from an older journey must not inherit the new visitor.
				state.rybbitPending.length = 0;
				state.observedVisitor = context.visitor_id;
				state.rybbitPending.push({
					name: 'acquisition_visit',
					properties: {
						visitor_id: context.visitor_id,
						surface: 'website',
						source: context.source?.source || 'direct',
					},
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

		const click = (event: MouseEvent) => {
			const target =
				event.target instanceof Element ? event.target.closest('a[download], a[data-desktop-download]') : null;
			if (!target) return;
			emit('download_click');
			if (
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey ||
				event.defaultPrevented ||
				!(target instanceof HTMLAnchorElement)
			)
				return;
			let page: URL;
			try {
				page = new URL(window.location.href);
			} catch {
				return;
			}
			if (page.protocol !== 'https:' || !['sealos.cn', 'www.sealos.cn'].includes(page.hostname) || page.port)
				return;
			// sealos.cn 页面无法写入 Domain=sealos.run 的关联 Cookie，普通左键下载改经 sealos.run 中转以交接访客。
			const handoff = buildAcquisitionHandoffUrl(
				readAcquisitionContext(createBrowserAcquisitionRuntime()),
				target.href,
			);
			if (!handoff) return;
			event.preventDefault();
			window.location.assign(handoff);
		};

		visit();
		const unsubscribeConsent = subscribeAcquisitionConsent(visit);
		window.addEventListener('sealos:analytics-ready', visit);
		window.addEventListener('sealos:clarity-ready', visit);
		document.addEventListener('click', click, true);
		return () => {
			unsubscribeConsent();
			window.removeEventListener('sealos:analytics-ready', visit);
			window.removeEventListener('sealos:clarity-ready', visit);
			document.removeEventListener('click', click, true);
		};
	}, [clarityEnabled]);

	return null;
}
