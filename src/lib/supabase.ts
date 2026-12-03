import { createClient } from '@supabase/supabase-js'
import { getSupabaseEnv } from './env'

const { url, key } = getSupabaseEnv(import.meta.env)

export const supabase = createClient(url, key)
