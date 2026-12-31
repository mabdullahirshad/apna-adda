-- Apna Adda Dukaan <-> Edit sync (v1.0.8).
-- Run in Supabase SQL Editor (project Apna Adda) AFTER
-- supabase-mera-card-edit.sql. Safe to re-run.
-- Masla: CH ne Dukaan se King buy kiya, edit mein show nahi hua.
-- Ab: dukaan ke saaray avatar/rang ek hi profiles.unlocked record mein,
-- price SIRF server par, shop emoji avatar = avatar index 100-119,
-- purana '👑 King' jaisa record bhi owned mana jata hai aur
-- aa_set_avatar_color usay select/save karne deta hai.

create or replace function public.aa_shop_price(p_item text)
returns int language sql immutable as $$
  select case p_item
    when 'shop-king' then 100 when '👑 King' then 100
    when 'shop-superhero' then 150 when '🦸 Superhero' then 150
    when 'shop-robot' then 200 when '🤖 Robot' then 200
    when 'shop-ninja' then 250 when '🥷 Ninja' then 250
    when 'shop-astronaut' then 300 when '👨‍🚀 Astronaut' then 300
    when 'shop-pirate' then 100 when '🏴‍☠️ Pirate' then 100
    when 'shop-sher' then 150 when '🦁 Sher' then 150
    when 'shop-panda' then 200 when '🐼 Panda' then 200
    when 'shop-dragon' then 250 when '🐲 Dragon' then 250
    when 'shop-doctor' then 300 when '👨‍⚕️ Doctor' then 300
    when 'shop-police' then 100 when '👮 Police' then 100
    when 'shop-chef' then 150 when '👨‍🍳 Chef' then 150
    when 'shop-cricketer' then 200 when '🏏 Cricketer' then 200
    when 'shop-footballer' then 250 when '⚽ Footballer' then 250
    when 'shop-jadoogar' then 300 when '🧙 Jadoogar' then 300
    when 'shop-bhoot' then 100 when '👻 Bhoot' then 100
    when 'shop-clown' then 150 when '🤡 Clown' then 150
    when 'shop-cool-dude' then 200 when '😎 Cool Dude' then 200
    when 'shop-rockstar' then 250 when '🎸 Rockstar' then 250
    when 'shop-vampire' then 300 when '🧛 Vampire' then 300
    else null end
$$;

create or replace function public.aa_shop_slug(p_item text)
returns text language sql immutable as $$
  select case p_item
    when '👑 King' then 'shop-king' when '🦸 Superhero' then 'shop-superhero'
    when '🤖 Robot' then 'shop-robot' when '🥷 Ninja' then 'shop-ninja'
    when '👨‍🚀 Astronaut' then 'shop-astronaut' when '🏴‍☠️ Pirate' then 'shop-pirate'
    when '🦁 Sher' then 'shop-sher' when '🐼 Panda' then 'shop-panda'
    when '🐲 Dragon' then 'shop-dragon' when '👨‍⚕️ Doctor' then 'shop-doctor'
    when '👮 Police' then 'shop-police' when '👨‍🍳 Chef' then 'shop-chef'
    when '🏏 Cricketer' then 'shop-cricketer' when '⚽ Footballer' then 'shop-footballer'
    when '🧙 Jadoogar' then 'shop-jadoogar' when '👻 Bhoot' then 'shop-bhoot'
    when '🤡 Clown' then 'shop-clown' when '😎 Cool Dude' then 'shop-cool-dude'
    when '🎸 Rockstar' then 'shop-rockstar' when '🧛 Vampire' then 'shop-vampire'
    else p_item end
$$;

create or replace function public.aa_shop_label(p_slug text)
returns text language sql immutable as $$
  select case p_slug
    when 'shop-king' then '👑 King' when 'shop-superhero' then '🦸 Superhero'
    when 'shop-robot' then '🤖 Robot' when 'shop-ninja' then '🥷 Ninja'
    when 'shop-astronaut' then '👨‍🚀 Astronaut' when 'shop-pirate' then '🏴‍☠️ Pirate'
    when 'shop-sher' then '🦁 Sher' when 'shop-panda' then '🐼 Panda'
    when 'shop-dragon' then '🐲 Dragon' when 'shop-doctor' then '👨‍⚕️ Doctor'
    when 'shop-police' then '👮 Police' when 'shop-chef' then '👨‍🍳 Chef'
    when 'shop-cricketer' then '🏏 Cricketer' when 'shop-footballer' then '⚽ Footballer'
    when 'shop-jadoogar' then '🧙 Jadoogar' when 'shop-bhoot' then '👻 Bhoot'
    when 'shop-clown' then '🤡 Clown' when 'shop-cool-dude' then '😎 Cool Dude'
    when 'shop-rockstar' then '🎸 Rockstar' when 'shop-vampire' then '🧛 Vampire'
    else null end
$$;

-- avatar index 100-119 -> slug
create or replace function public.aa_shop_slug_for_index(p_avatar int)
returns text language sql immutable as $$
  select (array['shop-king','shop-superhero','shop-robot','shop-ninja',
    'shop-astronaut','shop-pirate','shop-sher','shop-panda','shop-dragon',
    'shop-doctor','shop-police','shop-chef','shop-cricketer',
    'shop-footballer','shop-jadoogar','shop-bhoot','shop-clown',
    'shop-cool-dude','shop-rockstar','shop-vampire'])[p_avatar - 99]
$$;

create or replace function public.aa_unlock_item(p_id uuid, p_token text, p_item text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_price int; v_item text; v_label text;
begin
  v := public.aa_auth(p_id, p_token);
  v_item := public.aa_shop_slug(p_item);
  v_label := public.aa_shop_label(v_item);
  v_price := coalesce(public.aa_shop_price(v_item), case v_item
    when 'avatar-6' then 200 when 'avatar-7' then 300 when 'avatar-8' then 300
    when 'avatar-9' then 500 when 'avatar-10' then 500 when 'avatar-11' then 500
    when 'color-6' then 300 when 'color-7' then 400 when 'color-8' then 400
    when 'color-9' then 500 when 'color-10' then 600 when 'color-11' then 600
    when 'gallery-photo' then 500
    else null end);
  if v_price is null then raise exception 'invalid_item'; end if;
  if v.unlocked @> to_jsonb(v_item)
     or (v_label is not null and v.unlocked @> to_jsonb(v_label)) then
    -- Purana label record ho to slug bhi add kar do (sync pakka).
    if not (v.unlocked @> to_jsonb(v_item)) then
      update public.profiles set unlocked = unlocked || to_jsonb(v_item)
       where id = p_id returning * into v;
    end if;
    return public.aa_public_profile(v);
  end if;
  if v.coins < v_price then raise exception 'not_enough_coins'; end if;
  update public.profiles
     set coins = coins - v_price,
         unlocked = unlocked || to_jsonb(v_item)
   where id = p_id
   returning * into v;
  return public.aa_public_profile(v);
end $$;

create or replace function public.aa_set_avatar_color(
  p_id uuid, p_token text, p_avatar int, p_color text,
  p_clear_photo boolean default false)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_color text; v_color_idx int; v_slug text;
begin
  v := public.aa_auth(p_id, p_token);
  if p_avatar is null or p_avatar < 0 or (p_avatar > 11 and (p_avatar < 100 or p_avatar > 119)) then
    raise exception 'invalid_avatar';
  end if;
  if p_avatar between 6 and 11
     and not (v.unlocked @> to_jsonb('avatar-' || p_avatar)) then
    raise exception 'item_locked';
  end if;
  if p_avatar between 100 and 119 then
    v_slug := public.aa_shop_slug_for_index(p_avatar);
    if not (v.unlocked @> to_jsonb(v_slug)
            or v.unlocked @> to_jsonb(public.aa_shop_label(v_slug))) then
      raise exception 'item_locked';
    end if;
  end if;
  v_color := upper(trim(coalesce(p_color, '')));
  v_color_idx := case v_color
    when '#7B4DFF' then 0 when '#FF4D8D' then 1 when '#5EC8FF' then 2
    when '#35C759' then 3 when '#FF9500' then 4 when '#E53935' then 5
    when '#D4AF37' then 6 when '#C026D3' then 7 when '#14B8A6' then 8
    when '#171321' then 9 when '#FB7185' then 10 when '#C4B5FD' then 11
    else null end;
  if v_color_idx is null then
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

-- Purana buy route bhi server price use kare (client price ignore).
create or replace function public.aa_buy_avatar(p_id uuid, p_token text, p_item text, p_price int, p_avatar int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles; v_price int; v_item text; v_label text;
begin
  v := public.aa_auth(p_id, p_token);
  v_item := public.aa_shop_slug(p_item);
  v_label := public.aa_shop_label(v_item);
  v_price := public.aa_shop_price(v_item);
  if v_price is null then raise exception 'invalid_item'; end if;
  if not (v.unlocked @> to_jsonb(v_item)
          or (v_label is not null and v.unlocked @> to_jsonb(v_label))) then
    if v.coins < v_price then raise exception 'not_enough_coins'; end if;
    update public.profiles
       set coins = coins - v_price,
           unlocked = unlocked || to_jsonb(v_item)
     where id = p_id returning * into v;
  end if;
  if p_avatar between 100 and 119
     and public.aa_shop_slug_for_index(p_avatar) = v_item then
    update public.profiles set avatar = p_avatar, photo = null
     where id = p_id returning * into v;
  end if;
  return public.aa_public_profile(v);
end $$;

grant execute on function
  public.aa_unlock_item(uuid,text,text),
  public.aa_set_avatar_color(uuid,text,int,text,boolean),
  public.aa_buy_avatar(uuid,text,text,int,int)
  to anon, authenticated;
