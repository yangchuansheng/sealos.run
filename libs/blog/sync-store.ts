import type { Queryable } from '../db/rate-limit.ts';

export type BlogSyncState = {
	pendingSync: boolean;
	lastReconcileAt: Date | null;
	lastViewsFlushAt: Date | null;
	alertKey: string;
};

export type BlogViewDelta = {
	slug: string;
	delta: number;
};

function parseTimestamp(raw: unknown): Date | null {
	if (raw == null) return null;
	const date = raw instanceof Date ? raw : new Date(String(raw));
	return Number.isFinite(date.getTime()) ? date : null;
}

export async function readSyncState(db: Queryable): Promise<BlogSyncState> {
	const { rows } = await db.query(
		'select pending_sync, last_reconcile_at, last_views_flush_at, alert_key from blog_sync_state where id',
	);
	const row = rows[0];
	if (!row) {
		return {
			pendingSync: false,
			lastReconcileAt: null,
			lastViewsFlushAt: null,
			alertKey: 'ok',
		};
	}
	return {
		pendingSync: Boolean(row['pending_sync']),
		lastReconcileAt: parseTimestamp(row['last_reconcile_at']),
		lastViewsFlushAt: parseTimestamp(row['last_views_flush_at']),
		alertKey: typeof row['alert_key'] === 'string' && row['alert_key'] ? row['alert_key'] : 'ok',
	};
}

export async function markPendingSync(db: Queryable): Promise<void> {
	await db.query(
		`insert into blog_sync_state (id, pending_sync, pending_requested_at, updated_at)
		values (true, true, now(), now())
		on conflict (id) do update
			set pending_sync = true, pending_requested_at = now(), updated_at = now()`,
	);
}

export async function clearPendingSync(db: Queryable): Promise<void> {
	await db.query(
		`insert into blog_sync_state (id, pending_sync, updated_at)
		values (true, false, now())
		on conflict (id) do update
			set pending_sync = false, updated_at = now()`,
	);
}

export async function recordReconcileCompleted(db: Queryable): Promise<void> {
	await db.query(
		`insert into blog_sync_state (id, last_reconcile_at, updated_at)
		values (true, now(), now())
		on conflict (id) do update
			set last_reconcile_at = now(), updated_at = now()`,
	);
}

export async function recordViewsFlushCompleted(db: Queryable): Promise<void> {
	await db.query(
		`insert into blog_sync_state (id, last_views_flush_at, updated_at)
		values (true, now(), now())
		on conflict (id) do update
			set last_views_flush_at = now(), updated_at = now()`,
	);
}

export async function recordBlogAlert(db: Queryable, alertKey: string): Promise<void> {
	await db.query(
		`insert into blog_sync_state (id, alert_key, updated_at)
		values (true, $1, now())
		on conflict (id) do update
			set alert_key = excluded.alert_key, updated_at = now()`,
		[alertKey],
	);
}

export async function incrementViewDelta(db: Queryable, slug: string): Promise<void> {
	await db.query(
		`insert into blog_view_deltas (slug, pending_views, updated_at)
		values ($1, 1, now())
		on conflict (slug) do update
			set pending_views = blog_view_deltas.pending_views + 1, updated_at = now()`,
		[slug],
	);
}

export async function snapshotViewDeltas(db: Queryable): Promise<BlogViewDelta[]> {
	const { rows } = await db.query(
		'select slug, pending_views from blog_view_deltas where pending_views > 0 order by slug',
	);
	return rows.map((row) => ({
		slug: String(row['slug']),
		delta: Number(row['pending_views']),
	}));
}

export async function subtractFlushedViewDeltas(db: Queryable, items: readonly BlogViewDelta[]): Promise<void> {
	const valid = items.filter((item) => item.delta > 0);
	if (valid.length === 0) return;
	const slugs = valid.map((item) => item.slug);
	const deltas = valid.map((item) => item.delta);
	await db.query(
		`update blog_view_deltas as d
		set pending_views = greatest(d.pending_views - v.delta, 0), updated_at = now()
		from unnest($1::text[], $2::integer[]) as v(slug, delta)
		where d.slug = v.slug`,
		[slugs, deltas],
	);
}

export async function cleanupZeroViewDeltas(db: Queryable): Promise<number> {
	const { rows } = await db.query(
		"delete from blog_view_deltas where pending_views = 0 and updated_at < now() - interval '1 day' returning 1",
	);
	return rows.length;
}
