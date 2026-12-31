-- Apna Adda backend schema (Supabase / Postgres)
-- Run this in the Supabase SQL editor once the free project exists.
-- The browser uses only the anon/publishable key. Row Level Security MUST stay on.
-- PINs are never stored in plain text: store a salted hash produced by an Edge Function,
-- or migrate accounts to Supabase Auth. The pin_hash column below is for that hash only.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 24),
  username text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  pin_hash text not null,
  avatar int not null default 0,
  color text not null default '#7c3aed',
  points int not null default 0,
  coins int not null default 50,
  wins int not null default 0,
  level int not null default 1,
  unlocked jsonb not null default '[]'::jsonb,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.friends (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'accepted' check (status in ('pending','accepted','blocked')),
  created_at timestamptz not null default now(),
  primary key (profile_id, friend_id),
  check (profile_id <> friend_id)
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{4,6}$'),
  name text not null,
  host_id uuid not null references public.profiles(id) on delete cascade,
  max_players int not null default 8 check (max_players in (2,4,6,8)),
  password_hash text,
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  is_host boolean not null default false,
  mic_on boolean not null default true,
  speaker_on boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key (room_id, profile_id)
);

-- Room chat is deleted when the room ends (CH decision): delete rows for the room
-- in the same transaction that sets rooms.ended_at.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists messages_room_created_idx on public.messages(room_id, created_at);

-- Authoritative game state. Clients send moves; an Edge Function validates the move,
-- updates this row, and Realtime broadcasts it so every screen shows the same game.
create table if not exists public.game_state (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  game text not null,
  state jsonb not null default '{}'::jsonb,
  turn_profile_id uuid references public.profiles(id),
  version int not null default 1,
  updated_at timestamptz not null default now()
);

-- Same reel for the whole room: current item + when it started + pause position.
create table if not exists public.reels_state (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  category text not null default 'Mix',
  item_id text,
  item_url text,
  started_at timestamptz,
  paused_at_seconds numeric,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.youtube_state (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  video_id text,
  started_at timestamptz,
  paused_at_seconds numeric,
  queue jsonb not null default '[]'::jsonb,
  votes jsonb not null default '{}'::jsonb,
  skip_votes jsonb not null default '[]'::jsonb,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create or replace view public.leaderboard as
  select id, name, username, avatar, color, points, coins, wins, level
  from public.profiles
  order by points desc;

-- Row Level Security -------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.friends enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;
alter table public.game_state enable row level security;
alter table public.reels_state enable row level security;
alter table public.youtube_state enable row level security;

-- Public profile cards (name/avatar/points) are readable; pin_hash must never be
-- selected by the client. Prefer a public_profiles view without pin_hash in production.
create policy "profiles readable" on public.profiles for select using (true);
create policy "rooms readable" on public.rooms for select using (true);
create policy "members readable" on public.room_members for select using (true);
create policy "messages readable by room" on public.messages for select using (true);
create policy "game state readable" on public.game_state for select using (true);
create policy "reels state readable" on public.reels_state for select using (true);
create policy "youtube state readable" on public.youtube_state for select using (true);

-- Writes should go through Edge Functions (service role) that validate identity,
-- PIN, room membership and game moves. Do not add broad insert/update policies
-- for the anon role; that would let anyone forge scores or move other tokens.

-- Realtime: enable replication for these tables in the Supabase dashboard
-- (Database -> Replication), or run:
-- alter publication supabase_realtime add table public.messages, public.game_state,
--   public.reels_state, public.youtube_state, public.room_members;
