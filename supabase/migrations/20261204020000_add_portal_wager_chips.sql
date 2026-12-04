-- "Le Pari du Portail" casino feature: players wager memory-chips (a flavor
-- currency, never real money) that they'll restore a portal puzzle clean -
-- no hint, no Reset. The puzzle itself keeps its no-timer, no-fail-state
-- design (ARCHITECTURE.md SS5.3); losing a wager only costs chips, never
-- progress. wager_wins/wager_attempts track the player's own rolling rate
-- of needing the hint/reset safety net, so the AI dealer's odds adapt to
-- them instead of offering a fixed, generic payout.

alter table public.game_progress
  add column if not exists chips integer not null default 100,
  add column if not exists wager_wins integer not null default 0,
  add column if not exists wager_attempts integer not null default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'game_progress_chips_check'
      and conrelid = 'public.game_progress'::regclass
  ) then
    alter table public.game_progress
      add constraint game_progress_chips_check check (chips >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'game_progress_wager_wins_check'
      and conrelid = 'public.game_progress'::regclass
  ) then
    alter table public.game_progress
      add constraint game_progress_wager_wins_check check (
        wager_wins >= 0 and wager_wins <= wager_attempts
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'game_progress_wager_attempts_check'
      and conrelid = 'public.game_progress'::regclass
  ) then
    alter table public.game_progress
      add constraint game_progress_wager_attempts_check check (wager_attempts >= 0);
  end if;
end
$$;
