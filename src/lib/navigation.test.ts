import { describe, expect, it } from 'vitest'
import { readLockedEra, readLoginRedirect } from './navigation'

describe('readLoginRedirect', () => {
  it('returns the stored local path', () => {
    expect(readLoginRedirect({ from: '/era/2016-2026' })).toBe(
      '/era/2016-2026',
    )
  })

  it('defaults to the title screen without router state', () => {
    expect(readLoginRedirect(null)).toBe('/')
    expect(readLoginRedirect({})).toBe('/')
    expect(readLoginRedirect('not-a-state')).toBe('/')
  })

  it('rejects absolute and protocol-relative destinations', () => {
    expect(readLoginRedirect({ from: 'https://evil.example' })).toBe('/')
    expect(readLoginRedirect({ from: '//evil.example' })).toBe('/')
    expect(readLoginRedirect({ from: '/\\evil.example' })).toBe('/')
  })

  it('rejects a redirect back to the login page', () => {
    expect(readLoginRedirect({ from: '/login' })).toBe('/')
    expect(readLoginRedirect({ from: '/login?from=x' })).toBe('/')
    expect(readLoginRedirect({ from: '/login/reset' })).toBe('/')
  })
})

describe('readLockedEra', () => {
  it('returns a valid era from the redirect state', () => {
    expect(readLockedEra({ lockedEra: '2036-2046' })).toBe('2036-2046')
  })

  it('ignores unknown eras and malformed state', () => {
    expect(readLockedEra({ lockedEra: '1996-2006' })).toBeNull()
    expect(readLockedEra({})).toBeNull()
    expect(readLockedEra(undefined)).toBeNull()
  })
})
