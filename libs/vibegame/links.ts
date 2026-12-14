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

export function buildVibegameShareUrl(origin: string, gameId: string, playEnabled: boolean): string {
	const url = new URL(`/vibegame/${encodeURIComponent(gameId)}`, origin);
	url.searchParams.set('utm_source', 'vibegame_share');
	url.searchParams.set('utm_medium', playEnabled ? 'play' : 'detail');
	url.searchParams.set('utm_campaign', 's1');
	return url.toString();
}
