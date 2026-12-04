import { z } from 'zod'

const serverEnvSchema = z.object({
  port: z.coerce.number().int().min(1).max(65535).default(3000),
  clientOrigin: z
    .url()
    .refine(isHttpOrigin, 'CLIENT_ORIGIN must be an HTTP(S) origin.'),
  supabaseUrl: z.url(),
  supabaseAnonKey: z.string().min(1),
  openAiApiKey: z.string().min(1).optional(),
  openAiModel: z.string().trim().min(1).default('gpt-4o-mini'),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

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
    supabaseUrl: env.SUPABASE_URL,
    supabaseAnonKey: env.SUPABASE_ANON_KEY,
    openAiApiKey: env.OPENAI_API_KEY,
    openAiModel: env.OPENAI_MODEL,
  })

  if (!result.success) {
    throw new Error(
      'Invalid server environment: set a valid PORT, CLIENT_ORIGIN, SUPABASE_URL, SUPABASE_ANON_KEY, and optional OpenAI settings.',
    )
  }

  return result.data
}
