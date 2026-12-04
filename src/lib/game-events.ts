import { z } from 'zod'
import { ERAS, type Era } from './era'
import type { HistoricalEvent } from '../types'

const ERA_YEAR_RANGES: Record<Era, readonly [number, number]> = {
  '2006-2016': [2006, 2016],
  '2016-2026': [2016, 2026],
  '2026-2036': [2026, 2036],
  '2036-2046': [2036, 2046],
}

const PROJECTED_ERAS = new Set<Era>(['2026-2036', '2036-2046'])

const httpUrlSchema = z
  .url()
  .refine((value) => /^https?:\/\//i.test(value), 'Image URL must be http(s).')

const eventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    era: z.enum(ERAS),
    isGood: z.boolean(),
    year: z.number().int().min(2006).max(2046),
    narration: z.array(z.string().min(1).max(140)).min(2).max(4),
    spriteKey: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    imageUrl: httpUrlSchema.nullable(),
    isProjected: z.boolean(),
  })
  .strict()
  .superRefine((event, context) => {
    const [startYear, endYear] = ERA_YEAR_RANGES[event.era]
    if (event.year < startYear || event.year > endYear) {
      context.addIssue({
        code: 'custom',
        path: ['year'],
        message: 'Event year does not match its era.',
      })
    }

    if (event.isProjected !== PROJECTED_ERAS.has(event.era)) {
      context.addIssue({
        code: 'custom',
        path: ['isProjected'],
        message: 'Projection status does not match its era.',
      })
    }
  })

const eventsResponseSchema = z
  .object({
    era: z.enum(ERAS),
    events: z.array(eventSchema).min(4).max(6),
  })
  .strict()
  .superRefine((response, context) => {
    response.events.forEach((event, index) => {
      if (event.era !== response.era) {
        context.addIssue({
          code: 'custom',
          path: ['events', index, 'era'],
          message: 'Event era does not match the response era.',
        })
      }
    })
  })

export class EraEventsRequestError extends Error {
  constructor(readonly userMessage: string) {
    super(userMessage)
    this.name = 'EraEventsRequestError'
  }
}

export interface FetchEraEventsOptions {
  apiBaseUrl?: string
  fetcher?: typeof fetch
  signal?: AbortSignal
}

export async function fetchEraEvents(
  era: Era,
  accessToken: string,
  options: FetchEraEventsOptions = {},
): Promise<HistoricalEvent[]> {
  if (!accessToken) {
    throw new EraEventsRequestError('Une session active est nécessaire.')
  }

  const apiBaseUrl = getApiBaseUrl(options.apiBaseUrl)
  const fetcher = options.fetcher ?? fetch
  const response = await fetcher(
    `${apiBaseUrl}/api/eras/${encodeURIComponent(era)}/events`,
    {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      signal: options.signal,
    },
  )

  if (response.status === 401) {
    throw new EraEventsRequestError(
      'Votre session a expiré. Reconnectez-vous puis réessayez.',
    )
  }

  if (!response.ok) {
    throw new EraEventsRequestError(
      'Impossible de charger les événements. Réessayez.',
    )
  }

  const parsed = eventsResponseSchema.safeParse(await response.json())
  if (!parsed.success || parsed.data.era !== era) {
    throw new EraEventsRequestError(
      'La réponse des événements est invalide. Réessayez.',
    )
  }

  return parsed.data.events
}

function getApiBaseUrl(configuredUrl?: string): string {
  const url = configuredUrl?.trim() || import.meta.env.VITE_API_BASE_URL?.trim()
  if (url) {
    return url.replace(/\/+$/, '')
  }

  return import.meta.env.DEV ? 'http://localhost:3000' : ''
}
