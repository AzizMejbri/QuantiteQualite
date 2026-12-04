import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { toUserMessage } from '../lib/errors'
import {
  fetchGameProgress,
  fetchProfile,
  saveGameProgress as persistGameProgress,
  updateDisplayName as updateProfileDisplayName,
} from '../lib/persistence'
import { NEW_GAME_PROGRESS } from '../lib/progress'
import { useGameStore } from '../store/useGameStore'
import type {
  GameProgress,
  GameProgressUpdate,
  PlayerDataOutlet,
  Profile,
} from '../types'

export type PlayerDataStatus = 'idle' | 'loading' | 'ready' | 'error'

interface LoadedPlayerData {
  userId: string
  profile: Profile
  progress: GameProgress
}

interface PlayerDataState {
  status: PlayerDataStatus
  error: string | null
  outlet: PlayerDataOutlet | null
  reload: () => void
}

export function usePlayerData(): PlayerDataState {
  const { client, session, status } = useAuth()
  const userId = session?.user.id ?? null
  const hydrate = useGameStore((state) => state.hydrate)
  const reset = useGameStore((state) => state.reset)
  const setPlayerName = useGameStore((state) => state.setPlayerName)

  const [player, setPlayer] = useState<LoadedPlayerData | null>(null)
  const [loadStatus, setLoadStatus] = useState<PlayerDataStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (status !== 'authenticated' || !userId) {
      setPlayer(null)
      setError(null)
      setLoadStatus('idle')
      reset()
      return
    }

    let active = true
    setLoadStatus('loading')
    setError(null)

    void Promise.all([
      fetchProfile(client, userId),
      fetchGameProgress(client, userId),
    ])
      .then(([loadedProfile, loadedProgress]) => {
        if (!active) {
          return
        }

        setPlayer({
          userId,
          profile: loadedProfile,
          progress: loadedProgress,
        })
        hydrate(loadedProfile.display_name, loadedProgress)
        setLoadStatus('ready')
      })
      .catch((loadError: unknown) => {
        if (!active) {
          return
        }

        setPlayer(null)
        setError(toUserMessage(loadError))
        setLoadStatus('error')
      })

    return () => {
      active = false
    }
  }, [client, userId, status, hydrate, reset, reloadToken])

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1)
  }, [])

  let outlet: PlayerDataOutlet | null = null

  if (player) {
    const { userId: playerId, profile, progress } = player

    const saveProgress = async (update: GameProgressUpdate) => {
      const saved = await persistGameProgress(client, playerId, update)
      setPlayer({ userId: playerId, profile, progress: saved })
      hydrate(profile.display_name, saved)
      return saved
    }

    outlet = {
      profile,
      progress,
      updateDisplayName: async (displayName: string) => {
        const updated = await updateProfileDisplayName(
          client,
          playerId,
          displayName,
        )
        setPlayer({ userId: playerId, profile: updated, progress })
        setPlayerName(updated.display_name)
      },
      saveProgress,
      startNewGame: async () => {
        await saveProgress(NEW_GAME_PROGRESS)
      },
      enterMuseum: async () => {
        await saveProgress({
          current_era: 'museum',
          puzzle_solved: false,
          unlocked_eras: [...progress.unlocked_eras],
          completed: progress.completed,
          chips: progress.chips,
          wager_wins: progress.wager_wins,
          wager_attempts: progress.wager_attempts,
        })
      },
      reload,
    }
  }

  return { status: loadStatus, error, outlet, reload }
}
