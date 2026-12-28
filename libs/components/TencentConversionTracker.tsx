'use client';

import React from 'react';
import { usePathname } from '@/libs/i18n/navigation';
import { reportBrowserTencentDownloadConversion, syncBrowserTencentAttribution } from '@/libs/utils/tencent-conversion';

const DOWNLOAD_ANCHOR_SELECTOR = 'a[download], a[data-desktop-download]';

export function TencentConversionTracker() {
	const pathname = usePathname();

	React.useEffect(() => {
		if (!pathname) return;
		const sync = () => {
			syncBrowserTencentAttribution((nextUrl) => {
				window.history.replaceState(window.history.state, '', nextUrl);
			});
		};
		sync();
		window.addEventListener('popstate', sync);
		return () => {
			window.removeEventListener('popstate', sync);
		};
	}, [pathname]);

	React.useEffect(() => {
		const handleDownloadClick = (event: MouseEvent) => {
			if (event.button !== 0 || event.altKey || event.defaultPrevented) return;
			if (!(event.target instanceof Element)) return;
			const downloadTarget = event.target.closest(DOWNLOAD_ANCHOR_SELECTOR);
			if (!(downloadTarget instanceof HTMLAnchorElement) || !downloadTarget.href) return;
			// Non-blocking capture-phase dispatch before AcquisitionObserver handoff redirect.
			reportBrowserTencentDownloadConversion(downloadTarget.href);
		};

		document.addEventListener('click', handleDownloadClick, true);
		return () => {
			document.removeEventListener('click', handleDownloadClick, true);
		};
	}, []);

	return null;
}
