import type { Era } from '../lib/era'

export type { Era } from '../lib/era'

export interface HistoricalEvent {
  id: string
  title: string
  description: string
  era: Era
  isGood: boolean
}

export interface GameState {
  currentEra: Era | 'museum' | 'intro'
  puzzleSolved: boolean
  unlockedEras: Era[]
  playerName: string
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
  updated_at: string
}
