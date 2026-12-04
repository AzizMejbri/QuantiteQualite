import { describe, expect, it } from 'vitest'
import { getServerEnv } from './env.js'

describe('getServerEnv', () => {
  it('uses the default port and requires a valid client origin', () => {
    expect(
      getServerEnv({ CLIENT_ORIGIN: 'http://localhost:5173' }),
    ).toEqual({
      port: 3000,
      clientOrigin: 'http://localhost:5173',
    })
  })

  it('accepts a configured port', () => {
    expect(
      getServerEnv({
        PORT: '3100',
        CLIENT_ORIGIN: 'https://game.example',
      }).port,
    ).toBe(3100)
  })

  it.each([
    {},
    { CLIENT_ORIGIN: 'not-a-url' },
    { CLIENT_ORIGIN: 'https://game.example/path' },
    { CLIENT_ORIGIN: 'file://game.example' },
    { PORT: '0', CLIENT_ORIGIN: 'http://localhost:5173' },
    { PORT: 'not-a-number', CLIENT_ORIGIN: 'http://localhost:5173' },
  ])('rejects invalid server configuration', (env) => {
    expect(() => getServerEnv(env)).toThrow('Invalid server environment')
  })
})
