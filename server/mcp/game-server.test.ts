import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameProgress, Profile } from '../../src/types/index.js'
import type { ServerEnv } from '../env.js'
import { createGameServer } from './game-server.js'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const VALID_TOKEN = 'valid-token'

const DUMMY_CONFIG: ServerEnv = {
  port: 3000,
  clientOrigin: 'http://localhost:5173',
  supabaseUrl: 'https://example.supabase.co',
  supabaseAnonKey: 'anon-key',
}

// ponytail: mirrors the FakeQuery/createClient fixture in
// src/lib/persistence.test.ts. Extract a shared test helper if a third
// test file needs the same Supabase query double.
interface QueryResult {
  data: unknown
  error: { message: string } | null
}

class FakeQuery {
  private index = 0

  constructor(private readonly responses: QueryResult[]) {}

  readonly select = vi.fn((..._args: unknown[]) => this)
  readonly eq = vi.fn((_column: string, _value: unknown) => this)
  readonly update = vi.fn((_values: Record<string, unknown>) => this)
  readonly insert = vi.fn((_values: Record<string, unknown>) => this)
  readonly upsert = vi.fn(
    (_values: Record<string, unknown>, _options: Record<string, unknown>) => this,
  )
  readonly maybeSingle = vi.fn(async () => this.next())
  readonly single = vi.fn(async () => this.next())

  private next(): QueryResult {
    const response = this.responses[this.index] ?? { data: null, error: null }
    this.index += 1
    return response
  }
}

function createFakeClient(
  responses: Record<string, QueryResult[]> = {},
  validToken = VALID_TOKEN,
): { client: SupabaseClient; from: ReturnType<typeof vi.fn> } {
  const queries = new Map<string, FakeQuery>()
  const from = vi.fn((table: string) => {
    const existing = queries.get(table)
    if (existing) return existing
    const query = new FakeQuery(responses[table] ?? [])
    queries.set(table, query)
    return query
  })

  const getUser = vi.fn(async (token?: string) => {
    if (token !== validToken) {
      return { data: { user: null }, error: { message: 'invalid token' } }
    }
    return { data: { user: { id: USER_ID } as User }, error: null }
  })

  return {
    client: { from, auth: { getUser } } as unknown as SupabaseClient,
    from,
  }
}

const profile: Profile = {
  id: USER_ID,
  display_name: 'Aria',
  created_at: '2026-12-04T00:00:00Z',
  updated_at: '2026-12-04T00:00:00Z',
}

function progressWith(overrides: Partial<GameProgress> = {}): GameProgress {
  return {
    user_id: USER_ID,
    current_era: 'museum',
    puzzle_solved: false,
    unlocked_eras: ['2006-2016'],
    completed: false,
    chips: 100,
    wager_wins: 0,
    wager_attempts: 0,
    updated_at: '2026-12-04T00:00:00Z',
    ...overrides,
  }
}

async function connectClient(clientFactory: (token: string) => SupabaseClient) {
  const server = createGameServer(DUMMY_CONFIG, { clientFactory })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await server.connect(serverTransport)
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(clientTransport)
  return client
}

function parseResult(result: Awaited<ReturnType<Client['callTool']>>): unknown {
  const [block] = Array.isArray(result.content) ? result.content : []
  if (!block || block.type !== 'text') {
    throw new Error('expected a text content block')
  }
  return JSON.parse(block.text)
}

describe('createGameServer auth', () => {
  it('rejects every tool when the token is invalid', async () => {
    const { client: fakeClient } = createFakeClient()
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'get_profile',
      arguments: { accessToken: 'wrong-token' },
    })

    expect(result.isError).toBe(true)
  })
})

describe('get_profile / get_progress', () => {
  it("returns the authenticated caller's own profile", async () => {
    const { client: fakeClient } = createFakeClient({
      profiles: [{ data: profile, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'get_profile',
      arguments: { accessToken: VALID_TOKEN },
    })

    expect(parseResult(result)).toEqual(profile)
  })

  it("returns the authenticated caller's own progress", async () => {
    const progress = progressWith()
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'get_progress',
      arguments: { accessToken: VALID_TOKEN },
    })

    expect(parseResult(result)).toEqual(progress)
  })
})

describe('solve_portal_puzzle', () => {
  it('rejects when the puzzle is already solved', async () => {
    const progress = progressWith({ puzzle_solved: true })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'solve_portal_puzzle',
      arguments: { accessToken: VALID_TOKEN },
    })

    expect(result.isError).toBe(true)
  })

  it('rejects when the game is already completed', async () => {
    const progress = progressWith({ completed: true })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'solve_portal_puzzle',
      arguments: { accessToken: VALID_TOKEN },
    })

    expect(result.isError).toBe(true)
  })

  it('saves puzzle_solved true, exactly as the browser does', async () => {
    const progress = progressWith({ unlocked_eras: ['2006-2016', '2016-2026'] })
    const saved = progressWith({ puzzle_solved: true, unlocked_eras: ['2006-2016', '2016-2026'] })
    const { client: fakeClient, from } = createFakeClient({
      game_progress: [
        { data: progress, error: null },
        { data: saved, error: null },
      ],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'solve_portal_puzzle',
      arguments: { accessToken: VALID_TOKEN },
    })

    expect(parseResult(result)).toEqual(saved)
    const query = from.mock.results[0].value as FakeQuery
    expect(query.upsert).toHaveBeenCalledWith(
      {
        user_id: USER_ID,
        current_era: 'museum',
        puzzle_solved: true,
        unlocked_eras: ['2006-2016', '2016-2026'],
        completed: false,
        chips: 100,
        wager_wins: 0,
        wager_attempts: 0,
      },
      { onConflict: 'user_id' },
    )
  })
})

describe('open_portal', () => {
  it('rejects when the puzzle is not solved yet', async () => {
    const progress = progressWith({ puzzle_solved: false })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'open_portal',
      arguments: { accessToken: VALID_TOKEN, era: '2006-2016' },
    })

    expect(result.isError).toBe(true)
  })

  it('rejects when the game is already completed', async () => {
    const progress = progressWith({ puzzle_solved: true, completed: true })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'open_portal',
      arguments: { accessToken: VALID_TOKEN, era: '2006-2016' },
    })

    expect(result.isError).toBe(true)
  })

  it("rejects an era that isn't where the portal currently leads", async () => {
    const progress = progressWith({ puzzle_solved: true, unlocked_eras: ['2006-2016'] })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'open_portal',
      arguments: { accessToken: VALID_TOKEN, era: '2016-2026' },
    })

    expect(result.isError).toBe(true)
  })

  it('steps into the next unlocked era, exactly as pressing "Ouvrir le portail" does', async () => {
    const progress = progressWith({ puzzle_solved: true, unlocked_eras: ['2006-2016'] })
    const saved = progressWith({
      current_era: '2006-2016',
      puzzle_solved: true,
      unlocked_eras: ['2006-2016'],
    })
    const { client: fakeClient, from } = createFakeClient({
      game_progress: [
        { data: progress, error: null },
        { data: saved, error: null },
      ],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'open_portal',
      arguments: { accessToken: VALID_TOKEN, era: '2006-2016' },
    })

    expect(parseResult(result)).toEqual(saved)
    const query = from.mock.results[0].value as FakeQuery
    expect(query.upsert).toHaveBeenCalledWith(
      {
        user_id: USER_ID,
        current_era: '2006-2016',
        puzzle_solved: true,
        unlocked_eras: ['2006-2016'],
        completed: false,
        chips: 100,
        wager_wins: 0,
        wager_attempts: 0,
      },
      { onConflict: 'user_id' },
    )
  })

  it('re-targets the era the player is already standing in', async () => {
    // nextDestination() returns current_era itself when it's already a
    // real Era with puzzle_solved true (the player stepped through but
    // hasn't returned to the museum yet).
    const progress = progressWith({
      current_era: '2016-2026',
      puzzle_solved: true,
      unlocked_eras: ['2006-2016', '2016-2026'],
    })
    const { client: fakeClient } = createFakeClient({
      game_progress: [
        { data: progress, error: null },
        { data: progress, error: null },
      ],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'open_portal',
      arguments: { accessToken: VALID_TOKEN, era: '2016-2026' },
    })

    expect(result.isError).toBeFalsy()
  })
})

describe('save_display_name', () => {
  it("updates the authenticated caller's own display name", async () => {
    const updated = { ...profile, display_name: 'Nova' }
    const { client: fakeClient, from } = createFakeClient({
      profiles: [{ data: updated, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'save_display_name',
      arguments: { accessToken: VALID_TOKEN, displayName: 'Nova' },
    })

    expect(parseResult(result)).toEqual(updated)
    const query = from.mock.results[0].value as FakeQuery
    expect(query.eq).toHaveBeenCalledWith('id', USER_ID)
  })

  it('rejects a blank display name', async () => {
    const { client: fakeClient } = createFakeClient()
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'save_display_name',
      arguments: { accessToken: VALID_TOKEN, displayName: '   ' },
    })

    expect(result.isError).toBe(true)
  })
})

describe('clientFactory wiring', () => {
  it('is called once per tool call with the caller-supplied token', async () => {
    const { client: fakeClient } = createFakeClient({
      profiles: [{ data: profile, error: null }],
    })
    const factory = vi.fn(() => fakeClient)
    const client = await connectClient(factory)

    await client.callTool({
      name: 'get_profile',
      arguments: { accessToken: VALID_TOKEN },
    })

    expect(factory).toHaveBeenCalledWith(VALID_TOKEN)
  })
})

beforeEach(() => {
  vi.clearAllMocks()
})
