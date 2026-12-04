import type { SupabaseClient } from '@supabase/supabase-js'
import { DISPLAY_NAME_MAX_LENGTH } from './constants'

export class AuthenticationError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'AuthenticationError'
  }
}

export interface SignUpResult {
  needsEmailConfirmation: boolean
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email ou mot de passe incorrect.',
  email_not_confirmed:
    'Confirmez votre adresse email avant de vous connecter.',
  email_exists: 'Un compte existe déjà avec cette adresse email.',
  user_already_exists: 'Un compte existe déjà avec cette adresse email.',
  weak_password: 'Le mot de passe est trop faible (6 caractères minimum).',
  over_email_send_rate_limit:
    "L'envoi de l'email de confirmation est limité. Vérifiez votre boîte email ou réessayez dans une heure.",
  over_request_rate_limit:
    'Trop de tentatives. Réessayez dans quelques minutes.',
  email_address_invalid: 'Cette adresse email est invalide.',
  signup_disabled: 'Les inscriptions sont actuellement fermées.',
}

const DEFAULT_AUTH_MESSAGE = 'Authentification impossible. Réessayez.'

export function authErrorMessage(code: string | undefined): string {
  if (!code) {
    return DEFAULT_AUTH_MESSAGE
  }

  return AUTH_ERROR_MESSAGES[code] ?? DEFAULT_AUTH_MESSAGE
}

export async function signIn(
  client: SupabaseClient,
  email: string,
  password: string,
): Promise<void> {
  const { error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) {
    throw new AuthenticationError(
      error.code ?? 'unknown',
      authErrorMessage(error.code),
    )
  }
}

function validateDisplayName(displayName: string): string {
  const trimmed = displayName.trim()
  const characterCount = [...trimmed].length

  if (characterCount === 0) {
    throw new AuthenticationError(
      'display-name-required',
      'Choisissez un nom de joueur.',
    )
  }

  if (characterCount > DISPLAY_NAME_MAX_LENGTH) {
    throw new AuthenticationError(
      'display-name-too-long',
      `Le nom doit contenir au maximum ${DISPLAY_NAME_MAX_LENGTH} caractères.`,
    )
  }

  return trimmed
}

export async function signUp(
  client: SupabaseClient,
  email: string,
  password: string,
  displayName: string,
  redirectTo?: string,
): Promise<SignUpResult> {
  const trimmedDisplayName = validateDisplayName(displayName)
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { display_name: trimmedDisplayName },
      ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
    },
  })

  if (error) {
    throw new AuthenticationError(
      error.code ?? 'unknown',
      authErrorMessage(error.code),
    )
  }

  return { needsEmailConfirmation: data.session === null }
}

export async function resendConfirmation(
  client: SupabaseClient,
  email: string,
  redirectTo?: string,
): Promise<void> {
  const trimmedEmail = email.trim()

  if (!trimmedEmail) {
    throw new AuthenticationError(
      'email-required',
      'Renseignez votre adresse email.',
    )
  }

  const { error } = await client.auth.resend(
    redirectTo
      ? {
          type: 'signup',
          email: trimmedEmail,
          options: { emailRedirectTo: redirectTo },
        }
      : { type: 'signup', email: trimmedEmail },
  )

  if (error) {
    throw new AuthenticationError(
      error.code ?? 'unknown',
      authErrorMessage(error.code),
    )
  }
}

export async function signOut(client: SupabaseClient): Promise<void> {
  const { error } = await client.auth.signOut()

  if (error) {
    throw new AuthenticationError(
      error.code ?? 'unknown',
      'Déconnexion impossible. Réessayez.',
    )
  }
}
