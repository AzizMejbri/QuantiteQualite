import type { Server } from 'node:http'
import { once } from 'node:events'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from './app.js'

const config = {
  port: 3000,
  clientOrigin: 'http://localhost:5173',
  supabaseUrl: 'https://example.supabase.co',
  supabaseAnonKey: 'test-publishable-key',
  openAiModel: 'gpt-4o-mini',
}
const oversizedBody = JSON.stringify({ payload: 'x'.repeat(16_384) })

let server: Server

beforeEach(async () => {
  server = createApp(config).listen(0)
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
})

async function fetchServer(path: string, init?: RequestInit): Promise<Response> {
  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('Test server is not listening on a TCP port.')
  }

  return fetch(`http://127.0.0.1:${address.port}${path}`, init)
}
