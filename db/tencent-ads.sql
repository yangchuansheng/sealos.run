-- Tencent Ads (CN-only) P0 idempotent download conversion outbox.
-- Safe to re-run: psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -f db/tencent-ads.sql

create table if not exists ad_conversion_outbox (
	outer_action_id text primary key,
	click_id text not null,
	click_id_type text not null,
	action_type text not null,
	landing_url text not null,
	download_url text not null,
	action_time bigint not null,
	status text not null default 'pending',
	attempts integer not null default 1,
	upstream_code integer,
	upstream_message text,
	created_at timestamptz not null default clock_timestamp(),
	updated_at timestamptz not null default clock_timestamp(),
	sent_at timestamptz
);

create index if not exists ad_conversion_outbox_status_idx
	on ad_conversion_outbox (status, updated_at);

create table if not exists tencent_ads_oauth_tokens (
	account_id text primary key,
	access_token text not null,
	refresh_token text not null,
	access_token_expires_at timestamptz not null,
	refresh_token_expires_at timestamptz not null,
	refresh_lock_owner text,
	refresh_lock_until timestamptz,
	last_refreshed_at timestamptz,
	last_error text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
