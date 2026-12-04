import { describe, expect, it } from 'vitest'
import { ERAS } from '../../src/lib/era.js'
import { getFactsForEra } from '../data/era-facts.js'
import { getEraFacts } from './era-facts-client.js'
import { createEraFactsServer } from './era-facts-server.js'

describe('createEraFactsServer', () => {
  it('builds a server exposing the get_era_facts tool', () => {
    expect(createEraFactsServer()).toBeDefined()
  })
})

describe('getEraFacts (client/server round trip via InMemoryTransport)', () => {
  it('returns the curated facts for every era, each tagged with that era', async () => {
    for (const era of ERAS) {
      const facts = await getEraFacts(era)
      expect(facts).toEqual(getFactsForEra(era).map((fact) => ({ ...fact, era })))
      for (const fact of facts) {
        expect(fact.era).toBe(era)
      }
    }
  })

  it('returns an empty array for a valid era with no curated facts', async () => {
    const facts = await getEraFacts('2026-2036')
    expect(facts).toEqual([])
  })

  it('rejects an invalid era with a tool error, not a crash', async () => {
    await expect(getEraFacts('1999-2006' as never)).rejects.toThrow()
  })
})
