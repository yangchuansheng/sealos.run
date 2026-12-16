'use client';

import React from 'react';
import { usePathname } from '@/libs/i18n/navigation';
import {
	reportBrowserBilibiliDownloadConversion,
	syncBrowserBilibiliConversion,
} from '@/libs/utils/bilibili-conversion';

const DOWNLOAD_ANCHOR_SELECTOR = 'a[data-desktop-download]';

export function BilibiliConversionTracker() {
	const pathname = usePathname();

	React.useEffect(() => {
		if (!pathname) return;
		const sync = () => {
			syncBrowserBilibiliConversion((nextUrl) => {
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
			const downloadAnchor = event.target.closest(DOWNLOAD_ANCHOR_SELECTOR);
			if (!downloadAnchor) return;
			reportBrowserBilibiliDownloadConversion();
		};

		document.addEventListener('click', handleDownloadClick, true);
		return () => {
			document.removeEventListener('click', handleDownloadClick, true);
		};
	}, []);

	return null;
}
