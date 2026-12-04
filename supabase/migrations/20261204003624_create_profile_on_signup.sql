-- Phase 2: create a profile and an initial progress row when an auth user signs up.
--
-- Profile creation is owned by the database, never by the browser: a client
-- insert into public.profiles would let an untrusted caller pick another user's
-- identity. The function is SECURITY DEFINER and pins an empty search_path.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  resolved_display_name text;
begin
  resolved_display_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Voyageur'
  );

  insert into public.profiles (id, display_name)
  values (new.id, left(resolved_display_name, 50))
  on conflict (id) do nothing;

  insert into public.game_progress (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
