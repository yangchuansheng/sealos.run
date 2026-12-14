-- Vibe Game (/vibegame): listed games, votes, playtests, and sync alert state.
-- Safe to re-run: psql "$VIBEGAME_DATABASE_URL" -v ON_ERROR_STOP=1 -f db/vibegame.sql

create table if not exists vibegame_games (
	id text primary key,
	name text not null,
	subtitle text not null default '',
	summary text not null,
	url text not null,
	cover_url text not null,
	cover_token text not null,
	gallery jsonb not null default '[]',
	video_url text not null default '',
	video_token text not null default '',
	author text not null,
	author_role text not null default '',
	category text not null default '其他',
	tags jsonb not null default '[]',
	ai_tools jsonb not null default '[]',
	controls_hint text not null default '',
	controls jsonb not null default '[]',
	about_paragraphs jsonb not null default '[]',
	highlights jsonb not null default '[]',
	creator_note text not null default '',
	platforms jsonb not null default '[]',
	award_badge text not null default '',
	social_links jsonb not null default '[]',
	sort_weight integer not null default 0,
	embeddable boolean not null default true,
	embed_check_reason text not null default '',
	embed_checked_at timestamptz,
	listed_at timestamptz not null default now(),
	hidden_at timestamptz,
	updated_at timestamptz not null default now()
);

alter table vibegame_games add column if not exists subtitle text not null default '';
alter table vibegame_games add column if not exists gallery jsonb not null default '[]';
alter table vibegame_games add column if not exists video_url text not null default '';
alter table vibegame_games add column if not exists video_token text not null default '';
alter table vibegame_games add column if not exists author_role text not null default '';
alter table vibegame_games add column if not exists tags jsonb not null default '[]';
alter table vibegame_games add column if not exists controls jsonb not null default '[]';
alter table vibegame_games add column if not exists about_paragraphs jsonb not null default '[]';
alter table vibegame_games add column if not exists highlights jsonb not null default '[]';
alter table vibegame_games add column if not exists creator_note text not null default '';
alter table vibegame_games add column if not exists platforms jsonb not null default '[]';
alter table vibegame_games add column if not exists embeddable boolean not null default true;
alter table vibegame_games add column if not exists embed_check_reason text not null default '';
alter table vibegame_games add column if not exists embed_checked_at timestamptz;

create table if not exists vibegame_account_votes (
	account_uid uuid not null,
	game_id text not null references vibegame_games(id) on delete cascade,
	vote_date date not null,
	created_at timestamptz not null default now(),
	primary key (account_uid, game_id)
);
create index if not exists vibegame_account_votes_game_idx on vibegame_account_votes (game_id);
create index if not exists vibegame_account_votes_daily_idx on vibegame_account_votes (account_uid, vote_date);

create table if not exists vibegame_playtests (
	game_id text not null references vibegame_games(id) on delete cascade,
	visitor_hash text not null,
	play_day date not null,
	active_seconds integer not null check (active_seconds >= 60 and active_seconds <= 86400),
	created_at timestamptz not null default now(),
	primary key (game_id, visitor_hash, play_day)
);
create index if not exists vibegame_playtests_game_idx on vibegame_playtests (game_id);

create table if not exists vibegame_sync_state (
	id boolean primary key default true check (id),
	alert_key text not null default 'ok',
	last_synced_at timestamptz,
	updated_at timestamptz not null default now()
);
alter table vibegame_sync_state add column if not exists last_synced_at timestamptz;
alter table vibegame_sync_state add column if not exists catalog_key text not null default 'vibegame/catalog.json';
insert into vibegame_sync_state (id) values (true) on conflict (id) do nothing;
