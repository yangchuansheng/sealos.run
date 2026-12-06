-- Platform-wide multi-replica primitives (shared rate limiting).
-- Safe to re-run: psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -f db/platform.sql

create table if not exists site_rate_limits (
	scope text not null,
	key_hash text not null,
	window_start bigint not null,
	count integer not null default 1,
	expires_at timestamptz not null,
	primary key (scope, key_hash, window_start)
);

create index if not exists site_rate_limits_expires_idx on site_rate_limits (expires_at);
