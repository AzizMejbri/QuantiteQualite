import { describe, expect, it } from 'vitest'
import { ERAS, isEra } from './era'

describe('isEra', () => {
  it('accepts every supported era', () => {
    for (const era of ERAS) {
      expect(isEra(era)).toBe(true)
    }
  })

  it('rejects an unknown string', () => {
    expect(isEra('1996-2006')).toBe(false)
  })

  it('rejects non-string values', () => {
    expect(isEra(42)).toBe(false)
    expect(isEra(undefined)).toBe(false)
  })
})

describe('era contract', () => {
  it('keeps the ordered era list immutable', () => {
    expect(Object.isFrozen(ERAS)).toBe(true)
  })
})
