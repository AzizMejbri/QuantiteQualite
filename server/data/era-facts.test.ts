import { describe, expect, it } from 'vitest'
import { ERAS } from '../../src/lib/era.js'
import { getFactsForEra } from './era-facts.js'
import { eraFactsDatasetSchema } from './era-facts.schema.js'

describe('era-facts dataset', () => {
  it('loads a fact array for every era', () => {
    for (const era of ERAS) {
      expect(Array.isArray(getFactsForEra(era))).toBe(true)
    }
  })
})

describe('eraFactsDatasetSchema', () => {
  const valid = {
    '2006-2016': [],
    '2016-2026': [],
    '2026-2036': [],
    '2036-2046': [],
  }

  it('accepts a well-formed dataset', () => {
    expect(eraFactsDatasetSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects a dataset missing a required era key', () => {
    const { '2006-2016': _omit, ...missingEra } = valid
    expect(eraFactsDatasetSchema.safeParse(missingEra).success).toBe(false)
  })

  it('rejects a dataset with an unknown top-level key', () => {
    const malformed = { ...valid, '1999-2006': [] }
    expect(eraFactsDatasetSchema.safeParse(malformed).success).toBe(false)
  })

  it('rejects a fact missing a required field', () => {
    const malformed = {
      ...valid,
      '2006-2016': [{ id: 'evt-1', title: 'No description', isGood: true }],
    }
    expect(eraFactsDatasetSchema.safeParse(malformed).success).toBe(false)
  })
})
