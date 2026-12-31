-- Apna Adda game sync — run AFTER supabase-schema.sql and supabase-online.sql
-- in the Supabase SQL Editor. Safe to re-run.
--
-- Model: one row per room in public.game_state holding a serializable JSON
-- snapshot of the current game (ludo / quiz / draw). Writes go only through
-- aa_set_game_state, which checks the session token (aa_auth), room
-- membership, and an optimistic version: the caller must pass the version it
-- last saw (0 when no row exists yet); a mismatch raises 'version_conflict'
-- so simultaneous moves cannot silently overwrite each other.
--
-- Honest limit: this is snapshot sync, NOT server-authoritative move
-- validation. The server checks who may write and that versions line up, but
-- it does not re-play Ludo/Quiz/Draw rules, so a modified client could write
-- an unfair snapshot for its own room. Fine for a friends-only adda; real
-- anti-cheat would need per-game move RPCs that validate each move.

alter table public.game_state add column if not exists updated_by uuid references public.profiles(id);

-- Clients read game_state directly (late join + realtime); writes stay RPC-only.
revoke all on public.game_state from anon, authenticated;
grant select on public.game_state to anon, authenticated;

drop policy if exists "game state readable" on public.game_state;
create policy "game state readable" on public.game_state for select using (true);

-- Make sure realtime broadcasts game_state changes (no-op if already added).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'game_state'
  ) then
    alter publication supabase_realtime add table public.game_state;
  end if;
end $$;

-- Write a game snapshot -------------------------------------------------------
create or replace function public.aa_set_game_state(
  p_id uuid, p_token text, p_room uuid, p_game text, p_state jsonb,
  p_turn_profile_id uuid, p_expected_version int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.game_state;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.room_members
                 where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  if p_game not in ('ludo', 'quiz', 'draw') then
    raise exception 'unknown_game';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'state_must_be_object';
  end if;
  if pg_column_size(p_state) > 262144 then
    raise exception 'state_too_large';
  end if;
  -- Turn owner, when set, must be a real member of this room (bots pass null).
  if p_turn_profile_id is not null and not exists (
    select 1 from public.room_members
    where room_id = p_room and profile_id = p_turn_profile_id) then
    raise exception 'turn_not_in_room';
  end if;

  select * into v from public.game_state where room_id = p_room for update;
  if v.room_id is null then
    if coalesce(p_expected_version, 0) <> 0 then
      raise exception 'version_conflict';
    end if;
    insert into public.game_state (room_id, game, state, turn_profile_id, version, updated_by, updated_at)
    values (p_room, p_game, p_state, p_turn_profile_id, 1, p_id, now())
    on conflict (room_id) do nothing
    returning * into v;
    if v.room_id is null then
      raise exception 'version_conflict';
    end if;
  else
    if p_expected_version is null or p_expected_version <> v.version then
      raise exception 'version_conflict';
    end if;
    update public.game_state
       set game = p_game, state = p_state, turn_profile_id = p_turn_profile_id,
           version = v.version + 1, updated_by = p_id, updated_at = now()
     where room_id = p_room
     returning * into v;
  end if;
  return to_jsonb(v);
end $$;

-- Read the room's current game snapshot (late join) ----------------------------
-- Returns the row whatever game it holds (or null); the client checks the
-- game name and always learns the current version for its next write.
create or replace function public.aa_get_game_state(p_id uuid, p_token text, p_room uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.game_state;
begin
  perform public.aa_auth(p_id, p_token);
  if not exists (select 1 from public.room_members
                 where room_id = p_room and profile_id = p_id) then
    raise exception 'not_in_room';
  end if;
  select * into v from public.game_state where room_id = p_room;
  if v.room_id is null then
    return null;
  end if;
  return to_jsonb(v);
end $$;

-- Execute grants ---------------------------------------------------------------
revoke execute on function
  public.aa_set_game_state(uuid, text, uuid, text, jsonb, uuid, int),
  public.aa_get_game_state(uuid, text, uuid)
  from public;
grant execute on function
  public.aa_set_game_state(uuid, text, uuid, text, jsonb, uuid, int),
  public.aa_get_game_state(uuid, text, uuid)
  to anon, authenticated;
