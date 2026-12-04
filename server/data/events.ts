import type { HistoricalEvent } from '../../src/types/index.js'
import rawDataset from './events.json' with { type: 'json' }
import { eraEventsDatasetSchema } from './events.schema.js'

export const eraEventsDataset = eraEventsDatasetSchema.parse(rawDataset)

export function getEraEvents(era: HistoricalEvent['era']): HistoricalEvent[] {
  return eraEventsDataset[era]
}
