import { act, render, renderHook } from '@testing-library/react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { AuthProvider, useAuth } from './AuthProvider'

function makeSession(): Session {
  return {
    access_token: 'token',
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    user: { id: '11111111-1111-4111-8111-111111111111' },
  } as unknown as Session
}

function createControllableClient() {
  let listener:
    | ((event: string, session: Session | null) => void)
    | null = null
  const client = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: (
        callback: (event: string, session: Session | null) => void,
      ) => {
        listener = callback

        return {
          data: {
            subscription: {
              unsubscribe: () => undefined,
            },
          },
        }
      },
    },
  } as unknown as SupabaseClient

  return {
    client,
    emit: (session: Session | null) => listener?.('SIGNED_IN', session),
  }
}

function createRejectingSessionClient() {
  let rejectSession: ((error: Error) => void) | null = null

  const client = {
    auth: {
      getSession: () =>
        new Promise((_resolve, reject) => {
          rejectSession = reject
        }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => undefined } },
      }),
    },
  } as unknown as SupabaseClient

  return {
    client,
    reject: (error: Error) => rejectSession?.(error),
  }
}

describe('AuthProvider', () => {
  it('requires an AuthProvider around useAuth', () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth must be used inside an AuthProvider',
    )
  })

  it('ignores auth events after unmount', async () => {
    const { client, emit } = createControllableClient()
    const { unmount } = render(
      <AuthProvider client={client}>
        <p>child</p>
      </AuthProvider>,
    )

    await act(async () => {
      await Promise.resolve()
    })
    unmount()

    expect(() => emit(makeSession())).not.toThrow()
  })

  it('ignores a session failure that arrives after unmount', async () => {
    const { client, reject } = createRejectingSessionClient()
    const { unmount } = render(
      <AuthProvider client={client}>
        <p>child</p>
      </AuthProvider>,
    )

    unmount()

    await act(async () => {
      expect(() => reject(new Error('offline'))).not.toThrow()
    })
  })
})
