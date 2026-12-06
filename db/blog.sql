-- Feishu blog CMS multi-replica coordination state (no article content or images stored here).
-- Safe to re-run: psql -v ON_ERROR_STOP=1 "$BLOG_DATABASE_URL" -f db/blog.sql

-- Singleton state: webhook dirty flag, cross-replica schedule timestamps, global alert deduplication.
create table if not exists blog_sync_state (
	id boolean primary key default true check (id),
	pending_sync boolean not null default false,
	pending_requested_at timestamptz,
	last_reconcile_at timestamptz,
	last_views_flush_at timestamptz,
	alert_key text not null default 'ok',
	updated_at timestamptz not null default now()
);

-- Unflushed view count deltas aggregated atomically across all website replicas.
create table if not exists blog_view_deltas (
	slug text primary key,
	pending_views integer not null default 0 check (pending_views >= 0),
	updated_at timestamptz not null default now()
);
