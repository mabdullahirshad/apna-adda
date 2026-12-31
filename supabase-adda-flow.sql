-- Apna Adda proper Adda flow (2026-12-23, CH approved demo v7)
-- Run in Supabase SQL Editor (project Apna Adda) AFTER supabase-online.sql,
-- supabase-profile.sql, supabase-photo.sql, supabase-fix.sql.
-- Safe to re-run. Room password sirf pgcrypto hash mein save hota hai, plain kabhi nahi.
-- password_hash client ko kabhi return nahi hota (sirf has_password boolean).

create extension if not exists pgcrypto with schema extensions;

-- Code ab ADDA-4821 jaisa bhi ho sakta hai, puranay 6-harf code bhi chalte rahenge.
-- Dost kitne: 2 se 8 tak har number (pehle sirf 2/4/6/8 tha).
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.rooms'::regclass and contype = 'c'
  loop
    execute format('alter table public.rooms drop constraint %I', c);
  end loop;
end $$;
alter table public.rooms
  add constraint rooms_code_check check (code ~ '^[A-Z0-9][A-Z0-9-]{3,11}$'),
  add constraint rooms_max_check check (max_players between 2 and 8),
  add constraint rooms_name_check check (char_length(name) between 1 and 40);

-- Invites: dost ko bulana. Direct table access band, sirf RPCs se.
create table if not exists public.room_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (room_id, to_id),
  check (from_id <> to_id)
);
create index if not exists room_invites_to_status_idx
  on public.room_invites(to_id, status, created_at desc);
alter table public.room_invites enable row level security;
revoke all on public.room_invites from anon, authenticated, public;

-- Snapshot: has_password boolean add, hash kabhi nahi.
create or replace function public.aa_room_snapshot(p_room uuid)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'room', (select jsonb_build_object('id',r.id,'code',r.code,'name',r.name,'host_id',r.host_id,
               'max_players',r.max_players,'has_password', r.password_hash is not null)
             from public.rooms r where r.id = p_room),
    'members', coalesce((select jsonb_agg(public.aa_public_profile(p) || jsonb_build_object(
        'host', m.is_host, 'mic_on', m.mic_on, 'speaker_on', m.speaker_on, 'joined_at', m.joined_at)
        order by m.joined_at)
      from public.room_members m join public.profiles p on p.id = m.profile_id
      where m.room_id = p_room), '[]'::jsonb))
$$;
revoke execute on function public.aa_room_snapshot(uuid) from public, anon, authenticated;

-- Adda banao: naam + optional password + client ka dikhaya hua code.
create or replace function public.aa_create_room_v2(
  p_id uuid, p_token text, p_name text, p_max int default 8,
  p_password text default null, p_code text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms; v_code text; v_me public.profiles; v_try int := 0;
begin
  v_me := public.aa_auth(p_id, p_token);
  v_code := upper(trim(coalesce(p_code, '')));
  if v_code = '' then
    loop
      v_code := 'ADDA-' || lpad((1000 + floor(random() * 9000))::int::text, 4, '0');
      exit when not exists (select 1 from public.rooms where code = v_code and ended_at is null);
    end loop;
  elsif v_code !~ '^[A-Z0-9][A-Z0-9-]{3,11}$' then
    raise exception 'code_invalid';
  elsif exists (select 1 from public.rooms where code = v_code and ended_at is null) then
    raise exception 'code_taken';
  end if;
  insert into public.rooms (code, name, host_id, max_players, password_hash)
  values (v_code,
          coalesce(nullif(trim(p_name), ''), v_me.name || ' ka Adda'),
          p_id,
          least(8, greatest(2, coalesce(p_max, 8))),
          case when nullif(trim(coalesce(p_password, '')), '') is null then null
               else crypt(p_password, gen_salt('bf')) end)
  returning * into v_room;
  insert into public.room_members (room_id, profile_id, is_host) values (v_room.id, p_id, true);
  insert into public.reels_state (room_id) values (v_room.id) on conflict do nothing;
  insert into public.youtube_state (room_id) values (v_room.id) on conflict do nothing;
  return public.aa_room_snapshot(v_room.id);
end $$;

-- Code se adda dekho (password popup dikhana hai ya seedha entry, ye batata hai).
create or replace function public.aa_room_by_code(p_id uuid, p_token text, p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms; v_host text; v_count int;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v_room from public.rooms
   where code = upper(trim(coalesce(p_code, ''))) and ended_at is null and is_open;
  if v_room.id is null then raise exception 'room_not_found'; end if;
  select name into v_host from public.profiles where id = v_room.host_id;
  select count(*) into v_count from public.room_members where room_id = v_room.id;
  return jsonb_build_object('id', v_room.id, 'code', v_room.code, 'name', v_room.name,
    'host_name', v_host, 'max_players', v_room.max_players, 'members', v_count,
    'has_password', v_room.password_hash is not null,
    'already_member', exists (select 1 from public.room_members
                               where room_id = v_room.id and profile_id = p_id));
end $$;

-- Code + password se join. Password wala adda: password lazmi aur sahi.
-- Jo pehle se andar hai wo bina password wapis aa sakta hai.
create or replace function public.aa_join_room_v2(
  p_id uuid, p_token text, p_code text, p_password text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms; v_count int; v_member boolean;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v_room from public.rooms
   where code = upper(trim(coalesce(p_code, ''))) and ended_at is null and is_open;
  if v_room.id is null then raise exception 'room_not_found'; end if;
  v_member := exists (select 1 from public.room_members
                       where room_id = v_room.id and profile_id = p_id);
  if v_room.password_hash is not null and not v_member then
    if nullif(coalesce(p_password, ''), '') is null then
      raise exception 'password_required';
    end if;
    if v_room.password_hash <> crypt(p_password, v_room.password_hash) then
      raise exception 'wrong_password';
    end if;
  end if;
  select count(*) into v_count from public.room_members where room_id = v_room.id;
  if v_count >= v_room.max_players and not v_member then
    raise exception 'room_full';
  end if;
  insert into public.room_members (room_id, profile_id, is_host)
  values (v_room.id, p_id, v_room.host_id = p_id)
  on conflict (room_id, profile_id) do update set is_host = excluded.is_host;
  insert into public.reels_state (room_id) values (v_room.id) on conflict do nothing;
  insert into public.youtube_state (room_id) values (v_room.id) on conflict do nothing;
  return public.aa_room_snapshot(v_room.id);
end $$;

-- Purana join bhi password walay adday ko bina password na ghusaye.
create or replace function public.aa_join_room(p_id uuid, p_token text, p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  return public.aa_join_room_v2(p_id, p_token, p_code, null);
end $$;

-- Dost ko invite bhejo: sirf adday ke andar wala, sirf accepted dost ko.
create or replace function public.aa_invite_friend(
  p_id uuid, p_token text, p_room uuid, p_friend uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_invite public.room_invites;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.rooms
                  where id = p_room and ended_at is null and is_open) then
    raise exception 'room_not_found';
  end if;
  if not exists (select 1 from public.room_members
                  where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  if p_friend = p_id then raise exception 'cannot_invite_self'; end if;
  if not exists (select 1 from public.friends
                  where profile_id = p_id and friend_id = p_friend and status = 'accepted') then
    raise exception 'not_friend';
  end if;
  if exists (select 1 from public.room_members
              where room_id = p_room and profile_id = p_friend) then
    raise exception 'already_in_room';
  end if;
  insert into public.room_invites (room_id, from_id, to_id, status)
  values (p_room, p_id, p_friend, 'pending')
  on conflict (room_id, to_id) do update
    set from_id = excluded.from_id, status = 'pending',
        created_at = now(), responded_at = null
  returning * into v_invite;
  return jsonb_build_object('id', v_invite.id, 'room_id', v_invite.room_id,
                            'to_id', v_invite.to_id, 'status', v_invite.status);
end $$;

-- Mere pending invites (Home popup ke liye). Offline dost online aaye to yehi milega.
create or replace function public.aa_my_invites(p_id uuid, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.aa_auth(p_id, p_token);
  return coalesce((
    select jsonb_agg(x order by x->>'created_at' desc) from (
      select jsonb_build_object(
        'id', i.id, 'created_at', i.created_at,
        'room_id', r.id, 'room_name', r.name, 'room_code', r.code,
        'max_players', r.max_players,
        'members', (select count(*) from public.room_members m where m.room_id = r.id),
        'from', public.aa_public_profile(fp)) as x
      from public.room_invites i
      join public.rooms r on r.id = i.room_id and r.ended_at is null and r.is_open
      join public.profiles fp on fp.id = i.from_id
      where i.to_id = p_id and i.status = 'pending'
        and i.created_at > now() - interval '7 days'
        and not exists (select 1 from public.room_members m
                         where m.room_id = r.id and m.profile_id = p_id)
      order by i.created_at desc limit 10
    ) s), '[]'::jsonb);
end $$;

-- Invite accept = seedha entry, password nahi mangna (host/dost ne bulaya hai).
-- Decline = band, dobara popup nahi.
create or replace function public.aa_respond_invite(
  p_id uuid, p_token text, p_invite uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_invite public.room_invites; v_room public.rooms; v_count int;
begin
  perform public.aa_auth(p_id, p_token);
  select * into v_invite from public.room_invites
   where id = p_invite and to_id = p_id and status = 'pending';
  if v_invite.id is null then raise exception 'invite_not_found'; end if;
  if not coalesce(p_accept, false) then
    update public.room_invites set status = 'declined', responded_at = now()
     where id = p_invite;
    return jsonb_build_object('declined', true);
  end if;
  select * into v_room from public.rooms
   where id = v_invite.room_id and ended_at is null and is_open;
  if v_room.id is null then
    update public.room_invites set status = 'declined', responded_at = now()
     where id = p_invite;
    raise exception 'room_not_found';
  end if;
  select count(*) into v_count from public.room_members where room_id = v_room.id;
  if v_count >= v_room.max_players
     and not exists (select 1 from public.room_members
                      where room_id = v_room.id and profile_id = p_id) then
    raise exception 'room_full';
  end if;
  insert into public.room_members (room_id, profile_id, is_host)
  values (v_room.id, p_id, v_room.host_id = p_id)
  on conflict (room_id, profile_id) do update set is_host = excluded.is_host;
  insert into public.reels_state (room_id) values (v_room.id) on conflict do nothing;
  insert into public.youtube_state (room_id) values (v_room.id) on conflict do nothing;
  update public.room_invites set status = 'accepted', responded_at = now()
   where id = p_invite;
  return public.aa_room_snapshot(v_room.id);
end $$;

grant execute on function
  public.aa_create_room_v2(uuid,text,text,int,text,text),
  public.aa_room_by_code(uuid,text,text),
  public.aa_join_room_v2(uuid,text,text,text),
  public.aa_join_room(uuid,text,text),
  public.aa_invite_friend(uuid,text,uuid,uuid),
  public.aa_my_invites(uuid,text),
  public.aa_respond_invite(uuid,text,uuid,boolean)
  to anon, authenticated;
