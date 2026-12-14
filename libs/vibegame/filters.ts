import type { RankedVibegameGame, VibegameCategory } from './types.ts';

export type PlazaTab = 'hot' | 'featured' | 'latest' | 'plays';
export type PlazaCategory = VibegameCategory | '全部';

export function filterAndSortGames(
	ranked: readonly RankedVibegameGame[],
	{ tab, category, query }: { tab: PlazaTab; category: PlazaCategory; query: string },
): RankedVibegameGame[] {
	const needle = query.trim().toLocaleLowerCase();
	const filtered = ranked.filter((game) => {
		if (category !== '全部' && game.category !== category) return false;
		if (!needle) return true;
		return [game.name, game.summary, game.author, game.category, ...game.tags, ...game.aiTools].some((value) =>
			value.toLocaleLowerCase().includes(needle),
		);
	});
	const sorted = [...filtered];
	switch (tab) {
		case 'featured':
			sorted.sort((a, b) => b.sortWeight - a.sortWeight || a.popularityRank - b.popularityRank);
			break;
		case 'latest':
			sorted.sort((a, b) => b.listedAt.localeCompare(a.listedAt));
			break;
		case 'plays':
			sorted.sort((a, b) => b.playtests - a.playtests || b.votes - a.votes);
			break;
		default:
			sorted.sort((a, b) => a.popularityRank - b.popularityRank);
			break;
	}
	return sorted;
}

export type VibegamePage<T> = { items: T[]; page: number; pageCount: number; offset: number };

export function paginateGames<T>(games: readonly T[], page: number, pageSize = 12): VibegamePage<T> {
	const size = Number.isSafeInteger(pageSize) && pageSize > 0 ? pageSize : 12;
	const pageCount = Math.max(1, Math.ceil(games.length / size));
	const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
	const offset = (current - 1) * size;
	return { items: games.slice(offset, offset + size), page: current, pageCount, offset };
}
