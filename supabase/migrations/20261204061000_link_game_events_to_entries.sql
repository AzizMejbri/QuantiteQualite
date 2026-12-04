-- Link a game event to the curator catalog entry whose picture it uses, so
-- the API reads the image from entries.image instead of a copied URL. The
-- link is optional: unlinked events (and entries without an image) fall back
-- to game_events.image_url, then to the pixel sprite.
-- Note: entries is only publicly readable when status = 'published'; a
-- linked draft entry yields no image until it is published.

alter table public.game_events
  add column if not exists entry_id uuid
  references public.entries (id) on delete set null;

create index if not exists game_events_entry_id_idx
  on public.game_events (entry_id);

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'Apple introduces the iPhone' and e.year = 2007 limit 1
) where g.id = 'evt-2007-iphone-launch';

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'Lehman Brothers files for bankruptcy' and e.year = 2008 limit 1
) where g.id = 'evt-2008-global-financial-crisis';

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'CERN announces a particle consistent with the Higgs boson' and e.year = 2012 limit 1
) where g.id = 'evt-2012-higgs-boson';

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'The European Union''s General Data Protection Regulation becomes applicable' and e.year = 2018 limit 1
) where g.id = 'evt-2018-gdpr';

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'Event Horizon Telescope collaboration reveals the first black hole image' and e.year = 2019 limit 1
) where g.id = 'evt-2019-black-hole-image';

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'WHO characterizes COVID-19 as a pandemic' and e.year = 2020 limit 1
) where g.id = 'evt-2020-covid-pandemic';

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'OpenAI introduces ChatGPT as a research preview' and e.year = 2022 limit 1
) where g.id = 'evt-2022-chatgpt-release';

update public.game_events as g set entry_id = (
  select e.id from public.entries as e
  where e.title = 'The European Union''s AI Act enters into force' and e.year = 2024 limit 1
) where g.id = 'evt-2024-eu-ai-act';
