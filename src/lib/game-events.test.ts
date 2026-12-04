import { describe, expect, it, vi } from 'vitest'
import {
  EraEventsRequestError,
  fetchEraEvents,
} from './game-events'
import type { Era, HistoricalEvent } from '../types'

function makeEvents(era: Era = '2006-2016'): HistoricalEvent[] {
  const firstYear = Number(era.slice(0, 4))
  const isProjected = era === '2026-2036' || era === '2036-2046'

  return Array.from({ length: 4 }, (_unused, index) => ({
    id: `event-${index}`,
    title: `Event ${index}`,
    description: `Description ${index}`,
    era,
    isGood: index % 2 === 0,
    year: firstYear + index,
    narration: [`Line ${index} one`, `Line ${index} two`],
    spriteKey: `event-${index}`,
    imageUrl: null,
    isProjected,
  }))
}

function makeResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('fetchEraEvents', () => {
  it('sends the user token and returns validated events', async () => {
    const events = makeEvents()
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      makeResponse({ era: '2006-2016', events }),
    )

    await expect(
      fetchEraEvents('2006-2016', 'user-access-token', {
        apiBaseUrl: 'http://localhost:3000/',
        fetcher,
      }),
    ).resolves.toEqual(events)

    expect(fetcher).toHaveBeenCalledOnce()
    expect(fetcher.mock.calls[0][0]).toBe(
      'http://localhost:3000/api/eras/2006-2016/events',
    )
    expect(fetcher.mock.calls[0][1]?.headers).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer user-access-token',
    })
  })

  it('does not expose server details for unauthenticated responses', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('internal auth details', { status: 401 }))

    await expect(
      fetchEraEvents('2006-2016', 'expired-token', { fetcher }),
    ).rejects.toMatchObject({
      name: 'EraEventsRequestError',
      userMessage: 'Votre session a expiré. Reconnectez-vous puis réessayez.',
    })
  })

  it('rejects events that do not match the requested era', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      makeResponse({ era: '2016-2026', events: makeEvents('2016-2026') }),
    )

    await expect(
      fetchEraEvents('2006-2016', 'user-access-token', { fetcher }),
    ).rejects.toBeInstanceOf(EraEventsRequestError)
  })
})
