import type { Era } from '../lib/era'

export type { Era } from '../lib/era'

export interface HistoricalEvent {
  id: string
  title: string
  description: string
  era: Era
  isGood: boolean
  year: number
  narration: string[]
  spriteKey: string
  imageUrl: string | null
  isProjected: boolean
}

export interface GameState {
  currentEra: Era | 'museum' | 'intro'
  puzzleSolved: boolean
  unlockedEras: Era[]
  playerName: string
  completed: boolean
}

export interface Profile {
  id: string
  display_name: string
  created_at: string
  updated_at: string
}

export interface GameProgress {
  user_id: string
  current_era: Era | 'museum' | 'intro'
  puzzle_solved: boolean
  unlocked_eras: Era[]
  completed: boolean
  chips: number
  wager_wins: number
  wager_attempts: number
  updated_at: string
}

export interface GameProgressUpdate {
  current_era: GameProgress['current_era']
  puzzle_solved: boolean
  unlocked_eras: Era[]
  completed: boolean
  chips: number
  wager_wins: number
  wager_attempts: number
}

export interface PlayerDataOutlet {
  profile: Profile
  progress: GameProgress
  updateDisplayName: (displayName: string) => Promise<void>
  saveProgress: (update: GameProgressUpdate) => Promise<GameProgress>
  startNewGame: () => Promise<void>
  enterMuseum: () => Promise<void>
  reload: () => void
}
