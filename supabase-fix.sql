-- Apna Adda audit fixes. Run in Supabase SQL Editor (project Apna Adda).
-- 1) Negative-price coin mint band; price 50..500.
create or replace function public.aa_buy_avatar(p_id uuid, p_token text, p_item text, p_price int, p_avatar int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  v := public.aa_auth(p_id, p_token);
  if p_price is null or p_price < 50 or p_price > 500 then raise exception 'invalid_price'; end if;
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
-- 2) Award clamp: sirf positive, max 100 points / 40 coins per game.
create or replace function public.aa_award(p_id uuid, p_token text, p_points int, p_coins int, p_win boolean default false)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  perform public.aa_auth(p_id, p_token);
  update public.profiles set
    points = points + least(greatest(p_points,0),100),
    coins  = coins + least(greatest(p_coins,0),40),
    wins   = wins + case when p_win then 1 else 0 end,
    level  = greatest(1, 1 + ((points + least(greatest(p_points,0),100)) / 500))
  where id = p_id returning * into v;
  return public.aa_public_profile(v);
end $$;
-- 3) Ghost/stale rooms live list se bahar (12 ghantay purani ya khaali).
create or replace function public.aa_live_rooms()
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id',r.id,'code',r.code,'name',r.name,'max_players',r.max_players,
      'created_at',r.created_at,'members',(select count(*) from public.room_members m where m.room_id=r.id)) as x
    from public.rooms r where r.ended_at is null and r.is_open
      and r.created_at > now() - interval '12 hours'
      and exists (select 1 from public.room_members m where m.room_id = r.id)
    order by r.created_at desc limit 20) s
$$;
grant execute on function public.aa_buy_avatar(uuid,text,text,int,int) to anon, authenticated;
grant execute on function public.aa_award(uuid,text,int,int,boolean) to anon, authenticated;
grant execute on function public.aa_live_rooms() to anon, authenticated;
