import { z } from 'zod'

const supabaseEnvSchema = z.object({
  url: z.url(),
  key: z.string().min(1),
})

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>

type SupabaseEnvSource = Pick<
  ImportMetaEnv,
  'VITE_SUPABASE_URL' | 'VITE_SUPABASE_PUBLISHABLE_KEY'
>

export function getSupabaseEnv(env: SupabaseEnvSource): SupabaseEnv {
  const result = supabaseEnvSchema.safeParse({
    url: env.VITE_SUPABASE_URL,
    key: env.VITE_SUPABASE_PUBLISHABLE_KEY,
  })

  if (!result.success) {
    const invalidKeys = result.error.issues
      .map((issue) => issue.path.join('.'))
      .join(', ')

    throw new Error(
      `Invalid Supabase environment: ${invalidKeys}. Copy .env.example to .env.local and fill in both values.`,
    )
  }

  return result.data
}
