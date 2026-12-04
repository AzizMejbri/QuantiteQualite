export const ERAS = [
  '2006-2016',
  '2016-2026',
  '2026-2036',
  '2036-2046',
] as const

export type Era = (typeof ERAS)[number]

export interface EraMeta {
  readonly tagline: string
  readonly accent: string
}

export const ERA_META: Record<Era, EraMeta> = {
  '2006-2016': {
    tagline: 'Les premiers fils du réseau mondial.',
    accent: '#ffcd75',
  },
  '2016-2026': {
    tagline: 'Les algorithmes apprennent à rêver.',
    accent: '#41a6f6',
  },
  '2026-2036': {
    tagline: 'Les mondes synthétiques prennent forme.',
    accent: '#a7f070',
  },
  '2036-2046': {
    tagline: 'La mémoire devient quantique.',
    accent: '#ef7d57',
  },
}

export function isEra(value: unknown): value is Era {
  return typeof value === 'string' && ERAS.some((era) => era === value)
}
