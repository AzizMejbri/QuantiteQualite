import { z } from 'zod'
import { ERAS } from '../../src/lib/era.js'

export const rawFactSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  isGood: z.boolean(),
})

export type RawFact = z.infer<typeof rawFactSchema>

export const historicalEventSchema = rawFactSchema.extend({
  era: z.enum(ERAS),
})

export const eraFactsDatasetSchema = z
  .object({
    '2006-2016': z.array(rawFactSchema),
    '2016-2026': z.array(rawFactSchema),
    '2026-2036': z.array(rawFactSchema),
    '2036-2046': z.array(rawFactSchema),
  })
  .strict()

export type EraFactsDataset = z.infer<typeof eraFactsDatasetSchema>

export const eraFactsToolResultSchema = z.object({
  era: z.enum(ERAS),
  facts: z.array(historicalEventSchema),
})
