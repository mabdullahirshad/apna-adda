-- Apna Adda v1.0.9: Gender (Larka/Larki) + Room Activity Sync.
-- Run in Supabase SQL Editor (project Apna Adda) AFTER supabase-online.sql,
-- supabase-photo.sql, supabase-adda-flow.sql, supabase-shop-sync.sql.
-- Safe to re-run. Purane account crash nahi honge: gender null = 'bhai'
-- greeting default, Mera Card se kabhi bhi set kar sakte hain.

-- 1) Gender ------------------------------------------------------------------
alter table public.profiles add column if not exists gender text;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass and conname = 'profiles_gender_check'
  ) then
    alter table public.profiles
      add constraint profiles_gender_check
      check (gender is null or gender in ('larka', 'larki'));
  end if;
end $$;
grant select (gender) on public.profiles to anon, authenticated;

-- Public profile mein gender + photo dono (photo wala hissa barqarar).
create or replace function public.aa_public_profile(p public.profiles)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'username', p.username,
    'avatar', p.avatar, 'color', p.color, 'points', p.points, 'coins', p.coins,
    'wins', p.wins, 'level', p.level, 'unlocked', p.unlocked, 'photo', p.photo,
    'gender', p.gender, 'last_seen', p.last_seen)
$$;

-- Signup gender ke sath (nayi app yehi bulati hai). Sirf 6 open avatar
-- (0-5) aur 6 open rang server par bhi enforce hain, locked/shop walay
-- signup par nahi mil sakte.
create or replace function public.aa_signup(
  p_name text, p_username text, p_pin text, p_avatar int, p_color text,
  p_gender text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_token text; v_avatar int; v_color text;
begin
  if p_pin !~ '^[0-9]{4}$' then raise exception 'pin_4_digits'; end if;
  if lower(trim(p_username)) !~ '^[a-z0-9._]{3,20}$' then raise exception 'username_invalid'; end if;
  if trim(coalesce(p_name, '')) = '' then raise exception 'name_required'; end if;
  if lower(trim(coalesce(p_gender, ''))) not in ('larka', 'larki') then
    raise exception 'gender_required';
  end if;
  v_avatar := case when coalesce(p_avatar, 0) between 0 and 5 then p_avatar else 0 end;
  v_color := case upper(trim(coalesce(p_color, '')))
    when '#7B4DFF' then '#7B4DFF' when '#FF4D8D' then '#FF4D8D'
    when '#5EC8FF' then '#5EC8FF' when '#35C759' then '#35C759'
    when '#FF9500' then '#FF9500' when '#E53935' then '#E53935'
    else '#7B4DFF' end;
  insert into public.profiles (name, username, pin_hash, avatar, color, gender)
  values (trim(p_name), lower(trim(p_username)), crypt(p_pin, gen_salt('bf')),
          v_avatar, v_color, lower(trim(p_gender)))
  returning * into v;
  v_token := public.aa_new_session(v.id);
  select * into v from public.profiles where id = v.id;
  return jsonb_build_object('profile', public.aa_public_profile(v), 'token', v_token);
exception when unique_violation then raise exception 'username_taken';
end $$;

-- Purane users Mera Card se gender set/badlein.
create or replace function public.aa_set_gender(p_id uuid, p_token text, p_gender text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  perform public.aa_auth(p_id, p_token);
  if lower(trim(coalesce(p_gender, ''))) not in ('larka', 'larki') then
    raise exception 'gender_required';
  end if;
  update public.profiles set gender = lower(trim(p_gender))
   where id = p_id returning * into v;
  return public.aa_public_profile(v);
end $$;

grant execute on function
  public.aa_signup(text, text, text, int, text, text),
  public.aa_set_gender(uuid, text, text)
  to anon, authenticated;

-- 2) Room activity sync -------------------------------------------------------
-- Reels/YouTube jo member chalaye, sab ki screen wahi jaye. Games browse
-- personal hai; specific game ke liye neeche request/lobby flow hai.
-- activity_seq har change par barhta hai: purani/stale activity par
-- zabardasti navigate nahi hota, echo bhi seq se ruk jata hai.
alter table public.rooms add column if not exists activity text not null default 'adda';
alter table public.rooms add column if not exists activity_seq bigint not null default 0;
alter table public.rooms add column if not exists activity_by uuid references public.profiles(id) on delete set null;
alter table public.rooms add column if not exists activity_at timestamptz;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.rooms'::regclass and conname = 'rooms_activity_check'
  ) then
    alter table public.rooms
      add constraint rooms_activity_check
      check (activity in ('adda', 'games', 'reels', 'youtube', 'quiz', 'draw', 'ludo'));
  end if;
end $$;
grant select (activity, activity_seq, activity_by, activity_at)
  on public.rooms to anon, authenticated;

create or replace function public.aa_set_room_activity(
  p_id uuid, p_token text, p_room uuid, p_activity text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms;
begin
  perform public.aa_auth(p_id, p_token);
  if p_activity not in ('adda', 'games', 'reels', 'youtube', 'quiz', 'draw', 'ludo') then
    raise exception 'invalid_activity';
  end if;
  if not exists (select 1 from public.room_members
                  where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  update public.rooms
     set activity = p_activity,
         activity_seq = activity_seq + 1,
         activity_by = p_id,
         activity_at = now()
   where id = p_room and ended_at is null and is_open
   returning * into v_room;
  if v_room.id is null then raise exception 'room_not_found'; end if;
  return jsonb_build_object('activity', v_room.activity,
    'seq', v_room.activity_seq, 'by', v_room.activity_by,
    'at', v_room.activity_at);
end $$;

create or replace function public.aa_get_room_activity(
  p_id uuid, p_token text, p_room uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.room_members
                  where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  select * into v_room from public.rooms
   where id = p_room and ended_at is null and is_open;
  if v_room.id is null then raise exception 'room_not_found'; end if;
  return jsonb_build_object('activity', v_room.activity,
    'seq', v_room.activity_seq, 'by', v_room.activity_by,
    'at', v_room.activity_at);
end $$;

grant execute on function
  public.aa_set_room_activity(uuid, text, uuid, text),
  public.aa_get_room_activity(uuid, text, uuid)
  to anon, authenticated;

-- Realtime: rooms row change foran sab ko mile (polling fallback app mein hai).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end $$;

-- 3) Game request -> waiting lobby -> countdown start -------------------------
-- Games list browse karna personal hai (activity sync mein games nahi).
-- Specific game (Quiz/Draw/Ludo) setup ke baad request jati hai: baqi sab
-- ko popup, jo accept kare waiting lobby mein, decline wala bahir. Koi bhi
-- accepted player Start dabaye to server start_at = now()+3.5s set hota
-- hai, sab 3-2-1 ke baad ek hi time par game mein jate hain — pehle ja kar
-- zyada time / cheating wala head-start nahi. Reels/YouTube activity sync
-- pehle jaisa direct follow hai, sirf game par ye request flow hai.
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  game text not null check (game in ('quiz', 'draw', 'ludo')),
  setup jsonb not null default '{}'::jsonb,
  status text not null default 'waiting'
    check (status in ('waiting', 'started', 'cancelled', 'expired')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  started_by uuid references public.profiles(id) on delete set null,
  start_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes')
);
create index if not exists game_sessions_room_created_idx
  on public.game_sessions(room_id, created_at desc);

create table if not exists public.game_session_players (
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'invited'
    check (status in ('invited', 'accepted', 'declined')),
  responded_at timestamptz,
  primary key (session_id, profile_id)
);

alter table public.game_sessions enable row level security;
alter table public.game_session_players enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                  where schemaname = 'public' and tablename = 'game_sessions'
                    and policyname = 'game_sessions_select') then
    create policy game_sessions_select on public.game_sessions
      for select to anon, authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies
                  where schemaname = 'public' and tablename = 'game_session_players'
                    and policyname = 'game_session_players_select') then
    create policy game_session_players_select on public.game_session_players
      for select to anon, authenticated using (true);
  end if;
end $$;
grant select on public.game_sessions, public.game_session_players
  to anon, authenticated;

-- Session ka poora haal ek json mein: setup, status, start_at, server time
-- (countdown sab phones par ek jaisa), aur har participant ki live status.
create or replace function public.aa_game_session_json(p_session uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', s.id, 'room_id', s.room_id, 'game', s.game, 'setup', s.setup,
    'status', s.status, 'created_by', s.created_by,
    'started_by', s.started_by, 'start_at', s.start_at,
    'created_at', s.created_at, 'expires_at', s.expires_at,
    'server_now', now(),
    'participants', coalesce((
      select jsonb_agg(
               public.aa_public_profile(p)
               || jsonb_build_object('session_status', sp.status,
                                     'host', p.id = s.created_by)
               order by (p.id = s.created_by) desc, sp.responded_at nulls last, p.name)
        from public.game_session_players sp
        join public.profiles p on p.id = sp.profile_id
       where sp.session_id = s.id), '[]'::jsonb))
    from public.game_sessions s
   where s.id = p_session
$$;

-- Request bhejo: room ke sab members ko invite, bhejne wala khud lobby mein
-- pehle (accepted). Purani waiting request is room mein cancel ho jati hai
-- taake do popup ek sath na aayen.
create or replace function public.aa_create_game_session(
  p_id uuid, p_token text, p_room uuid, p_game text, p_setup jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_session uuid;
begin
  perform public.aa_auth(p_id, p_token);
  if p_game not in ('quiz', 'draw', 'ludo') then raise exception 'unknown_game'; end if;
  if not exists (select 1 from public.room_members
                  where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  if not exists (select 1 from public.rooms
                  where id = p_room and ended_at is null and is_open) then
    raise exception 'room_not_found';
  end if;
  update public.game_sessions
     set status = case when expires_at < now() then 'expired' else 'cancelled' end
   where room_id = p_room and status = 'waiting';
  insert into public.game_sessions (room_id, game, setup, created_by)
  values (p_room, p_game, coalesce(p_setup, '{}'::jsonb), p_id)
  returning id into v_session;
  insert into public.game_session_players (session_id, profile_id, status, responded_at)
  select v_session, rm.profile_id,
         case when rm.profile_id = p_id then 'accepted' else 'invited' end,
         case when rm.profile_id = p_id then now() else null end
    from public.room_members rm
   where rm.room_id = p_room;
  return public.aa_game_session_json(v_session);
end $$;

-- Accept / decline. Sirf waiting session mein, expire hone se pehle.
-- Late accept bhi chalega jab tak game start na ho.
create or replace function public.aa_respond_game_session(
  p_id uuid, p_token text, p_session uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.game_sessions;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v from public.game_sessions where id = p_session for update;
  if v.id is null then raise exception 'game_session_not_found'; end if;
  if v.status <> 'waiting' or v.expires_at < now() then
    raise exception 'game_session_expired';
  end if;
  -- Room mein baad mein aane wala dost bhi accept kar sakta hai.
  if not exists (select 1 from public.game_session_players
                  where session_id = p_session and profile_id = p_id) then
    if not exists (select 1 from public.room_members
                    where room_id = v.room_id and profile_id = p_id) then
      raise exception 'not_in_room';
    end if;
    insert into public.game_session_players (session_id, profile_id)
    values (p_session, p_id);
  end if;
  update public.game_session_players
     set status = case when p_accept then 'accepted' else 'declined' end,
         responded_at = now()
   where session_id = p_session and profile_id = p_id;
  return public.aa_game_session_json(p_session);
end $$;

-- Koi bhi accepted player Start daba sakta hai. Kam az kam 2 accepted
-- lazmi. start_at server time se +3.5 second: 3-2-1 countdown ke baad sab
-- ek sath game mein. Dobara Start dabaye to wohi start_at wapis (idempotent).
create or replace function public.aa_start_game_session(
  p_id uuid, p_token text, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.game_sessions; v_accepted int;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v from public.game_sessions where id = p_session for update;
  if v.id is null then raise exception 'game_session_not_found'; end if;
  if v.status = 'started' then return public.aa_game_session_json(p_session); end if;
  if v.status <> 'waiting' or v.expires_at < now() then
    raise exception 'game_session_expired';
  end if;
  if not exists (select 1 from public.game_session_players
                  where session_id = p_session and profile_id = p_id
                    and status = 'accepted') then
    raise exception 'not_in_game_lobby';
  end if;
  select count(*) into v_accepted from public.game_session_players
   where session_id = p_session and status = 'accepted';
  if v_accepted < 2 then raise exception 'need_two_players'; end if;
  update public.game_sessions
     set status = 'started', started_by = p_id,
         start_at = now() + interval '3.5 seconds'
   where id = p_session;
  return public.aa_game_session_json(p_session);
end $$;

-- Request bhejne wala waiting lobby band kar sakta hai.
create or replace function public.aa_cancel_game_session(
  p_id uuid, p_token text, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.game_sessions;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v from public.game_sessions where id = p_session for update;
  if v.id is null then raise exception 'game_session_not_found'; end if;
  if v.created_by <> p_id then raise exception 'not_game_host'; end if;
  if v.status = 'waiting' then
    update public.game_sessions set status = 'cancelled' where id = p_session;
  end if;
  return public.aa_game_session_json(p_session);
end $$;

-- Room ki sab se taza session jo mujhe dikhni chahiye: waiting (popup/lobby)
-- ya abhi-abhi started (countdown). Decline/invited walon ko started ke baad
-- popup nahi milega — app status dekh kar popup band kar deti hai.
create or replace function public.aa_latest_game_session(
  p_id uuid, p_token text, p_room uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.room_members
                  where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  update public.game_sessions set status = 'expired'
   where room_id = p_room and status = 'waiting' and expires_at < now();
  select s.id into v_id
    from public.game_sessions s
   where s.room_id = p_room
     and ((s.status = 'waiting' and s.expires_at > now())
          or (s.status = 'started' and s.start_at > now() - interval '10 minutes'))
   order by s.created_at desc
   limit 1;
  if v_id is null then return null; end if;
  return public.aa_game_session_json(v_id);
end $$;

revoke execute on function public.aa_game_session_json(uuid) from public, anon, authenticated;
grant execute on function
  public.aa_create_game_session(uuid, text, uuid, text, jsonb),
  public.aa_respond_game_session(uuid, text, uuid, boolean),
  public.aa_start_game_session(uuid, text, uuid),
  public.aa_cancel_game_session(uuid, text, uuid),
  public.aa_latest_game_session(uuid, text, uuid)
  to anon, authenticated;

-- Realtime: session/participant change foran sab ko (polling fallback app mein).
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public'
                    and tablename = 'game_sessions') then
    alter publication supabase_realtime add table public.game_sessions;
  end if;
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public'
                    and tablename = 'game_session_players') then
    alter publication supabase_realtime add table public.game_session_players;
  end if;
end $$;
