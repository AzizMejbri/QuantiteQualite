import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameProgress, Profile } from '../../src/types/index.js'
import { createGameServer } from './game-server.js'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const VALID_TOKEN = 'valid-token'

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
    current_era: '2016-2026',
    puzzle_solved: false,
    unlocked_eras: ['2006-2016', '2016-2026'],
    completed: false,
    chips: 100,
    wager_wins: 0,
    wager_attempts: 0,
    updated_at: '2026-12-04T00:00:00Z',
    ...overrides,
  }
}

async function connectClient(clientFactory: (token: string) => SupabaseClient) {
  const server = createGameServer({ clientFactory })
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
  it('returns the authenticated caller\'s own profile', async () => {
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

describe('list_era_events', () => {
  it('rejects an era the caller has not unlocked', async () => {
    const progress = progressWith({ unlocked_eras: ['2006-2016'] })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'list_era_events',
      arguments: { accessToken: VALID_TOKEN, era: '2026-2036' },
    })

    expect(result.isError).toBe(true)
  })

  it('never includes the sort answer', async () => {
    const progress = progressWith({ unlocked_eras: ['2006-2016', '2016-2026'] })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'list_era_events',
      arguments: { accessToken: VALID_TOKEN, era: '2016-2026' },
    })

    const parsed = parseResult(result) as { events: Array<Record<string, unknown>> }
    expect(parsed.events.length).toBeGreaterThan(0)
    for (const event of parsed.events) {
      expect(event).not.toHaveProperty('isGood')
      expect(Object.keys(event).sort()).toEqual(['description', 'id', 'title'])
    }
  })
})

describe('submit_era_sort', () => {
  it('rejects a submission for an era that is not the active one', async () => {
    const progress = progressWith({ current_era: '2016-2026' })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'submit_era_sort',
      arguments: {
        accessToken: VALID_TOKEN,
        era: '2006-2016',
        answers: [],
      },
    })

    expect(result.isError).toBe(true)
  })

  it('rejects answers missing an event id', async () => {
    const progress = progressWith({ current_era: '2016-2026' })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'submit_era_sort',
      arguments: {
        accessToken: VALID_TOKEN,
        era: '2016-2026',
        answers: [{ eventId: 'evt-2016-2026-01', isGood: true }],
      },
    })

    expect(result.isError).toBe(true)
  })

  it('rejects a duplicate event id', async () => {
    const progress = progressWith({ current_era: '2016-2026' })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'submit_era_sort',
      arguments: {
        accessToken: VALID_TOKEN,
        era: '2016-2026',
        answers: [
          { eventId: 'evt-2016-2026-01', isGood: true },
          { eventId: 'evt-2016-2026-01', isGood: true },
          { eventId: 'evt-2016-2026-03', isGood: true },
        ],
      },
    })

    expect(result.isError).toBe(true)
  })

  it('rejects an unknown event id', async () => {
    const progress = progressWith({ current_era: '2016-2026' })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'submit_era_sort',
      arguments: {
        accessToken: VALID_TOKEN,
        era: '2016-2026',
        answers: [
          { eventId: 'not-a-real-event', isGood: true },
          { eventId: 'evt-2016-2026-02', isGood: false },
          { eventId: 'evt-2016-2026-03', isGood: true },
        ],
      },
    })

    expect(result.isError).toBe(true)
  })

  it('scores against curated data and does not persist on a wrong answer', async () => {
    const progress = progressWith({ current_era: '2016-2026' })
    const { client: fakeClient, from } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'submit_era_sort',
      arguments: {
        accessToken: VALID_TOKEN,
        era: '2016-2026',
        answers: [
          { eventId: 'evt-2016-2026-01', isGood: false }, // wrong: actually true
          { eventId: 'evt-2016-2026-02', isGood: false },
          { eventId: 'evt-2016-2026-03', isGood: true },
        ],
      },
    })

    expect(parseResult(result)).toEqual({
      era: '2016-2026',
      correctCount: 2,
      totalCount: 3,
      puzzleSolved: false,
      unlockedEra: null,
    })
    // Only the read (fetchGameProgress) happened; no upsert on a wrong sort.
    const query = from.mock.results[0].value as FakeQuery
    expect(query.upsert).not.toHaveBeenCalled()
  })

  it('unlocks the next era and saves progress on a fully correct sort', async () => {
    const progress = progressWith({
      current_era: '2016-2026',
      unlocked_eras: ['2006-2016', '2016-2026'],
    })
    const saved = progressWith({
      current_era: '2016-2026',
      puzzle_solved: true,
      unlocked_eras: ['2006-2016', '2016-2026', '2026-2036'],
    })
    const { client: fakeClient, from } = createFakeClient({
      game_progress: [
        { data: progress, error: null },
        { data: saved, error: null },
      ],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'submit_era_sort',
      arguments: {
        accessToken: VALID_TOKEN,
        era: '2016-2026',
        answers: [
          { eventId: 'evt-2016-2026-01', isGood: true },
          { eventId: 'evt-2016-2026-02', isGood: false },
          { eventId: 'evt-2016-2026-03', isGood: true },
        ],
      },
    })

    expect(parseResult(result)).toEqual({
      era: '2016-2026',
      correctCount: 3,
      totalCount: 3,
      puzzleSolved: true,
      unlockedEra: '2026-2036',
    })

    const query = from.mock.results[0].value as FakeQuery
    expect(query.upsert).toHaveBeenCalledWith(
      {
        user_id: USER_ID,
        current_era: '2016-2026',
        puzzle_solved: true,
        unlocked_eras: ['2006-2016', '2016-2026', '2026-2036'],
        completed: false,
        chips: 100,
        wager_wins: 0,
        wager_attempts: 0,
      },
      { onConflict: 'user_id' },
    )
  })

  it('rejects a sort for an era with no curated events yet', async () => {
    // 2036-2046 hasn't happened as of today, so era-facts.json has no
    // curated events for it — never invent history for the future.
    const progress = progressWith({
      current_era: '2036-2046',
      unlocked_eras: ['2006-2016', '2016-2026', '2026-2036', '2036-2046'],
    })
    const { client: fakeClient } = createFakeClient({
      game_progress: [{ data: progress, error: null }],
    })
    const client = await connectClient(() => fakeClient)

    const result = await client.callTool({
      name: 'submit_era_sort',
      arguments: { accessToken: VALID_TOKEN, era: '2036-2046', answers: [] },
    })

    expect(result.isError).toBe(true)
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
