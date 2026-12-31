-- Apna Adda profile edit — run in Supabase SQL Editor (project Apna Adda).
-- Name / username / PIN change through one SECURITY DEFINER RPC.
-- PIN is verified + re-hashed server-side with pgcrypto; username stays unique.

create or replace function public.aa_update_profile(
  p_id uuid, p_token text, p_name text, p_username text,
  p_current_pin text default null, p_new_pin text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v public.profiles;
begin
  v := public.aa_auth(p_id, p_token);
  if trim(coalesce(p_name, '')) = '' then raise exception 'name_required'; end if;
  if lower(trim(coalesce(p_username, ''))) !~ '^[a-z0-9._]{3,20}$' then
    raise exception 'username_invalid';
  end if;
  if p_new_pin is not null and p_new_pin <> '' then
    if p_new_pin !~ '^[0-9]{4}$' then raise exception 'pin_4_digits'; end if;
    if v.pin_hash <> crypt(coalesce(p_current_pin, ''), v.pin_hash) then
      raise exception 'wrong_current_pin';
    end if;
  end if;
  update public.profiles
     set name = trim(p_name),
         username = lower(trim(p_username)),
         pin_hash = case when p_new_pin is not null and p_new_pin <> ''
                         then crypt(p_new_pin, gen_salt('bf')) else pin_hash end
   where id = p_id
   returning * into v;
  return public.aa_public_profile(v);
exception when unique_violation then raise exception 'username_taken';
end $$;

grant execute on function public.aa_update_profile(uuid, text, text, text, text, text)
  to anon, authenticated;
