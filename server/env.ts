import { z } from 'zod'

const serverSupabaseEnvSchema = z.object({
  url: z.url(),
  key: z.string().min(1),
})

export type ServerSupabaseEnv = z.infer<typeof serverSupabaseEnvSchema>

export function getServerSupabaseEnv(
  env: Record<string, string | undefined> = process.env,
): ServerSupabaseEnv {
  const result = serverSupabaseEnvSchema.safeParse({
    url: env.SUPABASE_URL,
    key: env.SUPABASE_ANON_KEY,
  })

  if (!result.success) {
    throw new Error(
      'Invalid server Supabase environment: set SUPABASE_URL and SUPABASE_ANON_KEY.',
    )
  }

  return result.data
}
