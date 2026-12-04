import { describe, expect, it } from 'vitest'
import { AuthenticationError } from './auth'
import { PersistenceError } from './persistence'
import { toUserMessage } from './errors'

describe('toUserMessage', () => {
  it('returns the safe authentication message', () => {
    expect(
      toUserMessage(new AuthenticationError('invalid_credentials', 'Safe auth')),
    ).toBe('Safe auth')
  })

  it('returns the safe persistence message', () => {
    expect(
      toUserMessage(new PersistenceError('profile-load', 'Safe profile')),
    ).toBe('Safe profile')
  })

  it('hides unexpected error details', () => {
    expect(toUserMessage(new Error('database password leaked'))).toBe(
      'Une erreur inattendue est survenue. Réessayez.',
    )
    expect(toUserMessage('raw failure')).toBe(
      'Une erreur inattendue est survenue. Réessayez.',
    )
  })
})
