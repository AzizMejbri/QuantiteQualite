import { create } from 'zustand'
import type { Era, GameProgress, GameState } from '../types'

export const initialGameState: GameState = {
  currentEra: 'intro',
  puzzleSolved: false,
  unlockedEras: [],
  playerName: '',
  completed: false,
}

interface GameStore extends GameState {
  hydrate: (playerName: string, progress: GameProgress) => void
  reset: () => void
  setPlayerName: (playerName: string) => void
  setCurrentEra: (currentEra: GameState['currentEra']) => void
  setPuzzleSolved: (puzzleSolved: boolean) => void
  unlockEra: (era: Era) => void
  setCompleted: (completed: boolean) => void
}

export const useGameStore = create<GameStore>()((set) => ({
  ...initialGameState,
  hydrate: (playerName, progress) =>
    set({
      playerName,
      currentEra: progress.current_era,
      puzzleSolved: progress.puzzle_solved,
      unlockedEras: [...progress.unlocked_eras],
      completed: progress.completed,
    }),
  reset: () =>
    set({
      ...initialGameState,
      unlockedEras: [],
    }),
  setPlayerName: (playerName) => set({ playerName }),
  setCurrentEra: (currentEra) => set({ currentEra }),
  setPuzzleSolved: (puzzleSolved) => set({ puzzleSolved }),
  unlockEra: (era) =>
    set((state) => ({
      unlockedEras: state.unlockedEras.includes(era)
        ? state.unlockedEras
        : [...state.unlockedEras, era],
    })),
  setCompleted: (completed) => set({ completed }),
}))
