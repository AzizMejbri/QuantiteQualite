create table public.game_events (
  id text primary key,
  title text not null check (length(btrim(title)) > 0),
  description text not null check (length(btrim(description)) > 0),
  era text not null check (
    era in ('2006-2016', '2016-2026', '2026-2036', '2036-2046')
  ),
  is_good boolean not null,
  year integer not null check (year between 2006 and 2046),
  narration text[] not null check (
    cardinality(narration) between 2 and 4
    and array_position(narration, null) is null
  ),
  sprite_key text not null check (
    sprite_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  is_projected boolean not null,
  constraint game_events_era_year_projection_check check (
    (era = '2006-2016' and year between 2006 and 2016 and not is_projected)
    or (era = '2016-2026' and year between 2016 and 2026 and not is_projected)
    or (era = '2026-2036' and year between 2026 and 2036 and is_projected)
    or (era = '2036-2046' and year between 2036 and 2046 and is_projected)
  )
);

alter table public.game_events enable row level security;
revoke all on table public.game_events from anon, authenticated;
grant select on table public.game_events to authenticated;

create policy "Authenticated users can read game events"
  on public.game_events for select
  to authenticated
  using (true);

insert into public.game_events (
  id, title, description, era, is_good, year, narration, sprite_key, is_projected
) values
  (
    'evt-2006-public-social-networking',
    'Social networks open to everyone',
    'In 2006, Facebook opened registration beyond universities, helping social networking reach a much wider public.',
    '2006-2016', true, 2006,
    array[
      'In 2006, social networks opened their doors to more people.',
      'A new way to keep in touch began to spread.'
    ],
    'social-network', false
  ),
  (
    'evt-2007-iphone-launch',
    'The iPhone arrives',
    'Apple introduced the iPhone in 2007, combining a phone, music player, and internet communicator in one touchscreen device.',
    '2006-2016', true, 2007,
    array[
      'In 2007, a new touchscreen phone made headlines.',
      'Pocket-sized internet became part of daily life.'
    ],
    'smartphone', false
  ),
  (
    'evt-2008-global-financial-crisis',
    'A global financial crisis',
    'The 2008 financial crisis brought bank failures, a severe recession, and widespread economic hardship across many countries.',
    '2006-2016', false, 2008,
    array[
      'In 2008, a financial crisis shook economies around the world.',
      'Many families faced uncertainty and hardship.'
    ],
    'financial-crisis', false
  ),
  (
    'evt-2012-higgs-boson',
    'The Higgs boson is discovered',
    'In 2012, CERN announced evidence for the Higgs boson, completing a key part of the Standard Model of particle physics.',
    '2006-2016', true, 2012,
    array[
      'In 2012, scientists announced evidence for the Higgs boson.',
      'A tiny particle helped answer a very big question.'
    ],
    'higgs-boson', false
  ),
  (
    'evt-2013-surveillance-disclosures',
    'Surveillance programs are exposed',
    'In 2013, disclosures by Edward Snowden revealed extensive government surveillance programs and sparked debate about privacy.',
    '2006-2016', false, 2013,
    array[
      'In 2013, documents revealed far-reaching surveillance programs.',
      'The news sparked urgent questions about digital privacy.'
    ],
    'privacy-disclosures', false
  ),
  (
    'evt-2015-paris-climate-agreement',
    'Countries sign the Paris Agreement',
    'In 2015, nearly every nation adopted the Paris Agreement, committing to efforts to limit global warming and adapt to climate change.',
    '2006-2016', true, 2015,
    array[
      'In 2015, countries agreed to work together on climate change.',
      'A shared promise began, though much work remained.'
    ],
    'climate-agreement', false
  ),
  (
    'evt-2018-gdpr',
    'GDPR strengthens data rights',
    'The European Union''s General Data Protection Regulation took effect in 2018, establishing privacy rights and obligations for data handling.',
    '2016-2026', true, 2018,
    array[
      'In 2018, Europe''s data protection rules took effect.',
      'People gained clearer rights over their personal data.'
    ],
    'data-rights', false
  ),
  (
    'evt-2018-cambridge-analytica',
    'A data misuse scandal',
    'In 2018, reporting revealed that Cambridge Analytica had used data from millions of Facebook users for political targeting without their consent.',
    '2016-2026', false, 2018,
    array[
      'In 2018, reports exposed personal data used for political targeting.',
      'The scandal renewed debate about consent and platforms.'
    ],
    'data-misuse', false
  ),
  (
    'evt-2019-black-hole-image',
    'Humanity sees a black hole',
    'In 2019, the Event Horizon Telescope collaboration released the first image of a black hole''s shadow, using observations from a global network of telescopes.',
    '2016-2026', true, 2019,
    array[
      'In 2019, astronomers revealed the first image of a black hole.',
      'Telescopes across Earth worked together to make it possible.'
    ],
    'black-hole', false
  ),
  (
    'evt-2020-covid-pandemic',
    'The COVID-19 pandemic',
    'In 2020, COVID-19 spread worldwide, causing a major public health emergency and disrupting daily life across the globe.',
    '2016-2026', false, 2020,
    array[
      'In 2020, a fast-spreading virus changed daily life worldwide.',
      'Communities faced loss, isolation, and a public health emergency.'
    ],
    'public-health', false
  ),
  (
    'evt-2022-chatgpt-release',
    'Conversational AI reaches the public',
    'OpenAI released ChatGPT to the public in 2022, bringing conversational generative AI to a mass audience.',
    '2016-2026', true, 2022,
    array[
      'In 2022, conversational AI reached a huge public audience.',
      'People began exploring new ways to work and create.'
    ],
    'conversational-ai', false
  ),
  (
    'evt-2024-eu-ai-act',
    'The EU AI Act enters into force',
    'The European Union''s AI Act entered into force in 2024, creating a risk-based framework for regulating artificial intelligence.',
    '2016-2026', true, 2024,
    array[
      'In 2024, the EU AI Act entered into force.',
      'The rules introduced a risk-based approach to AI oversight.'
    ],
    'ai-regulation', false
  ),
  (
    'evt-2028-community-energy-grids',
    'Neighborhoods share clean energy',
    'Projected scenario for the game, not a verified prediction: communities coordinate local batteries to share renewable power during peak demand.',
    '2026-2036', true, 2028,
    array[
      'In this simulated timeline, neighborhoods share stored solar power.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'community-energy', true
  ),
  (
    'evt-2030-private-digital-services',
    'Privacy-first public services',
    'Projected scenario for the game, not a verified prediction: public services redesign digital identity systems to share less personal data by default.',
    '2026-2036', true, 2030,
    array[
      'In this simulated timeline, public services collect less personal data.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'private-services', true
  ),
  (
    'evt-2032-climate-warning-network',
    'A shared climate warning network',
    'Projected scenario for the game, not a verified prediction: communities combine local sensors and public forecasts to prepare for extreme weather.',
    '2026-2036', true, 2032,
    array[
      'In this simulated timeline, local sensors help communities prepare.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'climate-warning', true
  ),
  (
    'evt-2034-device-repair-networks',
    'Repair networks reduce electronic waste',
    'Projected scenario for the game, not a verified prediction: local repair networks and longer-lasting devices help reduce electronic waste.',
    '2026-2036', true, 2034,
    array[
      'In this simulated timeline, more devices are repaired and reused.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'device-repair', true
  ),
  (
    'evt-2036-public-ai-audits',
    'Public audits examine AI systems',
    'Projected scenario for the game, not a verified prediction: independent public-interest groups publish plain-language audits of widely used AI systems.',
    '2026-2036', true, 2036,
    array[
      'In this simulated timeline, public audits make AI systems easier to inspect.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'public-ai-audit', true
  ),
  (
    'evt-2038-heat-resilient-cities',
    'Cities adapt to extreme heat',
    'Projected scenario for the game, not a verified prediction: cities expand shaded streets, cooling centers, and heat alert systems to protect residents.',
    '2036-2046', true, 2038,
    array[
      'In this simulated timeline, cities build safer routes through the heat.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'heat-resilient-city', true
  ),
  (
    'evt-2040-ocean-restoration',
    'Ocean restoration gains momentum',
    'Projected scenario for the game, not a verified prediction: coastal communities and researchers coordinate habitat restoration and long-term ocean monitoring.',
    '2036-2046', true, 2040,
    array[
      'In this simulated timeline, coastal communities restore ocean habitats.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'ocean-restoration', true
  ),
  (
    'evt-2042-accessible-interfaces',
    'Digital tools become more accessible',
    'Projected scenario for the game, not a verified prediction: devices offer flexible visual, audio, and touch interfaces designed with disabled users.',
    '2036-2046', true, 2042,
    array[
      'In this simulated timeline, people can shape how devices communicate.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'accessible-interfaces', true
  ),
  (
    'evt-2044-community-data-trusts',
    'Communities govern shared data',
    'Projected scenario for the game, not a verified prediction: community data trusts give residents a stronger say in how shared local information is used.',
    '2036-2046', true, 2044,
    array[
      'In this simulated timeline, residents help govern community data.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'community-data', true
  ),
  (
    'evt-2046-resilient-power-networks',
    'Resilient power networks connect regions',
    'Projected scenario for the game, not a verified prediction: regional energy networks share renewable power and storage during local disruptions.',
    '2036-2046', true, 2046,
    array[
      'In this simulated timeline, regions share power during local disruptions.',
      'This is a projection for the game, not a confirmed future event.'
    ],
    'resilient-power', true
  );
