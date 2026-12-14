export function shouldSyncVibegameSearch({
	draft,
	urlValue,
	composing,
}: {
	draft: string;
	urlValue: string;
	composing: boolean;
}): boolean {
	return !composing && draft !== urlValue;
}

export function scheduleVibegameSearchSync(
	value: string,
	navigate: (value: string) => void,
	delayMs = 250,
): () => void {
	const timer = setTimeout(() => navigate(value), delayMs);
	return () => clearTimeout(timer);
}
