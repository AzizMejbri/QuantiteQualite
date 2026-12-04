import { act, render, screen } from '@testing-library/react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../auth/AuthProvider'
import { usePlayerData } from './usePlayerData'
import type { GameProgress, Profile } from '../types'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const TIMESTAMP = '2026-12-04T00:00:00Z'

const profile: Profile = {
  id: USER_ID,
  display_name: 'Aria',
  created_at: TIMESTAMP,
  updated_at: TIMESTAMP,
}

const progress: GameProgress = {
  user_id: USER_ID,
  current_era: 'intro',
  puzzle_solved: false,
  unlocked_eras: [],
  completed: false,
  chips: 100,
  wager_wins: 0,
  wager_attempts: 0,
  updated_at: TIMESTAMP,
}

interface QueryResult {
  data: unknown
  error: { message: string } | null
}

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (error: unknown) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return { promise, resolve, reject }
}

function makeSession(): Session {
  return {
    access_token: 'token',
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    user: { id: USER_ID },
  } as unknown as Session
}

interface DeferredQuery {
  select: () => DeferredQuery
  eq: () => DeferredQuery
  maybeSingle: () => Promise<QueryResult>
}

function createDeferredClient() {
  const profileResponse = deferred<QueryResult>()
  const progressResponse = deferred<QueryResult>()

  function createQuery(response: Promise<QueryResult>): DeferredQuery {
    const query: DeferredQuery = {
      select: () => query,
      eq: () => query,
      maybeSingle: () => response,
    }

    return query
  }

  const client = {
    auth: {
      getSession: async () => ({ data: { session: makeSession() }, error: null }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => undefined } },
      }),
    },
    from: (table: string) =>
      createQuery(
        table === 'profiles' ? profileResponse.promise : progressResponse.promise,
      ),
  } as unknown as SupabaseClient

  return { client, profileResponse, progressResponse }
}

function Probe() {
  const { status } = usePlayerData()

  return <p>{status}</p>
}

describe('usePlayerData', () => {
  it('ignores resolved player data after unmount', async () => {
    const { client, profileResponse, progressResponse } =
      createDeferredClient()
    const view = render(
      <AuthProvider client={client}>
        <Probe />
      </AuthProvider>,
    )

    expect(await screen.findByText('loading')).toBeTruthy()
    view.unmount()

    await act(async () => {
      profileResponse.resolve({ data: profile, error: null })
      progressResponse.resolve({ data: progress, error: null })
      await Promise.all([profileResponse.promise, progressResponse.promise])
    })

    expect(view.container.innerHTML).toBe('')
  })

  it('ignores a failed player-data load after unmount', async () => {
    const { client, profileResponse, progressResponse } =
      createDeferredClient()
    const view = render(
      <AuthProvider client={client}>
        <Probe />
      </AuthProvider>,
    )

    expect(await screen.findByText('loading')).toBeTruthy()
    view.unmount()

    await act(async () => {
      profileResponse.resolve({ data: profile, error: null })
      progressResponse.reject(new Error('offline'))
      await expect(progressResponse.promise).rejects.toThrow('offline')
    })

    expect(view.container.innerHTML).toBe('')
  })
})
