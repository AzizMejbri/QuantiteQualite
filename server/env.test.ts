import { describe, expect, it } from 'vitest'
import { getServerEnv } from './env.js'

const validSupabaseEnv = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'test-publishable-key',
}

describe('getServerEnv', () => {
  it('uses the default port with valid Supabase and client configuration', () => {
    expect(getServerEnv({
      ...validSupabaseEnv,
      CLIENT_ORIGIN: 'http://localhost:5173',
    })).toEqual({
      port: 3000,
      clientOrigin: 'http://localhost:5173',
      supabaseUrl: validSupabaseEnv.SUPABASE_URL,
      supabaseAnonKey: validSupabaseEnv.SUPABASE_ANON_KEY,
      openAiApiKey: undefined,
      openAiModel: 'gpt-4o-mini',
    })
  })

  it('accepts a configured port', () => {
    const config = getServerEnv({
      ...validSupabaseEnv,
      PORT: '3100',
      CLIENT_ORIGIN: 'https://game.example',
      OPENAI_API_KEY: 'test-api-key',
      OPENAI_MODEL: 'custom-model',
    })

    expect(config.port).toBe(3100)
    expect(config.openAiApiKey).toBe('test-api-key')
    expect(config.openAiModel).toBe('custom-model')
  })

  it.each([
    {},
    { ...validSupabaseEnv, CLIENT_ORIGIN: 'not-a-url' },
    { ...validSupabaseEnv, CLIENT_ORIGIN: 'https://game.example/path' },
    { ...validSupabaseEnv, CLIENT_ORIGIN: 'file://game.example' },
    { ...validSupabaseEnv, PORT: '0', CLIENT_ORIGIN: 'http://localhost:5173' },
    {
      ...validSupabaseEnv,
      PORT: 'not-a-number',
      CLIENT_ORIGIN: 'http://localhost:5173',
    },
    { CLIENT_ORIGIN: 'http://localhost:5173' },
  ])('rejects invalid server configuration', (env) => {
    expect(() => getServerEnv(env)).toThrow('Invalid server environment')
  })
})
