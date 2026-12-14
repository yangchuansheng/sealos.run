import { listVibegameGames, VibegameUnavailableError } from '../../../../libs/vibegame/load.ts';

export type VibegameGamesRouteDeps = {
	load?: typeof listVibegameGames;
	now?: () => Date;
};

export async function handleVibegameGamesRequest(deps: VibegameGamesRouteDeps = {}): Promise<Response> {
	const now = deps.now ?? (() => new Date());
	try {
		const games = await (deps.load ?? listVibegameGames)();
		return Response.json({ games, serverTime: now().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		if (error instanceof VibegameUnavailableError) {
			return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
		}
		console.error('[vibegame] games request failed', error);
		return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
	}
}

export async function GET(): Promise<Response> {
	return handleVibegameGamesRequest();
}
