import type { SupabaseClient, User } from '@supabase/supabase-js'
import { vi } from 'vitest'

export interface QueryResult {
  data: unknown
  error: { message: string } | null
}

export class FakeQuery {
  private index = 0

  constructor(private readonly responses: QueryResult[]) {}

  readonly select = vi.fn((..._args: unknown[]) => this)
  readonly eq = vi.fn((_column: string, _value: unknown) => this)
  readonly update = vi.fn((_values: Record<string, unknown>) => this)
  readonly insert = vi.fn((_values: Record<string, unknown>) => this)
  readonly upsert = vi.fn(
    (_values: Record<string, unknown>, _options: Record<string, unknown>) =>
      this,
  )
  readonly maybeSingle = vi.fn(async () => this.next())
  readonly single = vi.fn(async () => this.next())

  private next(): QueryResult {
    const response = this.responses[this.index] ?? { data: null, error: null }
    this.index += 1
    return response
  }
}

export interface FakeSupabaseOptions {
  validToken?: string
  userId?: string
}

export function createFakeClient(
  responses: Record<string, QueryResult[]> = {},
  options: FakeSupabaseOptions = {},
): {
  client: SupabaseClient
  from: ReturnType<typeof vi.fn>
  getUser: ReturnType<typeof vi.fn>
} {
  const queries = new Map<string, FakeQuery>()
  const from = vi.fn((table: string) => {
    const existing = queries.get(table)
    if (existing) {
      return existing
    }

    const query = new FakeQuery(responses[table] ?? [])
    queries.set(table, query)
    return query
  })

  const getUser = vi.fn(async (token?: string) => {
    if (options.validToken !== undefined && token !== options.validToken) {
      return { data: { user: null }, error: { message: 'invalid token' } }
    }

    return { data: { user: { id: options.userId } as User }, error: null }
  })

  return {
    client: { from, auth: { getUser } } as unknown as SupabaseClient,
    from,
    getUser,
  }
}
