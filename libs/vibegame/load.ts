import type { Pool } from 'pg';
import { readVibegameCatalog, VibegameCatalogNotFoundError, VibegameUnavailableError } from './catalog.ts';
import { loadVibegameReadConfig, type VibegameReadConfig } from './config.ts';
import { getVibegamePool } from './db.ts';
import { getVibegameCounts, liveVibegameQueries, type VibegameCounts } from './queries.ts';
import { rankGames } from './ranking.ts';
import { type Queryable, readVibegameCatalogKey } from './store.ts';
import type { RankedVibegameGame, VibegamePublicGame } from './types.ts';

export { VibegameCatalogNotFoundError, VibegameUnavailableError };

export type VibegameLoadDeps = {
	loadConfig?: () => VibegameReadConfig;
	getPool?: () => Pick<Pool, 'query'> | null;
	readCatalog?: (config: VibegameReadConfig, key?: string) => Promise<VibegamePublicGame[]>;
	getCatalogKey?: (db: Queryable) => Promise<string>;
	getCounts?: (db: Queryable) => Promise<VibegameCounts>;
};

export async function listVibegameGames(deps: VibegameLoadDeps = {}): Promise<RankedVibegameGame[]> {
	let config: VibegameReadConfig;
	try {
		config = (deps.loadConfig ?? loadVibegameReadConfig)();
	} catch (error) {
		throw new VibegameUnavailableError(error instanceof Error ? error.message : 'Vibe Game 读取配置缺失');
	}

	const pool = (deps.getPool ?? getVibegamePool)();
	if (!pool) throw new VibegameUnavailableError('Vibe Game 数据库未配置');
	const db = liveVibegameQueries(pool);
	let catalogKey: string;
	try {
		catalogKey = await (deps.getCatalogKey ?? readVibegameCatalogKey)(db);
	} catch (error) {
		throw new VibegameUnavailableError(error instanceof Error ? error.message : 'Vibe Game 目录标识读取失败');
	}

	let games: VibegamePublicGame[];
	try {
		games = await (deps.readCatalog ?? readVibegameCatalog)(config, catalogKey);
	} catch (error) {
		if (error instanceof VibegameCatalogNotFoundError) return [];
		if (error instanceof VibegameUnavailableError) throw error;
		throw new VibegameUnavailableError(error instanceof Error ? error.message : 'Vibe Game 目录读取失败');
	}

	try {
		const counts = await (deps.getCounts ?? getVibegameCounts)(db);
		const visibleIds = new Set(counts.visibleIds);
		return rankGames(
			games.filter((game) => visibleIds.has(game.id)),
			counts.votes,
			counts.playtests,
		);
	} catch (error) {
		throw new VibegameUnavailableError(error instanceof Error ? error.message : 'Vibe Game 实时榜单读取失败');
	}
}

export async function getVibegameGame(id: string, deps: VibegameLoadDeps = {}): Promise<RankedVibegameGame | null> {
	const games = await listVibegameGames(deps);
	return games.find((game) => game.id === id) ?? null;
}

export async function getVibegameRelatedGames(
	id: string,
	limit = 3,
	deps: VibegameLoadDeps = {},
): Promise<RankedVibegameGame[]> {
	const games = await listVibegameGames(deps);
	const target = games.find((game) => game.id === id);
	if (!target) return [];
	const sameCategory = games.filter((game) => game.id !== id && game.category === target.category);
	const others = games.filter((game) => game.id !== id && game.category !== target.category);
	return [...sameCategory, ...others].slice(0, Math.max(0, limit));
}
