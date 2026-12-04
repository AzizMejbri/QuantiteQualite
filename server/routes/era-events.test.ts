import type { Server } from 'node:http'
import { once } from 'node:events'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.js'
import type { ServerEnv } from '../env.js'
import type { SupabaseClientFactory } from '../supabase.js'

const config: ServerEnv = {
  port: 3000,
  clientOrigin: 'http://localhost:5173',
  supabaseUrl: 'https://example.supabase.co',
  supabaseAnonKey: 'test-publishable-key',
  openAiModel: 'gpt-4o-mini',
}

const columns =
  'id,title,description,era,is_good,year,narration,sprite_key,is_projected,image_url,entry:entries(image)'

interface QueryResult {
  data: unknown
  error: { message: string } | null
}

class FakeQuery {
  private orderCount = 0

  constructor(private readonly result: QueryResult) {}

  readonly select = vi.fn((_columns: string) => this)
  readonly eq = vi.fn((_column: string, _value: string) => this)
  readonly order = vi.fn((_column: string, _options: { ascending: boolean }) => {
    this.orderCount += 1
    return this.orderCount === 2 ? Promise.resolve(this.result) : this
  })
}

interface FakeClient {
  client: SupabaseClient
  factory: SupabaseClientFactory
  from: ReturnType<typeof vi.fn>
  getUser: ReturnType<typeof vi.fn>
  query: FakeQuery
}

function createRows() {
  return Array.from({ length: 4 }, (_, index) => ({
    id: `event-${index}`,
    title: `Event ${index}`,
    description: 'A sample event description.',
    era: '2006-2016',
    is_good: index % 2 === 0,
    year: 2006 + index,
    narration: ['First short line.', 'Second short line.'],
    sprite_key: 'sample-event',
    image_url: null,
    entry: null,
    is_projected: false,
  }))
}

function createFakeClient(
  result: QueryResult = { data: createRows(), error: null },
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

  return { client, factory, from, getUser, query }
}

let server: Server
let fake: FakeClient

beforeEach(async () => {
  fake = createFakeClient()
  server = createApp(config, {
    clientFactory: (token) => fake.factory(token),
  }).listen(0)
  await once(server, 'listening')
})

afterEach(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

describe('GET /api/eras/:era/events', () => {
  it('authenticates, fetches sorted era rows, and maps the response contract', async () => {
    const response = await request('/api/eras/2006-2016/events', 'valid-token')

    expect(response.status).toBe(200)
    expect(fake.factory).toHaveBeenCalledWith('valid-token')
    expect(fake.getUser).toHaveBeenCalledWith('valid-token')
    expect(fake.from).toHaveBeenCalledWith('game_events')
    expect(fake.query.select).toHaveBeenCalledWith(columns)
    expect(fake.query.eq).toHaveBeenCalledWith('era', '2006-2016')
    expect(fake.query.order).toHaveBeenNthCalledWith(1, 'year', {
      ascending: true,
    })
    expect(fake.query.order).toHaveBeenNthCalledWith(2, 'id', {
      ascending: true,
    })
    await expect(response.json()).resolves.toMatchObject({
      era: '2006-2016',
      events: expect.arrayContaining([
        expect.objectContaining({
          isGood: true,
          isProjected: false,
          spriteKey: 'sample-event',
          imageUrl: null,
        }),
      ]),
    })
  })

  it('rejects unsupported eras without querying Supabase', async () => {
    const response = await request('/api/eras/P01/events', 'valid-token')

    expect(response.status).toBe(400)
    expect(fake.factory).not.toHaveBeenCalled()
  })

  it('requires a bearer token', async () => {
    const response = await request('/api/eras/2006-2016/events')

    expect(response.status).toBe(401)
    expect(fake.factory).not.toHaveBeenCalled()
  })

  it('rejects invalid Supabase sessions', async () => {
    fake = createFakeClient({ data: createRows(), error: null }, false)
    const response = await request('/api/eras/2006-2016/events', 'bad-token')

    expect(response.status).toBe(401)
    expect(fake.from).not.toHaveBeenCalled()
  })

  it('returns a safe server error when the database query fails', async () => {
    fake = createFakeClient({
      data: null,
      error: { message: 'database internals must not be exposed' },
    })
    const response = await request('/api/eras/2006-2016/events', 'valid-token')

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'internal_error', message: 'Internal server error.' },
    })
  })
})

async function request(path: string, token?: string): Promise<Response> {
  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('Test server is not listening on a TCP port.')
  }

  const headers = token ? { Authorization: `Bearer ${token}` } : undefined
  return fetch(`http://127.0.0.1:${address.port}${path}`, { headers })
}
