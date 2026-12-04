import { ERAS, isEra, type Era } from './era'
import type { GameProgress, GameProgressUpdate } from '../types'

export const FIRST_ERA: Era = ERAS[0]

export const NEW_GAME_PROGRESS: GameProgressUpdate = {
  current_era: 'intro',
  puzzle_solved: false,
  unlocked_eras: [FIRST_ERA],
  completed: false,
}

/**
 * A row with no unlocked era represents a player who has not pressed
 * "Start New Game" yet. Older rows may already be in the museum or an era.
 */
export function hasSavedGame(progress: GameProgress): boolean {
  return (
    progress.completed ||
    progress.current_era !== 'intro' ||
    progress.unlocked_eras.length > 0
  )
}

export function continuePath(progress: GameProgress): string {
  if (progress.completed) {
    return '/ending'
  }

  if (progress.current_era === 'intro' || progress.current_era === 'museum') {
    return `/${progress.current_era}`
  }

  return `/era/${progress.current_era}`
}

/**
 * An era is finished when a later era has been unlocked, or when the whole
 * game is completed. Display cases are derived from persisted progress.
 */
export function finishedEras(progress: GameProgress): Era[] {
  if (progress.completed) {
    return [...ERAS]
  }

  const unlocked = new Set(progress.unlocked_eras)
  let lastUnlockedIndex = -1

  for (let index = 0; index < ERAS.length; index += 1) {
    if (unlocked.has(ERAS[index])) {
      lastUnlockedIndex = index
    }
  }

  return ERAS.slice(0, Math.max(0, lastUnlockedIndex))
}

export function nextDestination(progress: GameProgress): Era | null {
  if (progress.completed) {
    return null
  }

  if (progress.puzzle_solved && isEra(progress.current_era)) {
    return progress.current_era
  }

  const unlocked = new Set(progress.unlocked_eras)

  for (let index = ERAS.length - 1; index >= 0; index -= 1) {
    if (unlocked.has(ERAS[index])) {
      return ERAS[index]
    }
  }

  return null
}

export function canAccessEra(progress: GameProgress, era: Era): boolean {
  return (
    progress.puzzle_solved &&
    progress.current_era === era &&
    progress.unlocked_eras.includes(era)
  )
}

export function isEraFinished(progress: GameProgress, era: Era): boolean {
  return finishedEras(progress).includes(era)
}
