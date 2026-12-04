-- Event pictures are served from the database instead of being hardcoded in
-- the frontend. image_url is nullable: events without a picture fall back to
-- the pixel sprite selected by sprite_key. Only http(s) URLs are accepted.

alter table public.game_events
  add column if not exists image_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'game_events_image_url_check'
      and conrelid = 'public.game_events'::regclass
  ) then
    alter table public.game_events
      add constraint game_events_image_url_check check (
        image_url is null or image_url ~ '^https?://'
      );
  end if;
end
$$;
