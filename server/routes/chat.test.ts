import type { Server } from 'node:http'
import { once } from 'node:events'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.js'
import type { ServerEnv } from '../env.js'
import type { ChatStreamFactory } from './chat.js'
import type { SupabaseClientFactory } from '../supabase.js'

const config: ServerEnv = {
  port: 3000,
  clientOrigin: 'http://localhost:5173',
  supabaseUrl: 'https://example.supabase.co',
  supabaseAnonKey: 'test-publishable-key',
  openAiApiKey: 'test-openai-key',
  openAiModel: 'test-model',
}
const eventRow = {
  id: 'evt-2007-iphone',
  title: 'The iPhone arrives',
  description: 'A touchscreen phone combines communication and internet access.',
  era: '2006-2016',
  is_good: true,
  year: 2007,
  narration: ['A new phone makes headlines.', 'Pocket internet spreads.'],
  sprite_key: 'smartphone',
  image_url: null,
  entry: null,
  is_projected: false,
}

interface QueryResult {
  data: unknown
  error: { message: string } | null
}

class FakeQuery {
  readonly selectedColumns: string[] = []
  readonly filters: Array<[string, string]> = []
  readonly select = vi.fn((columns: string) => {
    this.selectedColumns.push(columns)
    return this
  })
  readonly eq = vi.fn((column: string, value: string) => {
    this.filters.push([column, value])
    return this
  })
  readonly maybeSingle = vi.fn(async () => this.result)

  constructor(private readonly result: QueryResult) {}
}

interface FakeClient {
  factory: SupabaseClientFactory
  from: ReturnType<typeof vi.fn>
  getUser: ReturnType<typeof vi.fn>
  query: FakeQuery
}

function createFakeClient(
  result: QueryResult = { data: eventRow, error: null },
  authenticated = true,
): FakeClient {
  const query = new FakeQuery(result)
  const from = vi.fn((_table: string) => query)
  const getUser = vi.fn(async (_token: string) => ({
    data: { user: authenticated ? { id: 'authenticated-user' } : null },
    error: authenticated ? null : { message: 'invalid token' },
  }))
  const client = { auth: { getUser }, from } as unknown as SupabaseClient
  const factory: SupabaseClientFactory = vi.fn((_token: string) => client)

  return { factory, from, getUser, query }
}

let server: Server
let fake: FakeClient
let streamFactory: ReturnType<typeof vi.fn<ChatStreamFactory>>

beforeEach(async () => {
  fake = createFakeClient()
  streamFactory = vi.fn(
    () =>
      new ReadableStream({
        start(controller) {
          controller.close()
        },
      }),
  )
  server = createApp(config, {
    clientFactory: (token) => fake.factory(token),
    chatStreamFactory: streamFactory,
  }).listen(0)
  await once(server, 'listening')
})

afterEach(async () => {
  await closeServer(server)
})

describe('POST /api/chat', () => {
  it('authenticates, validates the selected event, and streams an SDK response', async () => {
    const response = await request(validBody, 'valid-token')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/event-stream')
    expect(fake.factory).toHaveBeenCalledWith('valid-token')
    expect(fake.getUser).toHaveBeenCalledWith('valid-token')
    expect(fake.from).toHaveBeenCalledWith('game_events')
    expect(fake.query.selectedColumns).toEqual([
      'id,title,description,era,is_good,year,narration,sprite_key,is_projected,image_url,entry:entries(image)',
    ])
    expect(fake.query.filters).toEqual([
      ['id', eventRow.id],
      ['era', '2006-2016'],
    ])
    expect(streamFactory).toHaveBeenCalledWith(
      expect.objectContaining({
        era: '2006-2016',
        event: expect.objectContaining({
          id: eventRow.id,
          isProjected: false,
        }),
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Why was this device important?',
              },
            ],
          },
        ],
      }),
    )
    await response.text()
  })

  it('requires an authenticated bearer token before querying events', async () => {
    const response = await request(validBody)

    expect(response.status).toBe(401)
    expect(fake.from).not.toHaveBeenCalled()
    expect(streamFactory).not.toHaveBeenCalled()
  })

  it('rejects invalid sessions before querying events', async () => {
    fake = createFakeClient({ data: eventRow, error: null }, false)
    const response = await request(validBody, 'invalid-token')

    expect(response.status).toBe(401)
    expect(fake.getUser).toHaveBeenCalledWith('invalid-token')
    expect(fake.from).not.toHaveBeenCalled()
  })

  it('rejects invalid chat input without querying Supabase', async () => {
    const response = await request({ ...validBody, era: 'P01' }, 'valid-token')

    expect(response.status).toBe(400)
    expect(fake.from).not.toHaveBeenCalled()
  })

  it('rejects an event that is not found in the requested era', async () => {
    fake = createFakeClient({ data: null, error: null })
    const response = await request(validBody, 'valid-token')

    expect(response.status).toBe(400)
    expect(streamFactory).not.toHaveBeenCalled()
  })

  it('rejects histories above the per-event question limit', async () => {
    const messages = Array.from({ length: 11 }, (_, index) => ({
      id: `message-${index}`,
      role: index % 2 === 0 ? 'user' : 'assistant',
      parts: [{ type: 'text', text: 'Question or answer.' }],
    }))
    const response = await request({ ...validBody, messages }, 'valid-token')

    expect(response.status).toBe(400)
    expect(fake.from).not.toHaveBeenCalled()
  })

  it('returns a clear unavailable error when no provider key is configured', async () => {
    await closeServer(server)
    server = createApp(
      { ...config, openAiApiKey: undefined },
      { clientFactory: (token) => fake.factory(token) },
    ).listen(0)
    await once(server, 'listening')

    const response = await request(validBody, 'valid-token')

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'narrator_unavailable',
        message: 'The narrator is not configured.',
      },
    })
    expect(fake.from).not.toHaveBeenCalled()
  })
})

const validBody = {
  era: '2006-2016',
  eventId: eventRow.id,
  messages: [
    {
      id: 'user-message-1',
      role: 'user',
      parts: [{ type: 'text', text: 'Why was this device important?' }],
    },
  ],
}

async function request(body: unknown, token?: string): Promise<Response> {
  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('Test server is not listening on a TCP port.')
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  return fetch(`http://127.0.0.1:${address.port}/api/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
}

async function closeServer(serverToClose: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    serverToClose.close((error) => (error ? reject(error) : resolve()))
  })
}
