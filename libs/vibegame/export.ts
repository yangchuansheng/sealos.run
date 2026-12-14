import type { Pool } from 'pg';
import { getVibegamePool } from './db.ts';

export type VibegameExportRow = {
	game_id: string;
	name: string;
	author: string;
	url: string;
	votes: number;
	playtests: number;
	score: number;
	listed_at: string;
	recent_24h_votes: number;
	recent_24h_playtests: number;
};

export type VibegameExportInput = { limit: number; format: 'csv' | 'json' };
export type VibegameExportResult = { rows: VibegameExportRow[]; contentType: string; body: string };
export type VibegameExportDeps = { getPool?: () => Pool | null };

const CSV_FIELDS = [
	'game_id',
	'name',
	'author',
	'url',
	'votes',
	'playtests',
	'score',
	'listed_at',
	'recent_24h_votes',
	'recent_24h_playtests',
] as const;

export async function exportVibegameRanking(
	{ limit, format }: VibegameExportInput,
	deps: VibegameExportDeps = {},
): Promise<VibegameExportResult> {
	if (!Number.isFinite(limit)) throw new Error('Invalid export limit');
	if (format !== 'csv' && format !== 'json') throw new Error('Unsupported export format');
	const pool = (deps.getPool ?? getVibegamePool)();
	if (!pool) throw new Error('Vibe Game database unavailable');
	const boundedLimit = Math.min(15, Math.max(1, Math.trunc(limit)));
	const { rows } = await pool.query({
		text: `with clock as (
			select clock_timestamp() as now
		), counts as (
			select g.id, g.name, g.author, g.url, g.listed_at,
				(select count(*)::int from vibegame_account_votes v where v.game_id = g.id) as votes,
				(select count(*)::int from vibegame_playtests p where p.game_id = g.id) as playtests,
				(select count(*)::int from vibegame_account_votes v where v.game_id = g.id and v.created_at >= clock.now - interval '24 hours') as recent_24h_votes,
				(select count(*)::int from vibegame_playtests p where p.game_id = g.id and p.created_at >= clock.now - interval '24 hours') as recent_24h_playtests
			from vibegame_games g cross join clock
			where g.hidden_at is null
		), ranked as (
			select *, (votes * 3 + playtests) as score,
				row_number() over (order by (votes * 3 + playtests) desc, votes desc, listed_at asc, id asc) as position
			from counts
		)
		select id as game_id, name, author, url, votes, playtests, score, listed_at, recent_24h_votes, recent_24h_playtests
		from ranked order by position limit $1`,
		values: [boundedLimit],
	});
	const exported = rows.map(mapRow);
	if (format === 'json') {
		return {
			rows: exported,
			contentType: 'application/json; charset=utf-8',
			body: JSON.stringify(exported, null, 2),
		};
	}
	return { rows: exported, contentType: 'text/csv; charset=utf-8', body: toVibegameCsv(exported) };
}

export function toVibegameCsv(rows: VibegameExportRow[]): string {
	const lines = [CSV_FIELDS.join(',')];
	for (const row of rows) {
		lines.push(CSV_FIELDS.map((field) => csvCell(row[field])).join(','));
	}
	return lines.join('\n');
}

function mapRow(row: Record<string, unknown>): VibegameExportRow {
	const listedAt = row['listed_at'];
	if (!(listedAt instanceof Date) && typeof listedAt !== 'string') throw new Error('Invalid export listed_at');
	return {
		game_id: text(row['game_id']),
		name: text(row['name']),
		author: text(row['author']),
		url: text(row['url']),
		votes: integer(row['votes']),
		playtests: integer(row['playtests']),
		score: integer(row['score']),
		listed_at: listedAt instanceof Date ? listedAt.toISOString() : listedAt,
		recent_24h_votes: integer(row['recent_24h_votes']),
		recent_24h_playtests: integer(row['recent_24h_playtests']),
	};
}

function text(value: unknown): string {
	if (typeof value !== 'string') throw new Error('Invalid export text field');
	return value;
}

function integer(value: unknown): number {
	const parsed = Number(value);
	if (!Number.isSafeInteger(parsed)) throw new Error('Invalid export integer field');
	return parsed;
}

function csvCell(value: string | number): string {
	const raw = String(value);
	const safe = /^[=+\-@\t\r\n]/.test(raw) ? `'${raw}` : raw;
	return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
