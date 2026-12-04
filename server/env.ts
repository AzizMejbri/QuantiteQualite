import { z } from 'zod'

const serverEnvSchema = z.object({
  port: z.coerce.number().int().min(1).max(65535).default(3000),
  clientOrigin: z
    .url()
    .refine(isHttpOrigin, 'CLIENT_ORIGIN must be an HTTP(S) origin.'),
})

const serverSupabaseEnvSchema = z.object({
  url: z.url(),
  key: z.string().min(1),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>
export type ServerSupabaseEnv = z.infer<typeof serverSupabaseEnvSchema>

function isHttpOrigin(value: string): boolean {
  try {
    const url = new URL(value)
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.origin === value
    )
  } catch {
    return false
  }
}

export function getServerEnv(
  env: Record<string, string | undefined> = process.env,
): ServerEnv {
  const result = serverEnvSchema.safeParse({
    port: env.PORT,
    clientOrigin: env.CLIENT_ORIGIN,
  })

  if (!result.success) {
    throw new Error(
      'Invalid server environment: set PORT to a valid port and CLIENT_ORIGIN to an HTTP(S) origin.',
    )
  }

  return result.data
}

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
