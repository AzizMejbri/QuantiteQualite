import type { Era } from './era'
import { historicalEventsResponseSchema } from './historical-event-schema'
import type { HistoricalEvent } from '../types'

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

  const parsed = historicalEventsResponseSchema.safeParse(await response.json())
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
