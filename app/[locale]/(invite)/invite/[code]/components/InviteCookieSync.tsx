'use client';

import React from 'react';
import { createBrowserAcquisitionRuntime, persistBrowserInviteCookie } from '@/libs/utils/acquisition-handoff';

export function InviteCookieSync({ code }: { code: string }) {
	React.useEffect(() => {
		persistBrowserInviteCookie(createBrowserAcquisitionRuntime(), code);
	}, [code]);

	return null;
}
