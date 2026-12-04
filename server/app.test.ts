import type { Server } from 'node:http'
import { once } from 'node:events'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app.js'

const config = {
  port: 3000,
  clientOrigin: 'http://localhost:5173',
}
const oversizedBody = JSON.stringify({ payload: 'x'.repeat(16_384) })

let server: Server

beforeEach(async () => {
  server = createApp(config, {
    clientFactory: () => createAuthClient(),
  }).listen(0)
  await once(server, 'listening')
})

afterEach(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

describe('createApp', () => {
  it('serves a health check and allows the configured client origin', async () => {
    const response = await fetchServer('/health', {
      headers: { Origin: config.clientOrigin },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('access-control-allow-origin')).toBe(
      config.clientOrigin,
    )
    await expect(response.json()).resolves.toEqual({ status: 'ok' })
  })

  it('does not allow an unconfigured client origin', async () => {
    const response = await fetchServer('/health', {
      headers: { Origin: 'https://untrusted.example' },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('allows browser preflight requests for the bearer-token event API', async () => {
    const response = await fetchServer('/api/eras/2006-2016/events', {
      method: 'OPTIONS',
      headers: {
        Origin: config.clientOrigin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization',
      },
    })

    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(
      config.clientOrigin,
    )
    expect(
      response.headers.get('access-control-allow-headers')?.toLowerCase(),
    ).toContain('authorization')
  })

  it('returns a safe JSON response for unknown routes', async () => {
    const response = await fetchServer('/unknown')

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'not_found', message: 'Route not found.' },
    })
  })

  it('returns a safe client error for malformed JSON', async () => {
    const response = await fetchServer('/health', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'malformed_json',
        message: 'Request body must contain valid JSON.',
      },
    })
  })

  it('rejects request bodies above the configured limit', async () => {
    const response = await fetchServer('/health', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversizedBody,
    })

    expect(response.status).toBe(413)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'payload_too_large',
        message: 'Request body exceeds the allowed size.',
      },
    })
  })

  it('requires a valid Supabase bearer token for era events', async () => {
    const response = await fetchServer('/api/eras/2006-2016/events')

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'unauthorized',
        message: 'A valid bearer token is required.',
      },
    })
  })

  it('rejects an invalid Supabase bearer token', async () => {
    const response = await fetchServer('/api/eras/2006-2016/events', {
      headers: { Authorization: 'Bearer invalid-token' },
    })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'unauthorized' },
    })
  })

  it('rejects invalid era identifiers', async () => {
    const response = await fetchServer('/api/eras/unknown/events', {
      headers: { Authorization: 'Bearer valid-token' },
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'invalid_era',
        message: 'Era must be one of the supported game eras.',
      },
    })
  })

  it('returns the typed curated event contract for an authenticated player', async () => {
    const response = await fetchServer('/api/eras/2006-2016/events', {
      headers: { Authorization: 'Bearer valid-token' },
    })
    const body = (await response.json()) as {
      era: string
      events: Array<Record<string, unknown>>
    }

    expect(response.status).toBe(200)
    expect(body.era).toBe('2006-2016')
    expect(body.events.length).toBeGreaterThanOrEqual(4)
    expect(Object.keys(body.events[0]).sort()).toEqual(
      [
        'description',
        'era',
        'id',
        'isGood',
        'isProjected',
        'narration',
        'spriteKey',
        'title',
        'year',
      ].sort(),
    )
  })
})

async function fetchServer(path: string, init?: RequestInit): Promise<Response> {
  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('Test server is not listening on a TCP port.')
  }

  return fetch(`http://127.0.0.1:${address.port}${path}`, init)
}

function createAuthClient(): SupabaseClient {
  const getUser = vi.fn(async (accessToken?: string) => {
    if (accessToken !== 'valid-token') {
      return {
        data: { user: null },
        error: { message: 'Invalid token.' },
      }
    }

    return {
      data: { user: { id: '11111111-1111-4111-8111-111111111111' } as User },
      error: null,
    }
  })

  return {
    auth: { getUser },
  } as unknown as SupabaseClient
}
