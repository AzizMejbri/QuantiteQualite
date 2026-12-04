import { z } from 'zod'
import { ERAS, type Era } from './era'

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
  .superRefine((event, context) => {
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
  })

export const historicalEventsResponseSchema = z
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

export type HistoricalEventPayload = z.infer<typeof historicalEventSchema>
