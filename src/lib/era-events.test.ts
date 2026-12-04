import { describe, expect, it, vi } from 'vitest'
import { fetchEraEvents } from './era-events'
import type { HistoricalEvent } from '../types'

const event: HistoricalEvent = {
  id: 'evt-2007-iphone',
  title: 'Le smartphone entre dans nos poches',
  description: 'Un événement historique.',
  era: '2006-2016',
  isGood: true,
  year: 2007,
  narration: ['Une première ligne.', 'Une deuxième ligne.'],
  spriteKey: 'iphone-2007',
  isProjected: false,
}

const events = Array.from({ length: 4 }, (_unused, index) => ({
  ...event,
  id: `${event.id}-${index}`,
  year: event.year + index,
}))

function response(
  body: unknown,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), { status })
}

describe('fetchEraEvents', () => {
  it('sends a bearer token and validates the era response', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      response({ era: '2006-2016', events }),
    )

    await expect(
      fetchEraEvents('2006-2016', 'access-token', {
        baseUrl: 'http://localhost:3000',
        fetcher,
      }),
    ).resolves.toEqual(events)
    expect(fetcher).toHaveBeenCalledWith(
      new URL('http://localhost:3000/api/eras/2006-2016/events'),
      { headers: { Authorization: 'Bearer access-token' } },
    )
  })

  it('rejects an API response containing another era', async () => {
    await expect(
      fetchEraEvents('2006-2016', 'access-token', {
        baseUrl: 'http://localhost:3000',
        fetcher: async () =>
          response({
            era: '2016-2026',
            events: events.map((item, index) => ({
              ...item,
              era: '2016-2026',
              year: 2016 + index,
            })),
          }),
      }),
    ).rejects.toThrow('ne correspondent pas')
  })

  it('does not convert a failed API response into an empty event list', async () => {
    await expect(
      fetchEraEvents('2006-2016', 'access-token', {
        baseUrl: 'http://localhost:3000',
        fetcher: async () => response({}, 503),
      }),
    ).rejects.toThrow('ne peuvent pas être chargées')
  })

  it('reports an empty response as an empty list for the page to handle', async () => {
    await expect(
      fetchEraEvents('2006-2016', 'access-token', {
        baseUrl: 'http://localhost:3000',
        fetcher: async () =>
          response({ era: '2006-2016', events: [] }),
      }),
    ).resolves.toEqual([])
  })

  it('rejects a partial non-empty event list', async () => {
    await expect(
      fetchEraEvents('2006-2016', 'access-token', {
        baseUrl: 'http://localhost:3000',
        fetcher: async () =>
          response({ era: '2006-2016', events: events.slice(0, 3) }),
      }),
    ).rejects.toThrow('ne correspondent pas')
  })
})
