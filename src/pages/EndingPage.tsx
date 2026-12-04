import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ConfirmNewGameDialog } from '../components/ConfirmNewGameDialog'
import { DialogBox } from '../components/DialogBox'
import { EraPips } from '../components/pixel/EraPips'
import { PixelButton } from '../components/pixel/PixelButton'
import { PixelLink } from '../components/pixel/PixelLink'
import { PixelPanel } from '../components/pixel/PixelPanel'
import { PixelPortal } from '../components/pixel/PixelPortal'
import { PixelSprite } from '../components/pixel/PixelSprite'
import {
  MASCOT_PALETTE,
  MASCOT_SPRITE,
  PLAYER_PALETTE,
  PLAYER_SPRITE,
} from '../components/pixel/sprites'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { toUserMessage } from '../lib/errors'
import { continuePath } from '../lib/progress'
import type { GameProgress } from '../types'
import styles from './EndingPage.module.css'

interface EndingSceneProps {
  progress: GameProgress
}

function EndingScene({ progress }: EndingSceneProps) {
  return (
    <PixelPanel className={styles.scene} tone="dark">
      <div className={styles.sceneHead}>
        <p className={styles.eyebrow}>2046 · Le glitch se stabilise</p>
        <h2 className={styles.title} id="ending-title">
          Le portail restauré
        </h2>
        <p className={styles.copy}>
          Quatre ères, quatre mémoires. Les vitrines brillent toutes, et la ville
          respire à nouveau.
        </p>
      </div>

      <div className={styles.room}>
        <span className={styles.portal}>
          <PixelPortal state="restored" />
        </span>
        <span className={styles.player}>
          <PixelSprite
            rows={PLAYER_SPRITE}
            palette={PLAYER_PALETTE}
            label="Votre avatar pixel, enfin stable en 2046"
          />
        </span>
      </div>

      <div className={styles.progressRow}>
        <EraPips progress={progress} />
        <span className={styles.progressLabel}>Chronique complétée</span>
      </div>
    </PixelPanel>
  )
}

interface EndingActionsProps {
  busy: boolean
  error: string | null
  onReplay: () => void
}

function EndingActions({ busy, error, onReplay }: EndingActionsProps) {
  return (
    <DialogBox
      name="BYTE"
      actions={
        <>
          <PixelLink to="/" variant="ghost">
            Titre
          </PixelLink>
          <PixelButton disabled={busy} onClick={onReplay}>
            {busy ? 'Préparation…' : 'Rejouer'}
          </PixelButton>
        </>
      }
    >
      <div className={styles.narrator}>
        <span className={styles.mascot} aria-hidden="true">
          <PixelSprite rows={MASCOT_SPRITE} palette={MASCOT_PALETTE} />
        </span>
        <p>
          Vous avez traversé le temps et recomposé le portail. Les souvenirs de
          2006 à 2046 sont de nouveau entiers. Merci de les avoir veillés avec
          moi.
        </p>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </DialogBox>
  )
}

export function EndingPage() {
  const { progress, startNewGame } = usePlayerOutlet()
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!progress.completed) {
    return <Navigate to={continuePath(progress)} replace />
  }

  async function launchNewGame() {
    setError(null)
    setBusy(true)

    try {
      await startNewGame()
      navigate('/intro', { replace: true })
    } catch (startError) {
      setError(toUserMessage(startError))
      setConfirmOpen(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.stage} aria-labelledby="ending-title">
      <EndingScene progress={progress} />
      <EndingActions
        busy={busy}
        error={error}
        onReplay={() => setConfirmOpen(true)}
      />
      <ConfirmNewGameDialog
        open={confirmOpen}
        busy={busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void launchNewGame()}
      />
    </section>
  )
}
