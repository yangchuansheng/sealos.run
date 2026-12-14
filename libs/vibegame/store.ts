import { buildVibegameGallery } from './catalog.ts';
import type { VibegameCategory, VibegameControl, VibegameHighlight, VibegamePublicGame } from './types.ts';

export type Queryable = {
	query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};
export type StoredVibegameImage = { token: string; url: string };
export type StoredVibegameGame = {
	id: string;
	hidden: boolean;
	url: string;
	coverToken: string;
	coverUrl: string;
	gallery: StoredVibegameImage[];
	videoToken: string;
	videoUrl: string;
	embeddable: boolean;
	embedCheckReason: string;
	embedCheckedAt: Date | null;
};
export type VibegameGameUpsert = {
	id: string;
	name: string;
	subtitle: string;
	summary: string;
	url: string;
	coverUrl: string;
	coverToken: string;
	gallery: StoredVibegameImage[];
	videoUrl: string;
	videoToken: string;
	author: string;
	authorRole: string;
	category: VibegameCategory;
	tags: string[];
	aiTools: string[];
	controlsHint: string;
	controls: VibegameControl[];
	aboutParagraphs: string[];
	highlights: VibegameHighlight[];
	creatorNote: string;
	platforms: string[];
	awardBadge: string;
	socialLinks: string[];
	sortWeight: number;
	embeddable: boolean;
	embedCheckReason: string;
	embedCheckedAt: Date | null;
};

export async function listStoredVibegameGames(db: Queryable): Promise<StoredVibegameGame[]> {
	const { rows } = await db.query(
		`select id, url, cover_token, cover_url, gallery, video_token, video_url, embeddable, embed_check_reason,
			embed_checked_at, hidden_at is not null as hidden
		from vibegame_games`,
	);
	return rows.map((row) => ({
		id: String(row['id']),
		hidden: Boolean(row['hidden']),
		url: String(row['url']),
		coverToken: String(row['cover_token']),
		coverUrl: String(row['cover_url']),
		gallery: row['gallery'] as StoredVibegameImage[],
		videoToken: String(row['video_token'] ?? ''),
		videoUrl: String(row['video_url'] ?? ''),
		embeddable: Boolean(row['embeddable']),
		embedCheckReason: String(row['embed_check_reason'] ?? ''),
		embedCheckedAt: row['embed_checked_at'] == null ? null : new Date(String(row['embed_checked_at'])),
	}));
}

export async function listVisibleVibegameGames(db: Queryable): Promise<VibegamePublicGame[]> {
	const { rows } = await db.query(
		`select id, name, subtitle, summary, url, cover_url, gallery, video_url, author, author_role, category,
			tags, ai_tools, controls_hint, controls, about_paragraphs, highlights, creator_note, platforms,
			award_badge, social_links, sort_weight, listed_at
		from vibegame_games where hidden_at is null order by listed_at, id`,
	);
	return rows.map((row) => {
		const listedAt = new Date(String(row['listed_at']));
		if (!Number.isFinite(listedAt.getTime())) throw new Error('Vibe Game listed_at is invalid');
		const gallery = row['gallery'] as StoredVibegameImage[];
		const coverUrl = String(row['cover_url']);
		const videoUrl = String(row['video_url'] ?? '');
		return {
			id: String(row['id']),
			name: String(row['name']),
			subtitle: String(row['subtitle'] ?? ''),
			summary: String(row['summary']),
			url: String(row['url']),
			coverUrl,
			gallery: buildVibegameGallery(videoUrl, coverUrl, gallery),
			author: String(row['author']),
			authorRole: String(row['author_role'] ?? ''),
			category: String(row['category']) as VibegameCategory,
			tags: row['tags'] as string[],
			aiTools: row['ai_tools'] as string[],
			controlsHint: String(row['controls_hint'] ?? ''),
			controls: row['controls'] as VibegameControl[],
			aboutParagraphs: row['about_paragraphs'] as string[],
			highlights: row['highlights'] as VibegameHighlight[],
			creatorNote: String(row['creator_note'] ?? ''),
			platforms: row['platforms'] as string[],
			awardBadge: String(row['award_badge'] ?? ''),
			socialLinks: row['social_links'] as string[],
			sortWeight: Number(row['sort_weight']),
			listedAt: listedAt.toISOString(),
		};
	});
}

export async function upsertVibegameGames(db: Queryable, games: readonly VibegameGameUpsert[]): Promise<void> {
	for (const game of games) {
		await db.query(
			`insert into vibegame_games
				(id, name, subtitle, summary, url, cover_url, cover_token, gallery, video_url, video_token, author,
				 author_role, category, tags, ai_tools, controls_hint, controls, about_paragraphs, highlights,
				 creator_note, platforms, award_badge, social_links, sort_weight, embeddable, embed_check_reason,
				 embed_checked_at)
			values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, $14::jsonb, $15::jsonb, $16,
				$17::jsonb, $18::jsonb, $19::jsonb, $20, $21::jsonb, $22, $23::jsonb, $24, $25, $26, $27)
			on conflict (id) do update set
				name = excluded.name, subtitle = excluded.subtitle, summary = excluded.summary, url = excluded.url,
				cover_url = excluded.cover_url, cover_token = excluded.cover_token, gallery = excluded.gallery,
				video_url = excluded.video_url, video_token = excluded.video_token, author = excluded.author,
				author_role = excluded.author_role, category = excluded.category, tags = excluded.tags,
				ai_tools = excluded.ai_tools, controls_hint = excluded.controls_hint, controls = excluded.controls,
				about_paragraphs = excluded.about_paragraphs, highlights = excluded.highlights,
				creator_note = excluded.creator_note, platforms = excluded.platforms, award_badge = excluded.award_badge,
				social_links = excluded.social_links, sort_weight = excluded.sort_weight, embeddable = excluded.embeddable,
				embed_check_reason = excluded.embed_check_reason, embed_checked_at = excluded.embed_checked_at,
				hidden_at = null, updated_at = now()`,
			[
				game.id,
				game.name,
				game.subtitle,
				game.summary,
				game.url,
				game.coverUrl,
				game.coverToken,
				JSON.stringify(game.gallery),
				game.videoUrl,
				game.videoToken,
				game.author,
				game.authorRole,
				game.category,
				JSON.stringify(game.tags),
				JSON.stringify(game.aiTools),
				game.controlsHint,
				JSON.stringify(game.controls),
				JSON.stringify(game.aboutParagraphs),
				JSON.stringify(game.highlights),
				game.creatorNote,
				JSON.stringify(game.platforms),
				game.awardBadge,
				JSON.stringify(game.socialLinks),
				game.sortWeight,
				game.embeddable,
				game.embedCheckReason,
				game.embedCheckedAt,
			],
		);
	}
}

export async function hideVibegameGames(
	db: Queryable,
	ids: readonly string[],
	reason: string,
	embeddable = false,
): Promise<void> {
	if (ids.length === 0) return;
	await db.query(
		`update vibegame_games set hidden_at = now(), embeddable = $3, embed_check_reason = $2, updated_at = now()
		where id = any($1)`,
		[ids, reason, embeddable],
	);
}

export async function readVibegameCatalogKey(db: Queryable): Promise<string> {
	const { rows } = await db.query('select catalog_key from vibegame_sync_state where id');
	const key = rows[0]?.['catalog_key'];
	if (typeof key !== 'string' || !key) throw new Error('Vibe Game catalog pointer is missing');
	return key;
}

export async function setVibegameCatalogKey(db: Queryable, key: string): Promise<void> {
	await db.query('update vibegame_sync_state set catalog_key = $1, updated_at = now() where id', [key]);
}

export async function readLastSyncedAt(db: Queryable): Promise<Date | null> {
	const { rows } = await db.query('select last_synced_at from vibegame_sync_state where id');
	const raw = rows[0]?.['last_synced_at'];
	if (raw == null) return null;
	const parsed = raw instanceof Date ? raw : new Date(String(raw));
	return Number.isFinite(parsed.getTime()) ? parsed : null;
}

export async function recordLastSyncedAt(db: Queryable): Promise<void> {
	await db.query(
		`insert into vibegame_sync_state (id, last_synced_at, updated_at) values (true, now(), now())
		on conflict (id) do update set last_synced_at = now(), updated_at = now()`,
	);
}
