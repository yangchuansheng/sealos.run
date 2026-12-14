export function shouldReportPlaytest({
	gameId,
	timerGameId,
	activeSeconds,
	reported,
	reporting,
}: {
	gameId: string;
	timerGameId: string;
	activeSeconds: number;
	reported: boolean;
	reporting?: boolean;
}): boolean {
	return gameId === timerGameId && activeSeconds >= 60 && !reported && !reporting;
}

export function shouldAccumulatePlaytest({
	frameLoaded,
	visibilityState,
	windowFocused,
	activeElementIsIframe,
	interacted,
	reported,
}: {
	frameLoaded: boolean;
	visibilityState: DocumentVisibilityState;
	windowFocused: boolean;
	activeElementIsIframe: boolean;
	interacted: boolean;
	reported: boolean;
}): boolean {
	return (
		frameLoaded &&
		visibilityState === 'visible' &&
		windowFocused &&
		activeElementIsIframe &&
		interacted &&
		!reported
	);
}
