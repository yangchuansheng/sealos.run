-- Tencent Ads (CN-only) download attribution & idempotent conversion outbox.
-- Safe to re-run: psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -f db/tencent-ads.sql
-- Pre-provisions P1 deep-conversion columns (installation_id, match_method, user_uid, first_opened_at, new_user_at).

create table if not exists ad_download_attributions (
	attribution_id text primary key,
	channel text not null default 'tencent',
	click_id text not null,
	click_id_type text not null,
	ad_account_id text not null,
	weixinadinfo text,
	wx_aid text,
	landing_url text not null,
	utm_source text,
	utm_medium text,
	utm_campaign text,
	utm_content text,
	utm_term text,
	visitor_id text,
	client_ip_hash text,
	os_family text,
	arch text,
	installation_id text,
	match_method text,
	user_uid text,
	downloaded_at timestamptz not null default clock_timestamp(),
	first_opened_at timestamptz,
	new_user_at timestamptz,
	expires_at timestamptz not null default (clock_timestamp() + interval '7 days')
);

create index if not exists ad_download_attributions_ip_os_idx
	on ad_download_attributions (client_ip_hash, os_family, downloaded_at desc)
	where installation_id is null;

create unique index if not exists ad_download_attributions_installation_uidx
	on ad_download_attributions (installation_id)
	where installation_id is not null;

create index if not exists ad_download_attributions_expires_idx
	on ad_download_attributions (expires_at);

create table if not exists ad_conversion_outbox (
	outer_action_id text primary key,
	attribution_id text not null references ad_download_attributions (attribution_id) on delete cascade,
	action_type text not null,
	status text not null default 'pending',
	attempts integer not null default 1,
	upstream_code integer,
	upstream_message text,
	created_at timestamptz not null default clock_timestamp(),
	sent_at timestamptz
);

create index if not exists ad_conversion_outbox_status_idx
	on ad_conversion_outbox (status, created_at);
