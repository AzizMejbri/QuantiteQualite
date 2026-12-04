import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { DialogBox } from '../components/DialogBox'
import { PixelButton } from '../components/pixel/PixelButton'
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
import styles from './IntroPage.module.css'

function Skyline() {
  return (
    <div className={styles.skyline} aria-hidden="true">
      <span className={`${styles.building} ${styles.b1}`} />
      <span className={`${styles.building} ${styles.b2}`} />
      <span className={`${styles.building} ${styles.b3}`} />
      <span className={`${styles.building} ${styles.b4}`} />
      <span className={`${styles.building} ${styles.b5}`} />
      <span className={`${styles.building} ${styles.b6}`} />
      <span className={`${styles.building} ${styles.b7}`} />
    </div>
  )
}

function IntroScene() {
  return (
    <div className={styles.scene}>
      <Skyline />
      <div className={styles.sceneCopy}>
        <p className={styles.eyebrow}>2046 · Faille temporelle</p>
        <h2 className={styles.title} id="intro-title">
          2046
        </h2>
        <p className={styles.copy}>
          Un éclair traverse la ville. Le portail se fissure, et vos souvenirs
          se dispersent en pixels.
        </p>
      </div>
      <div className={styles.player}>
        <PixelSprite
          rows={PLAYER_SPRITE}
          palette={PLAYER_PALETTE}
          label="Votre avatar pixel, pris dans la faille temporelle"
        />
      </div>
    </div>
  )
}

export function IntroPage() {
  const { progress, enterMuseum } = usePlayerOutlet()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleContinue = useCallback(async () => {
    if (busy) {
      return
    }

    setBusy(true)
    setError(null)

    try {
      await enterMuseum()
      navigate('/museum', { replace: true })
    } catch (enterError) {
      setError(toUserMessage(enterError))
    } finally {
      setBusy(false)
    }
  }, [busy, enterMuseum, navigate])

  const continueRef = useRef(handleContinue)
  continueRef.current = handleContinue

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') {
        return
      }

      event.preventDefault()
      void continueRef.current()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  if (progress.completed) {
    return <Navigate to="/ending" replace />
  }

  if (progress.current_era !== 'intro') {
    return <Navigate to={continuePath(progress)} replace />
  }

  if (progress.unlocked_eras.length === 0) {
    return <Navigate to="/" replace />
  }

  return (
    <section className={styles.stage} aria-labelledby="intro-title">
      <IntroScene />

      <DialogBox
        name="BYTE"
        actions={
          <PixelButton
            disabled={busy}
            onClick={() => void handleContinue()}
          >
            {busy ? 'Reconstruction…' : 'Entrer dans le musée'}
          </PixelButton>
        }
      >
        <div className={styles.mascotLine}>
          <span className={styles.mascot} aria-hidden="true">
            <PixelSprite rows={MASCOT_SPRITE} palette={MASCOT_PALETTE} />
          </span>
          <p>
            Vous voilà ! Le portail vous a déposé ici. Je suis Byte, votre guide.
            Le musée est encore fissuré, mais vos souvenirs peuvent le
            reconstruire.
          </p>
        </div>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </DialogBox>

      <div className={styles.footer}>
        <PixelButton
          disabled={busy}
          onClick={() => void handleContinue()}
          size="small"
          variant="ghost"
        >
          Passer l'intro
        </PixelButton>
        <span className={styles.footerHint}>Échap pour passer</span>
      </div>
    </section>
  )
}
