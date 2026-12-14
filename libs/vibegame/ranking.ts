import type { RankedVibegameGame, VibegamePublicGame } from './types.ts';

export function heatScoreOf(votes: number, playtests: number): number {
	return votes * 3 + playtests;
}

/** Rank by heat, then votes, first listing time, and id for deterministic ties. */
export function rankGames(
	games: readonly VibegamePublicGame[],
	voteCounts: Readonly<Record<string, number>>,
	playtestCounts: Readonly<Record<string, number>>,
	heatScores: Readonly<Record<string, number>> = {},
): RankedVibegameGame[] {
	const ranked = games.map((game) => {
		const votes = voteCounts[game.id] ?? 0;
		const playtests = playtestCounts[game.id] ?? 0;
		return {
			...game,
			votes,
			playtests,
			heatScore: heatScores[game.id] ?? heatScoreOf(votes, playtests),
			popularityRank: 0,
		};
	});
	ranked.sort(
		(a, b) =>
			b.heatScore - a.heatScore ||
			b.votes - a.votes ||
			a.listedAt.localeCompare(b.listedAt) ||
			a.id.localeCompare(b.id),
	);
	ranked.forEach((game, index) => {
		game.popularityRank = index + 1;
	});
	return ranked;
}
