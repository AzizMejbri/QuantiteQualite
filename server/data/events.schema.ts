import { z } from 'zod'
import { ERAS } from '../../src/lib/era.js'

const yearRanges = {
  '2006-2016': [2006, 2016],
  '2016-2026': [2016, 2026],
  '2026-2036': [2026, 2036],
  '2036-2046': [2036, 2046],
} as const

export const historicalEventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    era: z.enum(ERAS),
    isGood: z.boolean(),
    year: z.number().int(),
    narration: z.array(z.string().min(1).max(140)).min(2).max(4),
    spriteKey: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    isProjected: z.boolean(),
  })
  .strict()
  .superRefine((event, context) => {
    const [firstYear, lastYear] = yearRanges[event.era]
    if (event.year < firstYear || event.year > lastYear) {
      context.addIssue({
        code: 'custom',
        path: ['year'],
        message: 'Event year must fall within its era.',
      })
    }

    if (
      event.isProjected &&
      (!event.description.startsWith('Scénario simulé :') ||
        event.narration.some((line) => !line.startsWith('Scénario simulé')))
    ) {
      context.addIssue({
        code: 'custom',
        path: ['isProjected'],
        message: 'Projected events must be clearly labelled in all narration.',
      })
    }
  })

const eraEventListSchema = z.array(historicalEventSchema).min(4).max(6)

export const eraEventsDatasetSchema = z
  .object({
    '2006-2016': eraEventListSchema,
    '2016-2026': eraEventListSchema,
    '2026-2036': eraEventListSchema,
    '2036-2046': eraEventListSchema,
  })
  .strict()
  .superRefine((dataset, context) => {
    for (const era of ERAS) {
      for (const [index, event] of dataset[era].entries()) {
        if (event.era !== era) {
          context.addIssue({
            code: 'custom',
            path: [era, index, 'era'],
            message: 'Event era must match its dataset key.',
          })
        }

        if (event.year >= 2027 && !event.isProjected) {
          context.addIssue({
            code: 'custom',
            path: [era, index, 'isProjected'],
            message: 'Future events must be marked as projected.',
          })
        }
      }

      const years = dataset[era].map((event) => event.year)
      if (years.some((year, index) => index > 0 && year < years[index - 1])) {
        context.addIssue({
          code: 'custom',
          path: [era],
          message: 'Events must be ordered chronologically.',
        })
      }
    }
  })

export type EraEventsDataset = z.infer<typeof eraEventsDatasetSchema>
