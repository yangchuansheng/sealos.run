'use client';

import React from 'react';
import { readVibegameNavEnabled } from '@/libs/vibegame/actions';

let statusRequest: Promise<boolean> | null = null;

function readStatus(): Promise<boolean> {
	statusRequest ??= readVibegameNavEnabled().catch(() => false);
	return statusRequest;
}

export function useVibegameNavEnabled(): boolean {
	const [enabled, setEnabled] = React.useState(false);

	React.useEffect(() => {
		let active = true;
		void readStatus().then((value) => {
			if (active) setEnabled(value);
		});
		return () => {
			active = false;
		};
	}, []);

	return enabled;
}
