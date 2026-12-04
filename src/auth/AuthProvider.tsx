import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase as defaultClient } from '../lib/supabase'
import {
  resendConfirmation as resendConfirmationAction,
  signIn as signInAction,
  signOut as signOutAction,
  signUp as signUpAction,
  type SignUpResult,
} from '../lib/auth'
import { useGameStore } from '../store/useGameStore'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  client: SupabaseClient
  session: Session | null
  status: AuthStatus
  signIn: (email: string, password: string) => Promise<void>
  signUp: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<SignUpResult>
  signOut: () => Promise<void>
  resendConfirmation: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

interface AuthProviderProps {
  children: ReactNode
  client?: SupabaseClient
  redirectTo?: string
}

function defaultConfirmationRedirect(): string {
  return `${window.location.origin}/login`
}

export function AuthProvider({
  children,
  client = defaultClient,
  redirectTo,
}: AuthProviderProps) {
  const confirmationRedirect = redirectTo ?? defaultConfirmationRedirect()
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const resetGame = useGameStore((state) => state.reset)

  useEffect(() => {
    let active = true

    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) {
          return
        }

        const nextSession = error ? null : data.session
        setSession(nextSession)
        setStatus(nextSession ? 'authenticated' : 'anonymous')

        if (!nextSession) {
          resetGame()
        }
      })
      .catch(() => {
        if (!active) {
          return
        }

        setSession(null)
        setStatus('anonymous')
        resetGame()
      })

    const { data } = client.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) {
          return
        }

        setSession(nextSession)
        setStatus(nextSession ? 'authenticated' : 'anonymous')

        if (!nextSession) {
          resetGame()
        }
      },
    )

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [client, resetGame])

  const signIn = useCallback(
    (email: string, password: string) => signInAction(client, email, password),
    [client],
  )

  const signUp = useCallback(
    (email: string, password: string, displayName: string) =>
      signUpAction(
        client,
        email,
        password,
        displayName,
        confirmationRedirect,
      ),
    [client, confirmationRedirect],
  )

  const resendConfirmation = useCallback(
    (email: string) =>
      resendConfirmationAction(client, email, confirmationRedirect),
    [client, confirmationRedirect],
  )

  const signOut = useCallback(async () => {
    await signOutAction(client)
    resetGame()
  }, [client, resetGame])

  const value = useMemo<AuthContextValue>(
    () => ({
      client,
      session,
      status,
      signIn,
      signUp,
      signOut,
      resendConfirmation,
    }),
    [
      client,
      session,
      status,
      signIn,
      signUp,
      signOut,
      resendConfirmation,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }

  return context
}
