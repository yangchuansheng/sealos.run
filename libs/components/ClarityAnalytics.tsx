'use client';

import Script from 'next/script';
import React from 'react';
import { getClarityScriptUrl, normalizeClarityProjectId } from '@/libs/seo/clarity';
import {
	createBrowserAcquisitionRuntime,
	readClarityConsent,
	readSyncedClarityConsent,
	subscribeAcquisitionConsent,
	writeSyncedClarityConsent,
} from '@/libs/utils/acquisition-handoff';

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] };

function ensureClarityQueue(): ClarityFn {
	const runtimeWindow = window as Window & { clarity?: ClarityFn };
	if (typeof runtimeWindow.clarity !== 'function') {
		const stub: ClarityFn = (...args: unknown[]) => {
			stub.q = stub.q || [];
			stub.q.push(args);
		};
		runtimeWindow.clarity = stub;
	}
	return runtimeWindow.clarity;
}

export function ClarityAnalytics({ projectId }: { projectId?: string }) {
	const validProjectId = normalizeClarityProjectId(projectId);
	const [shouldLoadScript, setShouldLoadScript] = React.useState(false);

	React.useEffect(() => {
		if (!validProjectId) {
			return;
		}

		const sync = () => {
			const runtime = createBrowserAcquisitionRuntime();
			const nextConsent = readClarityConsent(runtime, true).analytics_storage;
			const runtimeWindow = window as Window & { clarity?: ClarityFn };
			const lastSynced = readSyncedClarityConsent(runtimeWindow);

			if (nextConsent === 'granted') {
				const clarity = ensureClarityQueue();
				if (lastSynced !== 'granted') {
					clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
					writeSyncedClarityConsent(runtimeWindow, 'granted');
					runtimeWindow.dispatchEvent(new Event('sealos:clarity-ready'));
				}
				setShouldLoadScript(true);
				return;
			}

			if (typeof runtimeWindow.clarity === 'function' && lastSynced !== 'denied') {
				runtimeWindow.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
				writeSyncedClarityConsent(runtimeWindow, 'denied');
			}
		};

		sync();
		return subscribeAcquisitionConsent(sync);
	}, [validProjectId]);

	if (!validProjectId || !shouldLoadScript) {
		return null;
	}

	return (
		<Script
			id='microsoft-clarity'
			strategy='afterInteractive'
			src={getClarityScriptUrl(validProjectId)}
		/>
	);
}
