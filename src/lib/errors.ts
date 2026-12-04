import { AuthenticationError } from './auth'
import { PersistenceError } from './persistence'

const UNEXPECTED_MESSAGE = 'Une erreur inattendue est survenue. Réessayez.'

/**
 * Converts unknown errors into a safe, user-facing message. Raw provider or
 * database details must never reach the browser UI.
 */
export function toUserMessage(error: unknown): string {
  if (error instanceof AuthenticationError || error instanceof PersistenceError) {
    return error.message
  }

  return UNEXPECTED_MESSAGE
}
