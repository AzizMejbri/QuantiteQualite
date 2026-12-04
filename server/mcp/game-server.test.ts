import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import type { SupabaseClient } from '@supabase/supabase-js'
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

import {
  createFakeClient as buildFakeClient,
  FakeQuery,
  type QueryResult,
} from '../../test/fakeSupabase.js'

const createFakeClient = (responses: Record<string, QueryResult[]> = {}) =>
  buildFakeClient(responses, { validToken: VALID_TOKEN, userId: USER_ID })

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


function expectSavedProgress(
  query: FakeQuery,
  overrides: Partial<GameProgress> = {},
): void {
  const progress = progressWith(overrides)

  expect(query.upsert).toHaveBeenCalledWith(
    {
      user_id: progress.user_id,
      current_era: progress.current_era,
      puzzle_solved: progress.puzzle_solved,
      unlocked_eras: progress.unlocked_eras,
      completed: progress.completed,
      chips: progress.chips,
      wager_wins: progress.wager_wins,
      wager_attempts: progress.wager_attempts,
    },
    { onConflict: 'user_id' },
  )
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
    expectSavedProgress(from.mock.results[0].value as FakeQuery, {
      current_era: 'museum',
      puzzle_solved: true,
      unlocked_eras: ['2006-2016', '2016-2026'],
    })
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
    expectSavedProgress(from.mock.results[0].value as FakeQuery, {
      current_era: '2006-2016',
      puzzle_solved: true,
      unlocked_eras: ['2006-2016'],
    })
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
