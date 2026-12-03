import { describe, expect, it } from 'vitest'
import { getSupabaseEnv } from './env'

const validSource = {
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
}

describe('getSupabaseEnv', () => {
  it('returns the Supabase URL and key', () => {
    expect(getSupabaseEnv(validSource)).toEqual({
      url: 'https://example.supabase.co',
      key: 'sb_publishable_test',
    })
  })

  it('throws when both values are missing', () => {
    expect(() => getSupabaseEnv({})).toThrow(/url, key/)
  })

  it('throws when the URL is malformed', () => {
    expect(() =>
      getSupabaseEnv({ ...validSource, VITE_SUPABASE_URL: 'not-a-url' }),
    ).toThrow(/Invalid Supabase environment: url/)
  })
})
