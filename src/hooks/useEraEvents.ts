import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { EraEventsError, fetchEraEvents } from '../lib/era-events'
import type { Era } from '../lib/era'
import type { HistoricalEvent } from '../types'

export type EraEventsStatus = 'loading' | 'empty' | 'ready' | 'error'

interface EraEventsState {
  status: EraEventsStatus
  events: HistoricalEvent[]
  error: string | null
  retry: () => void
}

export function useEraEvents(era: Era): EraEventsState {
  const { session } = useAuth()
  const [status, setStatus] = useState<EraEventsStatus>('loading')
  const [events, setEvents] = useState<HistoricalEvent[]>([])
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const accessToken = session?.access_token ?? ''

  const retry = useCallback(() => {
    setRetryCount((count) => count + 1)
  }, [])

  useEffect(() => {
    let active = true
    setStatus('loading')
    setError(null)
    setEvents([])

    void fetchEraEvents(era, accessToken)
      .then((loadedEvents) => {
        if (!active) {
          return
        }

        setEvents(loadedEvents)
        setStatus(loadedEvents.length === 0 ? 'empty' : 'ready')
      })
      .catch((loadError: unknown) => {
        if (!active) {
          return
        }

        setEvents([])
        setError(
          loadError instanceof EraEventsError
            ? loadError.message
            : 'Une erreur inattendue empêche le chargement des archives.',
        )
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [accessToken, era, retryCount])

  return { status, events, error, retry }
}
