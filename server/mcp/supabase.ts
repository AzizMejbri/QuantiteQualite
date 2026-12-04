import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseEnv } from '../env.js'

export class McpAuthError extends Error {}

export type SupabaseClientFactory = (accessToken: string) => SupabaseClient

export function createUserScopedClient(accessToken: string): SupabaseClient {
  const { url, key } = getServerSupabaseEnv()
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function requireUserId(
  client: SupabaseClient,
  accessToken: string,
): Promise<string> {
  const { data, error } = await client.auth.getUser(accessToken)

  if (error || !data.user) {
    throw new McpAuthError('Invalid or missing Supabase session.')
  }

  return data.user.id
}
