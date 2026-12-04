import { isEra, type Era } from './era'

const DEFAULT_DESTINATION = '/museum'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Reads the post-login destination from router state. Only local, absolute
 * paths are accepted so a crafted state value cannot redirect the player to
 * another origin.
 */
export function readLoginRedirect(state: unknown): string {
  if (!isRecord(state) || typeof state.from !== 'string') {
    return DEFAULT_DESTINATION
  }

  const from = state.from

  if (!from.startsWith('/') || from.startsWith('//') || from.includes('\\')) {
    return DEFAULT_DESTINATION
  }

  if (
    from === '/login' ||
    from.startsWith('/login?') ||
    from.startsWith('/login/')
  ) {
    return DEFAULT_DESTINATION
  }

  return from
}

/** Reads the era that redirected an authenticated player back to the museum. */
export function readLockedEra(state: unknown): Era | null {
  if (!isRecord(state) || !isEra(state.lockedEra)) {
    return null
  }

  return state.lockedEra
}
