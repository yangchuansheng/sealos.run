export function buildVibegameSubmitUrl(value: string | null, gameId: string): string | null {
	if (!value) return null;
	try {
		const url = new URL(value);
		if (url.protocol !== 'https:' || url.username || url.password) return null;
		url.searchParams.set('utm_source', 'vibegame_play');
		url.searchParams.set('utm_campaign', 's1');
		url.searchParams.set('ref', gameId);
		return url.toString();
	} catch {
		return null;
	}
}
