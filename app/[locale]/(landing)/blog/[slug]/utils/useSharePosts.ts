'use client';

import React from 'react';

export interface ShareButtonConfig {
	/** Icon component (ReactNode) */
	icon: React.ReactNode;
	/** i18n key for button text */
	textI18nKey: string;
	/** Link template string with {link} and {title} placeholders */
	linkTemplate: string;
	/** Action type, defaults to 'share' */
	onClick?: 'share' | 'copy';
}

export type CopyLinkStatus = 'idle' | 'copied' | 'failed';

/**
 * Hook for handling share functionality.
 * Uses pure two-stage navigator.clipboard.writeText with explicit manual-copy feedback on failure.
 */
export function useSharePosts() {
	const [copyStatus, setCopyStatus] = React.useState<CopyLinkStatus>('idle');
	const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
	const copySeqRef = React.useRef(0);

	React.useEffect(() => {
		return () => {
			if (timerRef.current) {
				clearTimeout(timerRef.current);
			}
		};
	}, []);

	const scheduleReset = (seq: number, ms: number) => {
		if (timerRef.current) clearTimeout(timerRef.current);
		timerRef.current = setTimeout(() => {
			if (copySeqRef.current === seq) {
				setCopyStatus('idle');
			}
		}, ms);
	};

	const handleCopyLink = async () => {
		const seq = ++copySeqRef.current;
		if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
			setCopyStatus('failed');
			scheduleReset(seq, 4000);
			return;
		}

		try {
			await navigator.clipboard.writeText(window.location.href);
			if (copySeqRef.current !== seq) return;
			setCopyStatus('copied');
			scheduleReset(seq, 2500);
		} catch {
			if (copySeqRef.current !== seq) return;
			setCopyStatus('failed');
			scheduleReset(seq, 4000);
		}
	};

	const handleShare = (linkTemplate: string, onClick?: 'share' | 'copy') => {
		if (typeof window === 'undefined') {
			return;
		}

		if (onClick === 'copy') {
			void handleCopyLink();
			return;
		}

		const currentUrl = window.location.href;
		const currentTitle = document.title;
		const shareUrl = linkTemplate
			.replace('{link}', encodeURIComponent(currentUrl))
			.replace('{title}', encodeURIComponent(currentTitle));

		window.open(shareUrl, '_blank', 'noopener,noreferrer');
	};

	return {
		copyStatus,
		handleShare,
		handleCopyLink,
	};
}
