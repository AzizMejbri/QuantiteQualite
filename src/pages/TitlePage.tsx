import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { ConfirmNewGameDialog } from '../components/ConfirmNewGameDialog'
import { ErrorPanel } from '../components/ErrorPanel'
import { LoadingPanel } from '../components/LoadingPanel'
import { PixelButton } from '../components/pixel/PixelButton'
import { PixelLink } from '../components/pixel/PixelLink'
import { PixelPanel } from '../components/pixel/PixelPanel'
import { PixelPortal } from '../components/pixel/PixelPortal'
import { SettingsDialog } from '../components/SettingsDialog'
import { usePlayerData } from '../hooks/usePlayerData'
import { ERAS } from '../lib/era'
import { toUserMessage } from '../lib/errors'
import { continuePath, hasSavedGame } from '../lib/progress'
import styles from './TitlePage.module.css'

function EraTrack() {
  return (
    <ol className={styles.eras} aria-label="Les quatre ères">
      {ERAS.map((era, index) => (
        <li key={era} className={styles.era}>
          <span className={styles.eraIndex}>
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className={styles.eraYears}>{era}</span>
        </li>
      ))}
    </ol>
  )
}

function TitleHero() {
  return (
    <div className={styles.hero}>
      <p className={styles.eyebrow}>Nuit de l'Info 2026 · TPS Challenge</p>
      <h2
        className={styles.logo}
        data-text="The Shattered Portal"
        aria-label="The Shattered Portal"
        id="title-heading"
      >
        The Shattered Portal
      </h2>
      <p className={styles.lede}>
        Le temps se fissure. Quatre ères dorment derrière un portail brisé.
        Reconstruisez-le, souvenir après souvenir.
      </p>
      <PixelLink to="/login">Se connecter / S'inscrire</PixelLink>
      <EraTrack />
    </div>
  )
}

function AnonymousTitle() {
  return (
    <section className={styles.stage} aria-labelledby="title-heading">
      <TitleHero />
      <PixelPanel className={styles.portalCard} tone="dark">
        <span className={styles.portalGlow} aria-hidden="true">
          <PixelPortal state="broken" />
        </span>
        <p className={styles.portalLabel}>Portail brisé</p>
        <p className={styles.portalCopy}>
          Le musée ouvre à la nuit tombée. Un visiteur suffira à rallumer les
          vitrines.
        </p>
      </PixelPanel>
    </section>
  )
}

interface PlayerMenuProps {
  displayName: string
  saved: boolean
  busy: boolean
  error: string | null
  onStart: () => void
  onSettings: () => void
  onContinue: () => void
}

function PlayerMenu({
  displayName,
  saved,
  busy,
  error,
  onStart,
  onSettings,
  onContinue,
}: PlayerMenuProps) {
  return (
    <PixelPanel
      className={styles.menu}
      tone="dark"
      aria-labelledby="player-heading"
    >
      <p className={styles.eyebrow}>Visiteur authentifié</p>
      <h2 className={styles.menuTitle} id="player-heading">
        Bienvenue, {displayName}
      </h2>
      <p className={styles.menuCopy}>
        {saved
          ? 'Votre progression vous attend. Reprenez la chronique ou repartez de zéro.'
          : 'Aucune partie enregistrée. Lancez une nouvelle partie pour fissurer le temps.'}
      </p>

      <div className={styles.actions}>
        <PixelButton disabled={busy} onClick={onStart}>
          {busy ? 'Préparation…' : 'Nouvelle partie'}
        </PixelButton>
        {saved ? (
          <PixelButton disabled={busy} onClick={onContinue} variant="ghost">
            Continuer
          </PixelButton>
        ) : null}
        <PixelButton disabled={busy} onClick={onSettings} variant="ghost">
          Réglages
        </PixelButton>
      </div>

      {error ? (
        <PixelPanel className={styles.error} role="alert" tone="default">
          <p>{error}</p>
        </PixelPanel>
      ) : null}
    </PixelPanel>
  )
}

export function TitlePage() {
  const { status } = useAuth()
  const player = usePlayerData()
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (status === 'loading') {
    return <LoadingPanel message="Restauration de la session…" />
  }

  if (status === 'anonymous') {
    return <AnonymousTitle />
  }

  if (player.status === 'error') {
    return (
      <ErrorPanel
        title="Progression indisponible"
        message={player.error}
        onRetry={player.reload}
      />
    )
  }

  if (!player.outlet) {
    return <LoadingPanel message="Chargement de la progression…" />
  }

  const { profile, progress, startNewGame, updateDisplayName } = player.outlet
  const saved = hasSavedGame(progress)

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

  function handleStart() {
    setError(null)

    if (saved) {
      setConfirmOpen(true)
      return
    }

    void launchNewGame()
  }

  return (
    <section className={styles.stage} aria-labelledby="title-heading">
      <TitleHero />
      <PlayerMenu
        displayName={profile.display_name}
        saved={saved}
        busy={busy}
        error={error}
        onStart={handleStart}
        onSettings={() => setSettingsOpen(true)}
        onContinue={() => navigate(continuePath(progress))}
      />

      <ConfirmNewGameDialog
        open={confirmOpen}
        busy={busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void launchNewGame()}
      />
      <SettingsDialog
        open={settingsOpen}
        displayName={profile.display_name}
        onClose={() => setSettingsOpen(false)}
        onSave={updateDisplayName}
      />
    </section>
  )
}
