import type { SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientFactory } from './supabase.js'

export async function getAuthenticatedClient(
  authorization: string | undefined,
  clientFactory: SupabaseClientFactory,
): Promise<SupabaseClient | null> {
  const token = getBearerToken(authorization)
  if (!token) {
    return null
  }

  const client = clientFactory(token)
  const { data, error } = await client.auth.getUser(token)
  return !error && data.user ? client : null
}

function getBearerToken(header: string | undefined): string | null {
  const match = /^Bearer ([^\s]+)$/i.exec(header ?? '')
  return match?.[1] ?? null
}
