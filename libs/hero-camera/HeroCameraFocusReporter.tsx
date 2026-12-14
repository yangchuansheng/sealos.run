'use client';

import React from 'react';
import type { Rect } from '@/libs/stageshow/kit/measure';
import { getHeroCameraFocusPoint, type HeroCameraFocus } from './camera';

export function HeroCameraFocusReporter({
	target,
	measure,
	onCameraFocus,
	xFraction = 0.5,
}: {
	target: string;
	measure: (name: string) => Rect;
	onCameraFocus?: (focus: HeroCameraFocus) => void;
	xFraction?: number;
}) {
	React.useLayoutEffect(() => {
		if (!onCameraFocus) return;
		const rect = measure(target);
		if (!rect.width || !rect.height) return;
		onCameraFocus({ target, ...getHeroCameraFocusPoint(rect, xFraction) });
	});
	return null;
}
