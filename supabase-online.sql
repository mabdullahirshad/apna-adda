-- Apna Adda online layer — run AFTER supabase-schema.sql in Supabase SQL Editor.
-- Safe writes only through SECURITY DEFINER RPCs. PINs hashed with pgcrypto
-- crypt(); session tokens stored only as SHA-256 hashes. pin_hash/session_hash
-- are never returned to clients and column grants below block direct reads.

create extension if not exists pgcrypto with schema extensions;

alter table public.profiles add column if not exists session_hash text;
alter table public.profiles add column if not exists session_expires timestamptz;

-- Lock down direct table access ---------------------------------------------
revoke all on public.profiles, public.friends, public.rooms, public.room_members,
  public.messages, public.game_state, public.reels_state, public.youtube_state
  from anon, authenticated;
grant select (id, name, username, avatar, color, points, coins, wins, level, unlocked, last_seen, created_at)
  on public.profiles to anon, authenticated;
grant select (id, code, name, host_id, max_players, is_open, created_at, ended_at)
  on public.rooms to anon, authenticated;
grant select on public.friends, public.room_members, public.messages,
  public.game_state, public.reels_state, public.youtube_state to anon, authenticated;
grant select on public.leaderboard to anon, authenticated;

drop policy if exists "friends readable" on public.friends;
create policy "friends readable" on public.friends for select using (true);

-- Helpers --------------------------------------------------------------------
create or replace function public.aa_public_profile(p public.profiles)
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'username', p.username, 'avatar', p.avatar,
    'color', p.color, 'points', p.points, 'coins', p.coins, 'wins', p.wins,
    'level', p.level, 'unlocked', p.unlocked, 'last_seen', p.last_seen)
$$;

create or replace function public.aa_new_session(p_id uuid)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare v_token text := gen_random_uuid()::text || gen_random_uuid()::text;
begin
  update public.profiles
     set session_hash = encode(digest(v_token, 'sha256'), 'hex'),
         session_expires = now() + interval '90 days',
         last_seen = now()
   where id = p_id;
  return v_token;
end $$;

create or replace function public.aa_auth(p_id uuid, p_token text)
returns public.profiles language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  select * into v from public.profiles where id = p_id;
  if v.id is null or p_token is null or v.session_hash is null
     or v.session_hash <> encode(digest(p_token, 'sha256'), 'hex')
     or v.session_expires < now() then
    raise exception 'session_expired';
  end if;
  update public.profiles set last_seen = now() where id = p_id;
  return v;
end $$;

-- Accounts -------------------------------------------------------------------
create or replace function public.aa_username_available(p_username text)
returns boolean language sql security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where username = lower(trim(p_username)))
$$;

create or replace function public.aa_signup(p_name text, p_username text, p_pin text, p_avatar int, p_color text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_token text;
begin
  if p_pin !~ '^[0-9]{4}$' then raise exception 'pin_4_digits'; end if;
  if lower(trim(p_username)) !~ '^[a-z0-9._]{3,20}$' then raise exception 'username_invalid'; end if;
  insert into public.profiles (name, username, pin_hash, avatar, color)
  values (trim(p_name), lower(trim(p_username)), crypt(p_pin, gen_salt('bf')), coalesce(p_avatar,0), coalesce(p_color,'#7B4DFF'))
  returning * into v;
  v_token := public.aa_new_session(v.id);
  select * into v from public.profiles where id = v.id;
  return jsonb_build_object('profile', public.aa_public_profile(v), 'token', v_token);
exception when unique_violation then raise exception 'username_taken';
end $$;

create or replace function public.aa_login(p_username text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_token text;
begin
  select * into v from public.profiles where username = lower(trim(p_username));
  if v.id is null or v.pin_hash <> crypt(p_pin, v.pin_hash) then
    raise exception 'wrong_username_or_pin';
  end if;
  v_token := public.aa_new_session(v.id);
  select * into v from public.profiles where id = v.id;
  return jsonb_build_object('profile', public.aa_public_profile(v), 'token', v_token);
end $$;

create or replace function public.aa_guest(p_name text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_token text; v_user text;
begin
  loop
    v_user := 'mehman_' || substr(replace(gen_random_uuid()::text,'-',''),1,8);
    exit when not exists (select 1 from public.profiles where username = v_user);
  end loop;
  insert into public.profiles (name, username, pin_hash, avatar, color, coins)
  values (trim(p_name), v_user, crypt(gen_random_uuid()::text, gen_salt('bf')), 0, '#FF4D8D', 0)
  returning * into v;
  v_token := public.aa_new_session(v.id);
  select * into v from public.profiles where id = v.id;
  return jsonb_build_object('profile', public.aa_public_profile(v), 'token', v_token);
end $$;

create or replace function public.aa_touch(p_id uuid, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  v := public.aa_auth(p_id, p_token);
  select * into v from public.profiles where id = p_id;
  return public.aa_public_profile(v);
end $$;

create or replace function public.aa_award(p_id uuid, p_token text, p_points int, p_coins int, p_win boolean default false)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  perform public.aa_auth(p_id, p_token);
  update public.profiles set
    points = greatest(0, points + least(greatest(p_points,-100),500)),
    coins  = greatest(0, coins + least(greatest(p_coins,-100),200)),
    wins   = wins + case when p_win then 1 else 0 end,
    level  = greatest(1, 1 + (greatest(0, points + least(greatest(p_points,-100),500)) / 500))
  where id = p_id returning * into v;
  return public.aa_public_profile(v);
end $$;

create or replace function public.aa_buy_avatar(p_id uuid, p_token text, p_item text, p_price int, p_avatar int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  v := public.aa_auth(p_id, p_token);
  if v.unlocked @> to_jsonb(p_item) then
    update public.profiles set avatar = p_avatar where id = p_id returning * into v;
  elsif v.coins < p_price then raise exception 'not_enough_coins';
  else
    update public.profiles set coins = coins - p_price, avatar = p_avatar,
      unlocked = unlocked || to_jsonb(p_item)
    where id = p_id returning * into v;
  end if;
  return public.aa_public_profile(v);
end $$;

-- Friends --------------------------------------------------------------------
create or replace function public.aa_add_friend(p_id uuid, p_token text, p_username text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_friend public.profiles; v_status text;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v_friend from public.profiles where username = lower(trim(p_username));
  if v_friend.id is null then raise exception 'friend_not_found'; end if;
  if v_friend.id = p_id then raise exception 'cannot_add_self'; end if;
  if exists (select 1 from public.friends where profile_id = v_friend.id and friend_id = p_id and status = 'pending') then
    insert into public.friends values (p_id, v_friend.id, 'accepted'), (v_friend.id, p_id, 'accepted')
    on conflict (profile_id, friend_id) do update set status = 'accepted';
    v_status := 'accepted';
  else
    insert into public.friends values (p_id, v_friend.id, 'pending')
    on conflict (profile_id, friend_id) do nothing;
    select status into v_status from public.friends where profile_id = p_id and friend_id = v_friend.id;
  end if;
  return jsonb_build_object('status', v_status, 'friend', public.aa_public_profile(v_friend));
end $$;

create or replace function public.aa_friends(p_id uuid, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v jsonb;
begin
  perform public.aa_auth(p_id, p_token);
  select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb) into v from (
    select public.aa_public_profile(p) || jsonb_build_object(
      'status', f.status, 'direction', 'outgoing',
      'online', p.last_seen > now() - interval '2 minutes') as x
    from public.friends f join public.profiles p on p.id = f.friend_id
    where f.profile_id = p_id
    union all
    select public.aa_public_profile(p) || jsonb_build_object(
      'status', f.status, 'direction', 'incoming',
      'online', p.last_seen > now() - interval '2 minutes')
    from public.friends f join public.profiles p on p.id = f.profile_id
    where f.friend_id = p_id and f.status = 'pending'
      and not exists (select 1 from public.friends f2 where f2.profile_id = p_id and f2.friend_id = p.id)
  ) s;
  return v;
end $$;

-- Rooms ----------------------------------------------------------------------
create or replace function public.aa_room_snapshot(p_room uuid)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'room', (select jsonb_build_object('id',r.id,'code',r.code,'name',r.name,'host_id',r.host_id,'max_players',r.max_players)
             from public.rooms r where r.id = p_room),
    'members', coalesce((select jsonb_agg(public.aa_public_profile(p) || jsonb_build_object(
        'host', m.is_host, 'mic_on', m.mic_on, 'speaker_on', m.speaker_on, 'joined_at', m.joined_at)
        order by m.joined_at)
      from public.room_members m join public.profiles p on p.id = m.profile_id
      where m.room_id = p_room), '[]'::jsonb))
$$;

create or replace function public.aa_create_room(p_id uuid, p_token text, p_name text, p_max int default 8)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms; v_code text; v_me public.profiles;
begin
  v_me := public.aa_auth(p_id, p_token);
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    exit when not exists (select 1 from public.rooms where code = v_code and ended_at is null);
  end loop;
  insert into public.rooms (code, name, host_id, max_players)
  values (v_code, coalesce(nullif(trim(p_name),''), v_me.name || ' ka Adda'), p_id,
          case when p_max in (2,4,6,8) then p_max else 8 end)
  returning * into v_room;
  insert into public.room_members (room_id, profile_id, is_host) values (v_room.id, p_id, true);
  insert into public.reels_state (room_id) values (v_room.id) on conflict do nothing;
  insert into public.youtube_state (room_id) values (v_room.id) on conflict do nothing;
  return public.aa_room_snapshot(v_room.id);
end $$;

create or replace function public.aa_join_room(p_id uuid, p_token text, p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms; v_count int;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v_room from public.rooms
   where code = upper(trim(p_code)) and ended_at is null and is_open;
  if v_room.id is null then raise exception 'room_not_found'; end if;
  select count(*) into v_count from public.room_members where room_id = v_room.id;
  if v_count >= v_room.max_players
     and not exists (select 1 from public.room_members where room_id = v_room.id and profile_id = p_id) then
    raise exception 'room_full';
  end if;
  insert into public.room_members (room_id, profile_id, is_host)
  values (v_room.id, p_id, v_room.host_id = p_id)
  on conflict (room_id, profile_id) do update set is_host = excluded.is_host;
  insert into public.reels_state (room_id) values (v_room.id) on conflict do nothing;
  insert into public.youtube_state (room_id) values (v_room.id) on conflict do nothing;
  return public.aa_room_snapshot(v_room.id);
end $$;

create or replace function public.aa_leave_room(p_id uuid, p_token text, p_room uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.aa_auth(p_id, p_token);
  delete from public.room_members where room_id = p_room and profile_id = p_id;
  if not exists (select 1 from public.room_members where room_id = p_room) then
    delete from public.messages where room_id = p_room;
    update public.rooms set ended_at = now(), is_open = false where id = p_room;
  end if;
end $$;

create or replace function public.aa_live_rooms()
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id',r.id,'code',r.code,'name',r.name,'max_players',r.max_players,
      'created_at',r.created_at,'members',(select count(*) from public.room_members m where m.room_id=r.id)) as x
    from public.rooms r where r.ended_at is null and r.is_open
    order by r.created_at desc limit 20) s
$$;

create or replace function public.aa_set_member_state(p_id uuid, p_token text, p_room uuid, p_mic boolean, p_speaker boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.aa_auth(p_id, p_token);
  update public.room_members set mic_on = p_mic, speaker_on = p_speaker
   where room_id = p_room and profile_id = p_id;
end $$;

-- Chat -----------------------------------------------------------------------
create or replace function public.aa_send_message(p_id uuid, p_token text, p_room uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.messages;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.room_members where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  insert into public.messages (room_id, profile_id, body)
  values (p_room, p_id, left(trim(p_body), 500)) returning * into v;
  return to_jsonb(v);
end $$;

-- Reels / YouTube sync ---------------------------------------------------------
create or replace function public.aa_set_reels_state(p_id uuid, p_token text, p_room uuid,
  p_category text, p_item_id text, p_item_url text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.reels_state;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.room_members where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  insert into public.reels_state (room_id, category, item_id, item_url, started_at, paused_at_seconds, updated_by, updated_at)
  values (p_room, coalesce(p_category,'Mix'), p_item_id, p_item_url, now(), null, p_id, now())
  on conflict (room_id) do update set category = excluded.category, item_id = excluded.item_id,
    item_url = excluded.item_url, started_at = now(), paused_at_seconds = null,
    updated_by = p_id, updated_at = now()
  returning * into v;
  return to_jsonb(v);
end $$;

create or replace function public.aa_set_youtube_state(p_id uuid, p_token text, p_room uuid,
  p_video_id text, p_paused_seconds numeric, p_queue jsonb, p_votes jsonb, p_skip_votes jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.youtube_state;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.room_members where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  insert into public.youtube_state (room_id, video_id, started_at, paused_at_seconds, queue, votes, skip_votes, updated_by, updated_at)
  values (p_room, p_video_id,
          case when p_paused_seconds is null then now() else null end,
          p_paused_seconds, coalesce(p_queue,'[]'::jsonb), coalesce(p_votes,'{}'::jsonb),
          coalesce(p_skip_votes,'[]'::jsonb), p_id, now())
  on conflict (room_id) do update set video_id = excluded.video_id,
    started_at = excluded.started_at, paused_at_seconds = excluded.paused_at_seconds,
    queue = excluded.queue, votes = excluded.votes, skip_votes = excluded.skip_votes,
    updated_by = p_id, updated_at = now()
  returning * into v;
  return to_jsonb(v);
end $$;

-- Execute grants (helpers stay private) ---------------------------------------
revoke execute on function public.aa_public_profile(public.profiles),
  public.aa_new_session(uuid), public.aa_auth(uuid,text), public.aa_room_snapshot(uuid)
  from public, anon, authenticated;
grant execute on function
  public.aa_username_available(text),
  public.aa_signup(text,text,text,int,text),
  public.aa_login(text,text),
  public.aa_guest(text),
  public.aa_touch(uuid,text),
  public.aa_award(uuid,text,int,int,boolean),
  public.aa_buy_avatar(uuid,text,text,int,int),
  public.aa_add_friend(uuid,text,text),
  public.aa_friends(uuid,text),
  public.aa_create_room(uuid,text,text,int),
  public.aa_join_room(uuid,text,text),
  public.aa_leave_room(uuid,text,uuid),
  public.aa_live_rooms(),
  public.aa_set_member_state(uuid,text,uuid,boolean,boolean),
  public.aa_send_message(uuid,text,uuid,text),
  public.aa_set_reels_state(uuid,text,uuid,text,text,text),
  public.aa_set_youtube_state(uuid,text,uuid,text,numeric,jsonb,jsonb,jsonb)
  to anon, authenticated;
