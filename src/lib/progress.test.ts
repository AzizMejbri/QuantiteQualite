import { describe, expect, it } from 'vitest'
import type { GameProgress } from '../types'
import {
  NEW_GAME_PROGRESS,
  canAccessEra,
  continuePath,
  finishedEras,
  hasSavedGame,
  isEraFinished,
  nextDestination,
} from './progress'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const TIMESTAMP = '2026-12-04T00:00:00Z'

function progress(overrides: Partial<GameProgress> = {}): GameProgress {
  return {
    user_id: USER_ID,
    current_era: 'intro',
    puzzle_solved: false,
    unlocked_eras: [],
    completed: false,
    updated_at: TIMESTAMP,
    ...overrides,
  }
}

describe('hasSavedGame', () => {
  it('is false for a fresh row', () => {
    expect(hasSavedGame(progress())).toBe(false)
  })

  it('detects a started, advanced or completed game', () => {
    expect(hasSavedGame(progress({ unlocked_eras: ['2006-2016'] }))).toBe(true)
    expect(hasSavedGame(progress({ current_era: 'museum' }))).toBe(true)
    expect(
      hasSavedGame(progress({ current_era: '2016-2026', completed: true })),
    ).toBe(true)
  })
})

describe('continuePath', () => {
  it('routes completed games to the ending', () => {
    expect(continuePath(progress({ completed: true }))).toBe('/ending')
  })

  it('routes intro and museum states to their screens', () => {
    expect(continuePath(progress({ current_era: 'intro' }))).toBe('/intro')
    expect(continuePath(progress({ current_era: 'museum' }))).toBe('/museum')
  })

  it('routes an active era to its scene', () => {
    expect(continuePath(progress({ current_era: '2026-2036' }))).toBe(
      '/era/2026-2036',
    )
  })
})

describe('finishedEras', () => {
  it('has no finished era before the first transition', () => {
    expect(finishedEras(progress({ unlocked_eras: ['2006-2016'] }))).toEqual([])
  })

  it('marks every era before the last unlocked one as finished', () => {
    expect(
      finishedEras(
        progress({ unlocked_eras: ['2006-2016', '2016-2026'] }),
      ),
    ).toEqual(['2006-2016'])
  })

  it('marks every era when the game is completed', () => {
    expect(finishedEras(progress({ completed: true }))).toHaveLength(4)
  })
})

describe('nextDestination', () => {
  it('returns null once the game is completed', () => {
    expect(nextDestination(progress({ completed: true }))).toBeNull()
  })

  it('returns the era waiting behind the portal', () => {
    expect(
      nextDestination(progress({ unlocked_eras: ['2006-2016'] })),
    ).toBe('2006-2016')
    expect(
      nextDestination(
        progress({
          current_era: '2016-2026',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016', '2016-2026'],
        }),
      ),
    ).toBe('2016-2026')
  })
})

describe('canAccessEra', () => {
  it('requires an unlocked, current era and a solved portal', () => {
    const ready = progress({
      current_era: '2006-2016',
      puzzle_solved: true,
      unlocked_eras: ['2006-2016'],
    })

    expect(canAccessEra(ready, '2006-2016')).toBe(true)
    expect(canAccessEra({ ...ready, puzzle_solved: false }, '2006-2016')).toBe(
      false,
    )
    expect(canAccessEra(ready, '2016-2026')).toBe(false)
    expect(
      canAccessEra({ ...ready, unlocked_eras: [] }, '2006-2016'),
    ).toBe(false)
  })
})

describe('isEraFinished', () => {
  it('matches the finished display cases', () => {
    const value = progress({
      unlocked_eras: ['2006-2016', '2016-2026'],
    })

    expect(isEraFinished(value, '2006-2016')).toBe(true)
    expect(isEraFinished(value, '2016-2026')).toBe(false)
  })
})

describe('new game defaults', () => {
  it('keeps the shared new-game progress immutable', () => {
    expect(Object.isFrozen(NEW_GAME_PROGRESS)).toBe(true)
  })
})
