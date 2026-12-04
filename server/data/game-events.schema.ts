import { z } from 'zod'
import { ERAS, type Era } from '../../src/lib/era.js'

const ERA_YEAR_RANGES: Record<Era, readonly [number, number]> = {
  '2006-2016': [2006, 2016],
  '2016-2026': [2016, 2026],
  '2026-2036': [2026, 2036],
  '2036-2046': [2036, 2046],
}

const PROJECTED_ERAS = new Set<Era>(['2026-2036', '2036-2046'])

const httpUrlSchema = z
  .url()
  .refine((value) => /^https?:\/\//i.test(value), 'Image URL must be http(s).')

export const historicalEventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    era: z.enum(ERAS),
    isGood: z.boolean(),
    year: z.number().int().min(2006).max(2046),
    narration: z.array(z.string().min(1).max(140)).min(2).max(4),
    spriteKey: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    imageUrl: httpUrlSchema.nullable(),
    isProjected: z.boolean(),
  })
  .strict()
  .superRefine(validateHistoricalEvent)

const gameEventRowSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    era: z.enum(ERAS),
    is_good: z.boolean(),
    year: z.number().int(),
    narration: z.array(z.string()),
    sprite_key: z.string(),
    image_url: z.string().nullable(),
    entry: z.object({ image: z.string().nullable() }).strict().nullable(),
    is_projected: z.boolean(),
  })
  .strict()

const gameEventResponseSchema = z
  .object({
    era: z.enum(ERAS),
    events: z.array(historicalEventSchema).min(4).max(6),
  })
  .strict()
  .superRefine((response, context) => {
    response.events.forEach((event, index) => {
      if (event.era !== response.era) {
        context.addIssue({
          code: 'custom',
          path: ['events', index, 'era'],
          message: `Event era must match ${response.era}.`,
        })
      }
    })
  })

export type HistoricalEvent = z.infer<typeof historicalEventSchema>

export class GameEventDataError extends Error {
  constructor() {
    super('Supabase returned invalid game event data.')
    this.name = 'GameEventDataError'
  }
}

export function parseGameEventRows(era: Era, rows: unknown): HistoricalEvent[] {
  const parsedRows = z.array(gameEventRowSchema).safeParse(rows)

  if (!parsedRows.success) {
    throw new GameEventDataError()
  }

  const response = gameEventResponseSchema.safeParse({
    era,
    events: parsedRows.data.map(toHistoricalEvent),
  })

  if (!response.success) {
    throw new GameEventDataError()
  }

  return response.data.events
}

export function parseGameEventRow(era: Era, row: unknown): HistoricalEvent {
  const parsedRow = gameEventRowSchema.safeParse(row)

  if (!parsedRow.success || parsedRow.data.era !== era) {
    throw new GameEventDataError()
  }

  const event = historicalEventSchema.safeParse(
    toHistoricalEvent(parsedRow.data),
  )

  if (!event.success) {
    throw new GameEventDataError()
  }

  return event.data
}

function pickImageUrl(...candidates: Array<string | null | undefined>) {
  return candidates.find((value) => value && /^https?:\/\//i.test(value)) ?? null
}

function toHistoricalEvent(
  row: z.infer<typeof gameEventRowSchema>,
): HistoricalEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    era: row.era,
    isGood: row.is_good,
    year: row.year,
    narration: row.narration,
    spriteKey: row.sprite_key,
    imageUrl: pickImageUrl(row.entry?.image, row.image_url),
    isProjected: row.is_projected,
  }
}

function validateHistoricalEvent(
  event: Omit<HistoricalEvent, 'isGood' | 'year' | 'era'> & {
    era: Era
    year: number
    isGood: boolean
  },
  context: z.RefinementCtx,
): void {
  const [startYear, endYear] = ERA_YEAR_RANGES[event.era]

  if (event.year < startYear || event.year > endYear) {
    context.addIssue({
      code: 'custom',
      path: ['year'],
      message: `Event year must fall within ${event.era}.`,
    })
  }

  if (event.isProjected !== PROJECTED_ERAS.has(event.era)) {
    context.addIssue({
      code: 'custom',
      path: ['isProjected'],
      message: `Projection status does not match ${event.era}.`,
    })
  }
}
