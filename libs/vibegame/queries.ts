import type { Pool } from 'pg';
import type { Queryable } from './store.ts';

export type VibegameCounts = {
	votes: Record<string, number>;
	playtests: Record<string, number>;
	visibleIds: string[];
};

export function liveVibegameQueries(pool: Pick<Pool, 'query'>): Queryable {
	return {
		query: (text, values) => {
			const config = { text, values, query_timeout: 3000 };
			return pool.query(config);
		},
	};
}

export async function getVibegameCounts(db: Queryable): Promise<VibegameCounts> {
	const [votes, playtests, visible] = await Promise.all([
		db.query('select game_id, count(*)::int as count from vibegame_account_votes group by game_id'),
		db.query('select game_id, count(*)::int as count from vibegame_playtests group by game_id'),
		db.query('select id from vibegame_games where hidden_at is null order by id'),
	]);
	return {
		votes: Object.fromEntries(votes.rows.map((row) => [String(row['game_id']), Number(row['count'])])),
		playtests: Object.fromEntries(playtests.rows.map((row) => [String(row['game_id']), Number(row['count'])])),
		visibleIds: visible.rows.map((row) => String(row['id'])),
	};
}
