import { beforeEach, describe, expect, it } from 'vitest'
import type { GameProgress } from '../types'
import { initialGameState, useGameStore } from './useGameStore'

const progress: GameProgress = {
  user_id: '11111111-1111-4111-8111-111111111111',
  current_era: 'museum',
  puzzle_solved: true,
  unlocked_eras: ['2006-2016'],
  completed: false,
  chips: 100,
  wager_wins: 0,
  wager_attempts: 0,
  updated_at: '2026-12-04T00:00:00Z',
}

describe('useGameStore', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
  })

  it('starts from the initial game state', () => {
    const state = useGameStore.getState()

    expect(state).toMatchObject(initialGameState)
  })

  it('hydrates active game state from persisted progress', () => {
    useGameStore.getState().hydrate('Aria', progress)
    const state = useGameStore.getState()

    expect(state).toMatchObject({
      playerName: 'Aria',
      currentEra: 'museum',
      puzzleSolved: true,
      completed: false,
    })
    expect(state.unlockedEras).toEqual(['2006-2016'])
    expect(state.unlockedEras).not.toBe(progress.unlocked_eras)
  })

  it('updates transient game fields', () => {
    const store = useGameStore.getState()

    store.setPlayerName('Nova')
    store.setCurrentEra('2016-2026')
    store.setPuzzleSolved(true)
    store.setCompleted(true)

    expect(useGameStore.getState()).toMatchObject({
      playerName: 'Nova',
      currentEra: '2016-2026',
      puzzleSolved: true,
      completed: true,
    })
  })

  it('unlocks an era once and ignores duplicates', () => {
    useGameStore.getState().hydrate('Aria', progress)
    useGameStore.getState().unlockEra('2016-2026')

    expect(useGameStore.getState().unlockedEras).toEqual([
      '2006-2016',
      '2016-2026',
    ])

    const unlocked = useGameStore.getState().unlockedEras
    useGameStore.getState().unlockEra('2016-2026')

    expect(useGameStore.getState().unlockedEras).toBe(unlocked)
  })

  it('resets every field', () => {
    useGameStore.getState().hydrate('Aria', progress)
    useGameStore.getState().reset()

    expect(useGameStore.getState()).toMatchObject(initialGameState)
  })
})
