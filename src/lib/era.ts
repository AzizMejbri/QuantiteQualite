export const ERAS = [
  '2006-2016',
  '2016-2026',
  '2026-2036',
  '2036-2046',
] as const

export type Era = (typeof ERAS)[number]

export function isEra(value: unknown): value is Era {
  return typeof value === 'string' && ERAS.some((era) => era === value)
}
