import { describe, expect, it } from 'vitest'
import { ERAS } from '../../src/lib/era.js'
import { getEraEvents } from './events.js'
import { eraEventsDatasetSchema } from './events.schema.js'

describe('era events dataset', () => {
  it('contains four to six chronological events for every game era', () => {
    for (const era of ERAS) {
      const events = getEraEvents(era)
      expect(events.length).toBeGreaterThanOrEqual(4)
      expect(events.length).toBeLessThanOrEqual(6)
      expect(events.map((event) => event.era)).toEqual(
        events.map(() => era),
      )
      expect(events.map((event) => event.year)).toEqual(
        [...events.map((event) => event.year)].sort((left, right) => left - right),
      )
    }
  })

  it('marks every future event as a projection', () => {
    for (const era of ['2026-2036', '2036-2046'] as const) {
      expect(getEraEvents(era).every((event) => event.isProjected)).toBe(true)
      expect(
        getEraEvents(era).every((event) =>
          event.narration.every((line) => line.startsWith('Scénario simulé')),
        ),
      ).toBe(true)
    }
  })

  it('validates narration limits and the event era', () => {
    const invalid = {
      ...eraEventsDatasetSchema.parse({
        '2006-2016': getEraEvents('2006-2016'),
        '2016-2026': getEraEvents('2016-2026'),
        '2026-2036': getEraEvents('2026-2036'),
        '2036-2046': getEraEvents('2036-2046'),
      }),
      '2006-2016': [
        {
          ...getEraEvents('2006-2016')[0],
          narration: ['Trop court'],
        },
        ...getEraEvents('2006-2016').slice(1),
      ],
    }

    expect(eraEventsDatasetSchema.safeParse(invalid).success).toBe(false)
  })
})
