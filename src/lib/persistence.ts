import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ERAS } from './era'
import { DISPLAY_NAME_MAX_LENGTH } from './constants'
import type {
  GameProgress,
  GameProgressUpdate,
  Profile,
} from '../types'

export const PROFILE_COLUMNS = 'id, display_name, created_at, updated_at'
export const GAME_PROGRESS_COLUMNS =
  'user_id, current_era, puzzle_solved, unlocked_eras, completed, chips, wager_wins, wager_attempts, updated_at'

const eraSchema = z.enum(ERAS)
const currentEraSchema = z.union([
  z.literal('intro'),
  z.literal('museum'),
  eraSchema,
])

const profileSchema = z.object({
  id: z.uuid(),
  display_name: z.string().min(1).max(DISPLAY_NAME_MAX_LENGTH),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
})

const gameProgressSchema = z.object({
  user_id: z.uuid(),
  current_era: currentEraSchema,
  puzzle_solved: z.boolean(),
  unlocked_eras: z.array(eraSchema),
  completed: z.boolean(),
  chips: z.number().int().nonnegative(),
  wager_wins: z.number().int().nonnegative(),
  wager_attempts: z.number().int().nonnegative(),
  updated_at: z.string().min(1),
})

export type PersistenceErrorCode =
  | 'profile-load'
  | 'profile-missing'
  | 'profile-invalid'
  | 'profile-update'
  | 'progress-load'
  | 'progress-create'
  | 'progress-save'
  | 'invalid-response'

const PERSISTENCE_MESSAGES: Record<PersistenceErrorCode, string> = {
  'profile-load': 'Impossible de charger le profil.',
  'profile-missing': 'Profil introuvable. Reconnectez-vous.',
  'profile-invalid':
    'Le nom du joueur doit contenir entre 1 et 50 caractères.',
  'profile-update': 'Impossible de mettre à jour le profil.',
  'progress-load': 'Impossible de charger la progression.',
  'progress-create': "Impossible d'initialiser la progression.",
  'progress-save': "Impossible d'enregistrer la progression.",
  'invalid-response': 'La réponse du serveur est invalide.',
}

export class PersistenceError extends Error {
  constructor(
    readonly code: PersistenceErrorCode,
    message: string = PERSISTENCE_MESSAGES[code],
  ) {
    super(message)
    this.name = 'PersistenceError'
  }
}

function parseRow<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data)

  if (!result.success) {
    throw new PersistenceError('invalid-response')
  }

  return result.data
}

export async function fetchProfile(
  client: SupabaseClient,
  userId: string,
): Promise<Profile> {
  const { data, error } = await client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    throw new PersistenceError('profile-load')
  }

  if (!data) {
    throw new PersistenceError('profile-missing')
  }

  return parseRow(profileSchema, data)
}

export async function updateDisplayName(
  client: SupabaseClient,
  userId: string,
  displayName: string,
): Promise<Profile> {
  const trimmed = displayName.trim()
  const characterCount = [...trimmed].length

  if (characterCount === 0 || characterCount > DISPLAY_NAME_MAX_LENGTH) {
    throw new PersistenceError('profile-invalid')
  }

  const { data, error } = await client
    .from('profiles')
    .update({ display_name: trimmed })
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single()

  if (error || !data) {
    throw new PersistenceError('profile-update')
  }

  return parseRow(profileSchema, data)
}

async function createGameProgress(
  client: SupabaseClient,
  userId: string,
): Promise<GameProgress> {
  const { data, error } = await client
    .from('game_progress')
    .insert({ user_id: userId })
    .select(GAME_PROGRESS_COLUMNS)
    .single()

  if (error || !data) {
    throw new PersistenceError('progress-create')
  }

  return parseRow(gameProgressSchema, data)
}

export async function fetchGameProgress(
  client: SupabaseClient,
  userId: string,
): Promise<GameProgress> {
  const { data, error } = await client
    .from('game_progress')
    .select(GAME_PROGRESS_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new PersistenceError('progress-load')
  }

  if (!data) {
    return createGameProgress(client, userId)
  }

  return parseRow(gameProgressSchema, data)
}

export async function saveGameProgress(
  client: SupabaseClient,
  userId: string,
  update: GameProgressUpdate,
): Promise<GameProgress> {
  const { data, error } = await client
    .from('game_progress')
    .upsert(
      {
        user_id: userId,
        current_era: update.current_era,
        puzzle_solved: update.puzzle_solved,
        unlocked_eras: update.unlocked_eras,
        completed: update.completed,
        chips: update.chips,
        wager_wins: update.wager_wins,
        wager_attempts: update.wager_attempts,
      },
      { onConflict: 'user_id' },
    )
    .select(GAME_PROGRESS_COLUMNS)
    .single()

  if (error || !data) {
    throw new PersistenceError('progress-save')
  }

  return parseRow(gameProgressSchema, data)
}
