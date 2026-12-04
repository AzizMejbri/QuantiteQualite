import type { Era } from '../../src/lib/era.js'
import rawDataset from './era-facts.json'
import { eraFactsDatasetSchema, type RawFact } from './era-facts.schema.js'

export const eraFacts = eraFactsDatasetSchema.parse(rawDataset)

export function getFactsForEra(era: Era): RawFact[] {
  return eraFacts[era]
}
