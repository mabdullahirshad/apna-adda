-- Apna Adda Mera Card edit (avatar / rang / gallery picture unlock).
-- Run in Supabase SQL Editor (project Apna Adda) AFTER supabase-online.sql,
-- supabase-photo.sql. Safe to re-run.
-- Price SIRF yahan server par hai, client price bhejta hi nahi.
-- 6 avatar (0-5) + 6 rang open hain, baqi unlock record profiles.unlocked mein.

create or replace function public.aa_unlock_item(p_id uuid, p_token text, p_item text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_price int;
begin
  v := public.aa_auth(p_id, p_token);
  v_price := case p_item
    when 'avatar-6' then 200 when 'avatar-7' then 300 when 'avatar-8' then 300
    when 'avatar-9' then 500 when 'avatar-10' then 500 when 'avatar-11' then 500
    when 'color-6' then 300 when 'color-7' then 400 when 'color-8' then 400
    when 'color-9' then 500 when 'color-10' then 600 when 'color-11' then 600
    when 'gallery-photo' then 500
    else null end;
  if v_price is null then raise exception 'invalid_item'; end if;
  if v.unlocked @> to_jsonb(p_item) then
    return public.aa_public_profile(v);
  end if;
  if v.coins < v_price then raise exception 'not_enough_coins'; end if;
  update public.profiles
     set coins = coins - v_price,
         unlocked = unlocked || to_jsonb(p_item)
   where id = p_id
   returning * into v;
  return public.aa_public_profile(v);
end $$;

create or replace function public.aa_set_avatar_color(
  p_id uuid, p_token text, p_avatar int, p_color text,
  p_clear_photo boolean default false)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_color text; v_color_idx int;
begin
  v := public.aa_auth(p_id, p_token);
  if p_avatar is null or p_avatar < 0 or p_avatar > 11 then
    raise exception 'invalid_avatar';
  end if;
  if p_avatar >= 6 and not (v.unlocked @> to_jsonb('avatar-' || p_avatar)) then
    raise exception 'item_locked';
  end if;
  v_color := upper(trim(coalesce(p_color, '')));
  -- Rang list client EDIT_COLORS wali hi hai: 0-5 open, 6-11 coins se.
  v_color_idx := case v_color
    when '#7B4DFF' then 0 when '#FF4D8D' then 1 when '#5EC8FF' then 2
    when '#35C759' then 3 when '#FF9500' then 4 when '#E53935' then 5
    when '#D4AF37' then 6 when '#C026D3' then 7 when '#14B8A6' then 8
    when '#171321' then 9 when '#FB7185' then 10 when '#C4B5FD' then 11
    else null end;
  if v_color_idx is null then
    -- Purana rang jo list mein nahi, waisa hi rakha ja sakta hai (change nahi).
    if v_color <> upper(coalesce(v.color, '')) then
      raise exception 'invalid_color';
    end if;
  elsif v_color_idx >= 6
        and not (v.unlocked @> to_jsonb('color-' || v_color_idx)) then
    raise exception 'item_locked';
  end if;
  update public.profiles
     set avatar = p_avatar,
         color = v_color,
         photo = case when coalesce(p_clear_photo, false) then null else photo end
   where id = p_id
   returning * into v;
  return public.aa_public_profile(v);
end $$;

grant execute on function
  public.aa_unlock_item(uuid,text,text),
  public.aa_set_avatar_color(uuid,text,int,text,boolean)
  to anon, authenticated;
