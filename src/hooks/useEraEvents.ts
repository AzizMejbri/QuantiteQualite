import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { toUserMessage } from '../lib/errors'
import {
  EraEventsRequestError,
  fetchEraEvents,
} from '../lib/game-events'
import type { Era } from '../lib/era'
import type { HistoricalEvent } from '../types'

export type EraEventsStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface EraEventsState {
  status: EraEventsStatus
  events: HistoricalEvent[]
  error: string | null
  retry: () => void
}

export function useEraEvents(era: Era | null): EraEventsState {
  const { session } = useAuth()
  const accessToken = session?.access_token ?? null
  const [status, setStatus] = useState<EraEventsStatus>('idle')
  const [events, setEvents] = useState<HistoricalEvent[]>([])
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!era || !accessToken) {
      setEvents([])
      setError(null)
      setStatus('idle')
      return
    }

    const controller = new AbortController()
    let active = true
    setEvents([])
    setError(null)
    setStatus('loading')

    void fetchEraEvents(era, accessToken, { signal: controller.signal })
      .then((loadedEvents) => {
        if (active) {
          setEvents(loadedEvents)
          setStatus('ready')
        }
      })
      .catch((requestError: unknown) => {
        if (!active || controller.signal.aborted) {
          return
        }

        setError(
          requestError instanceof EraEventsRequestError
            ? requestError.userMessage
            : toUserMessage(requestError),
        )
        setStatus('error')
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [accessToken, era, retryCount])

  const retry = useCallback(() => {
    setRetryCount((count) => count + 1)
  }, [])

  return { status, events, error, retry }
}
