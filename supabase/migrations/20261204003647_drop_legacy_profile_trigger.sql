-- Remove the pre-existing profile trigger created before migration history was
-- established. public.handle_new_user() supersedes it and also seeds
-- game_progress, so keeping both would run two triggers on every signup.

drop trigger if exists on_auth_user_created_create_profile on auth.users;
drop function if exists public.create_profile_for_new_user();
