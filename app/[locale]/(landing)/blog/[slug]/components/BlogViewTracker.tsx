'use client';

import React from 'react';

const RECENT_BEACON_MS = 2_000;
const recentSentAt = new Map<string, number>();

export function BlogViewTracker({ slug }: { slug: string }): null {
	React.useEffect(() => {
		if (!slug) return;
		const now = Date.now();
		const last = recentSentAt.get(slug) ?? 0;
		if (now - last < RECENT_BEACON_MS) {
			return;
		}
		recentSentAt.set(slug, now);

		void fetch('/api/blog/views', {
			method: 'POST',
			keepalive: true,
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ slug }),
		}).catch(() => {});
	}, [slug]);

	return null;
}
