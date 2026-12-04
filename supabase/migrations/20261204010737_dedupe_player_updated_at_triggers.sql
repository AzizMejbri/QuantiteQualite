-- The hosted project already had updated_at triggers when the baseline
-- migration ran, so the baseline added a second trigger on each player table.
-- Keep exactly one trigger per table, using the pre-existing trigger names.

drop trigger if exists profiles_set_updated_at on public.profiles;
drop trigger if exists set_profiles_updated_at on public.profiles;
drop trigger if exists game_progress_set_updated_at on public.game_progress;
drop trigger if exists set_game_progress_updated_at on public.game_progress;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger game_progress_set_updated_at
  before update on public.game_progress
  for each row execute function public.set_updated_at();
