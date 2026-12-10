'use client';

import React from 'react';
import { detectInterceptDeviceKind } from '@/libs/utils/sealos-deeplink';

export interface SealosTemplateDeeplinkAnchorProps extends Omit<React.ComponentPropsWithoutRef<'a'>, 'href'> {
	deeplinkHref: string;
	mobileHref: string;
}

/**
 * Renders a direct `sealos://template/deploy` anchor for desktop visitors while
 * routing mobile browsers (which cannot register the desktop URI scheme) to the
 * working HTTPS console URL (handled by WebConsoleInterceptModal's mobile
 * copy-link & web flow). Starts desktop-aligned during SSR to preserve ISR and
 * avoid hydration mismatches.
 */
export const SealosTemplateDeeplinkAnchor = React.forwardRef<HTMLAnchorElement, SealosTemplateDeeplinkAnchorProps>(
	function SealosTemplateDeeplinkAnchor({ deeplinkHref, mobileHref, target, rel, ...rest }, ref) {
		const [isMobile, setIsMobile] = React.useState(false);

		React.useEffect(() => {
			if (typeof navigator === 'undefined') return;
			const kind = detectInterceptDeviceKind(
				navigator.userAgent || '',
				navigator.platform || '',
				navigator.maxTouchPoints || 0,
			);
			if (kind === 'mobile') {
				setIsMobile(true);
			}
		}, []);

		const href = isMobile ? mobileHref : deeplinkHref;

		return (
			<a
				ref={ref}
				href={href}
				target={isMobile ? '_blank' : target}
				rel={isMobile ? 'noopener noreferrer' : rel}
				{...rest}
			/>
		);
	},
);
