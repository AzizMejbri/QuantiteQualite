import { z } from 'zod'
import { ERAS, type Era } from './era'
import type { HistoricalEvent } from '../types'

const yearRanges = {
  '2006-2016': [2006, 2016],
  '2016-2026': [2016, 2026],
  '2026-2036': [2026, 2036],
  '2036-2046': [2036, 2046],
} as const

const historicalEventSchema = z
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

const eraEventsResponseSchema = z
  .object({
    era: z.enum(ERAS),
    events: z.array(historicalEventSchema),
  })
  .strict()
  .superRefine(({ era, events }, context) => {
    if (events.length > 0 && (events.length < 4 || events.length > 6)) {
      context.addIssue({
        code: 'custom',
        path: ['events'],
        message: 'A non-empty era must contain four to six events.',
      })
    }

    events.forEach((event, index) => {
      if (event.era !== era) {
        context.addIssue({
          code: 'custom',
          path: ['events', index, 'era'],
          message: 'Event era must match the response era.',
        })
      }

      const [firstYear, lastYear] = yearRanges[era]
      if (event.year < firstYear || event.year > lastYear) {
        context.addIssue({
          code: 'custom',
          path: ['events', index, 'year'],
          message: 'Event year must fall within its era.',
        })
      }

      if (event.year >= 2027 && !event.isProjected) {
        context.addIssue({
          code: 'custom',
          path: ['events', index, 'isProjected'],
          message: 'Future events must be marked as projected.',
        })
      }

      if (
        event.isProjected &&
        (!event.description.startsWith('Scénario simulé :') ||
          event.narration.some((line) => !line.startsWith('Scénario simulé')))
      ) {
        context.addIssue({
          code: 'custom',
          path: ['events', index, 'isProjected'],
          message: 'Projected events must be clearly labelled in all narration.',
        })
      }

      if (index > 0 && event.year < events[index - 1].year) {
        context.addIssue({
          code: 'custom',
          path: ['events', index, 'year'],
          message: 'Events must be ordered chronologically.',
        })
      }
    })
  })

export class EraEventsError extends Error {}

interface FetchEraEventsOptions {
  baseUrl?: string
  fetcher?: typeof fetch
}

export async function fetchEraEvents(
  era: Era,
  accessToken: string,
  options: FetchEraEventsOptions = {},
): Promise<HistoricalEvent[]> {
  const baseUrl = (options.baseUrl ?? import.meta.env.VITE_API_BASE_URL)?.trim()

  if (!baseUrl) {
    throw new EraEventsError(
      'Le serveur des archives est indisponible. Vérifiez la configuration.',
    )
  }

  if (!accessToken.trim()) {
    throw new EraEventsError('Votre session est expirée. Reconnectez-vous.')
  }

  let response: Response

  try {
    const url = new URL(
      `api/eras/${encodeURIComponent(era)}/events`,
      `${baseUrl.replace(/\/+$/, '')}/`,
    )
    response = await (options.fetcher ?? fetch)(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  } catch {
    throw new EraEventsError(
      'Impossible de joindre le serveur des archives. Vérifiez votre connexion.',
    )
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new EraEventsError('Votre session est expirée. Reconnectez-vous.')
    }

    throw new EraEventsError(
      'Les archives ne peuvent pas être chargées pour le moment.',
    )
  }

  let payload: unknown

  try {
    payload = await response.json()
  } catch {
    throw new EraEventsError('Le serveur a renvoyé une réponse illisible.')
  }

  const result = eraEventsResponseSchema.safeParse(payload)
  if (!result.success || result.data.era !== era) {
    throw new EraEventsError(
      'Les archives reçues ne correspondent pas à cette époque.',
    )
  }

  return result.data.events
}
