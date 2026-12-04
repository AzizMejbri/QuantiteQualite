import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { ServerEnv } from './env.js'

export type SupabaseClientFactory = (accessToken: string) => SupabaseClient

export function createUserScopedClient(
  accessToken: string,
  config: ServerEnv,
): SupabaseClient {
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
