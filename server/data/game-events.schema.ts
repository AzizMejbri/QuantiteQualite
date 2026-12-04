import { z } from 'zod'
import { ERAS, type Era } from '../../src/lib/era.js'
import {
  historicalEventSchema,
  historicalEventsResponseSchema,
  type HistoricalEventPayload,
} from '../../src/lib/historical-event-schema.js'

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
    is_projected: z.boolean(),
  })
  .strict()

export type HistoricalEvent = HistoricalEventPayload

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

  const response = historicalEventsResponseSchema.safeParse({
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
    isProjected: row.is_projected,
  }
}
