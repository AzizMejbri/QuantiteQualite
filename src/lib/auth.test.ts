import { AuthError, type SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import {
  AuthenticationError,
  authErrorMessage,
  signIn,
  signOut,
  signUp,
} from './auth'

function createClient(auth: Record<string, unknown>): SupabaseClient {
  return { auth } as unknown as SupabaseClient
}

function authError(code: string): AuthError {
  return new AuthError('provider detail', 400, code)
}

describe('authErrorMessage', () => {
  it('maps a known Supabase error code to French copy', () => {
    expect(authErrorMessage('invalid_credentials')).toBe(
      'Email ou mot de passe incorrect.',
    )
  })

  it('falls back to a safe message for an unknown code', () => {
    expect(authErrorMessage('unexpected_failure')).toBe(
      'Authentification impossible. Réessayez.',
    )
  })

  it('falls back to a safe message when no code is present', () => {
    expect(authErrorMessage(undefined)).toBe(
      'Authentification impossible. Réessayez.',
    )
  })
})

describe('signIn', () => {
  it('trims the email and resolves on success', async () => {
    const signInWithPassword = vi.fn(async () => ({
      data: { user: null, session: null },
      error: null,
    }))

    await signIn(
      createClient({ signInWithPassword }),
      '  aria@example.com ',
      'secret1',
    )

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'aria@example.com',
      password: 'secret1',
    })
  })

  it('throws a safe AuthenticationError on invalid credentials', async () => {
    const signInWithPassword = vi.fn(async () => ({
      data: { user: null, session: null },
      error: authError('invalid_credentials'),
    }))

    const operation = signIn(
      createClient({ signInWithPassword }),
      'aria@example.com',
      'wrong',
    )

    await expect(operation).rejects.toMatchObject({
      name: 'AuthenticationError',
      code: 'invalid_credentials',
      message: 'Email ou mot de passe incorrect.',
    })
  })

  it('does not expose the provider error message', async () => {
    const signInWithPassword = vi.fn(async () => ({
      data: { user: null, session: null },
      error: authError('unexpected_failure'),
    }))

    await expect(
      signIn(createClient({ signInWithPassword }), 'aria@example.com', 'secret1'),
    ).rejects.toMatchObject({
      message: 'Authentification impossible. Réessayez.',
    })
  })

  it('handles an error without a code', async () => {
    const signInWithPassword = vi.fn(async () => ({
      data: { user: null, session: null },
      error: new AuthError('provider detail'),
    }))

    await expect(
      signIn(createClient({ signInWithPassword }), 'aria@example.com', 'secret1'),
    ).rejects.toMatchObject({
      code: 'unknown',
      message: 'Authentification impossible. Réessayez.',
    })
  })
})

describe('signUp', () => {
  it('sends the trimmed display name as user metadata', async () => {
    const signUpMock = vi.fn(async () => ({
      data: { user: { id: 'user-1' }, session: null },
      error: null,
    }))

    const result = await signUp(
      createClient({ signUp: signUpMock }),
      ' aria@example.com ',
      'secret1',
      '  Aria  ',
    )

    expect(result).toEqual({ needsEmailConfirmation: true })
    expect(signUpMock).toHaveBeenCalledWith({
      email: 'aria@example.com',
      password: 'secret1',
      options: { data: { display_name: 'Aria' } },
    })
  })

  it('reports that no confirmation is needed when a session is returned', async () => {
    const signUpMock = vi.fn(async () => ({
      data: { user: { id: 'user-1' }, session: { access_token: 'token' } },
      error: null,
    }))

    await expect(
      signUp(
        createClient({ signUp: signUpMock }),
        'aria@example.com',
        'secret1',
        'Aria',
      ),
    ).resolves.toEqual({ needsEmailConfirmation: false })
  })

  it('rejects a blank display name before calling Supabase', async () => {
    const signUpMock = vi.fn()

    await expect(
      signUp(
        createClient({ signUp: signUpMock }),
        'aria@example.com',
        'secret1',
        '   ',
      ),
    ).rejects.toMatchObject({ code: 'display-name-required' })
    expect(signUpMock).not.toHaveBeenCalled()
  })

  it('rejects a display name longer than 50 characters', async () => {
    const signUpMock = vi.fn()

    await expect(
      signUp(
        createClient({ signUp: signUpMock }),
        'aria@example.com',
        'secret1',
        'a'.repeat(51),
      ),
    ).rejects.toBeInstanceOf(AuthenticationError)
    expect(signUpMock).not.toHaveBeenCalled()
  })

  it('maps a weak password error', async () => {
    const signUpMock = vi.fn(async () => ({
      data: { user: null, session: null },
      error: authError('weak_password'),
    }))

    await expect(
      signUp(
        createClient({ signUp: signUpMock }),
        'aria@example.com',
        '123',
        'Aria',
      ),
    ).rejects.toMatchObject({
      message: 'Le mot de passe est trop faible (6 caractères minimum).',
    })
  })

  it('handles an error without a code', async () => {
    const signUpMock = vi.fn(async () => ({
      data: { user: null, session: null },
      error: new AuthError('provider detail'),
    }))

    await expect(
      signUp(
        createClient({ signUp: signUpMock }),
        'aria@example.com',
        'secret1',
        'Aria',
      ),
    ).rejects.toMatchObject({ code: 'unknown' })
  })
})

describe('signOut', () => {
  it('resolves when Supabase signs the user out', async () => {
    const signOutMock = vi.fn(async () => ({ error: null }))

    await expect(
      signOut(createClient({ signOut: signOutMock })),
    ).resolves.toBeUndefined()
  })

  it('throws a safe error when sign-out fails', async () => {
    const signOutMock = vi.fn(async () => ({
      error: authError('unexpected_failure'),
    }))

    await expect(
      signOut(createClient({ signOut: signOutMock })),
    ).rejects.toMatchObject({
      message: 'Déconnexion impossible. Réessayez.',
    })
  })

  it('handles a sign-out error without a code', async () => {
    const signOutMock = vi.fn(async () => ({
      error: new AuthError('provider detail'),
    }))

    await expect(
      signOut(createClient({ signOut: signOutMock })),
    ).rejects.toMatchObject({ code: 'unknown' })
  })
})
