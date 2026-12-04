import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { toUserMessage } from '../lib/errors'
import {
  fetchGameProgress,
  fetchProfile,
  updateDisplayName as updateProfileDisplayName,
} from '../lib/persistence'
import { useGameStore } from '../store/useGameStore'
import type { GameProgress, PlayerDataOutlet, Profile } from '../types'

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

  const outlet: PlayerDataOutlet | null = player
    ? {
        profile: player.profile,
        progress: player.progress,
        updateDisplayName: async (displayName: string) => {
          const updated = await updateProfileDisplayName(
            client,
            player.userId,
            displayName,
          )
          setPlayer({ ...player, profile: updated })
          setPlayerName(updated.display_name)
        },
        reload,
      }
    : null

  return { status: loadStatus, error, outlet, reload }
}
