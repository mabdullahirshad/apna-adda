-- Apna Adda gallery profile photo (coins se unlock, app mein 500 coins).
-- Run in Supabase SQL Editor (project Apna Adda). Safe to re-run.
alter table public.profiles add column if not exists photo text;
create or replace function public.aa_public_profile(p public.profiles)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'username', p.username,
    'avatar', p.avatar, 'color', p.color, 'points', p.points, 'coins', p.coins,
    'wins', p.wins, 'level', p.level, 'unlocked', p.unlocked, 'photo', p.photo,
    'last_seen', p.last_seen)
$$;
create or replace function public.aa_set_photo(p_id uuid, p_token text, p_photo text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  v := public.aa_auth(p_id, p_token);
  if not (v.unlocked @> to_jsonb('gallery-photo'::text)) then raise exception 'photo_locked'; end if;
  if p_photo is not null and (length(p_photo) > 1200000 or p_photo not like 'data:image/%') then
    raise exception 'photo_invalid';
  end if;
  update public.profiles set photo = p_photo where id = p_id returning * into v;
  return public.aa_public_profile(v);
end $$;
grant execute on function public.aa_set_photo(uuid,text,text) to anon, authenticated;
grant select (photo) on public.profiles to anon, authenticated;
