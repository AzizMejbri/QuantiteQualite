import { useState, type CSSProperties } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { EraPips } from '../components/pixel/EraPips'
import { PixelButton } from '../components/pixel/PixelButton'
import { PixelLink } from '../components/pixel/PixelLink'
import { PixelModal } from '../components/pixel/PixelModal'
import { PixelPanel } from '../components/pixel/PixelPanel'
import { PixelPortal } from '../components/pixel/PixelPortal'
import { PortalPuzzle } from '../components/puzzle/PortalPuzzle'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { ERAS, ERA_META, type Era } from '../lib/era'
import { toUserMessage } from '../lib/errors'
import { readLockedEra } from '../lib/navigation'
import { finishedEras, hasSavedGame, nextDestination } from '../lib/progress'
import type { GameProgress } from '../types'
import styles from './MuseumPage.module.css'

const CASE_LABELS = {
  lit: 'Reconstruite',
  target: 'À ouvrir',
  locked: 'Verrouillée',
} as const

const CASE_CLASSES = {
  lit: styles.lit,
  target: styles.target,
  locked: styles.caseLocked,
} as const

function DisplayCase({
  era,
  state,
}: {
  era: Era
  state: keyof typeof CASE_LABELS
}) {
  return (
    <li
      className={`${styles.case} ${CASE_CLASSES[state]}`}
      style={{ '--era-accent': ERA_META[era].accent } as CSSProperties}
    >
      <span className={styles.artifact} aria-hidden="true" />
      <span className={styles.caseYears}>{era}</span>
      <span className={styles.caseLabel}>{CASE_LABELS[state]}</span>
    </li>
  )
}

function MuseumRoom({
  progress,
  onPortal,
}: {
  progress: GameProgress
  onPortal: () => void
}) {
  const finished = finishedEras(progress)
  const target = nextDestination(progress)

  return (
    <PixelPanel className={styles.scene} tone="dark">
      <div className={styles.sceneHead}>
        <p className={styles.eyebrow}>Hall principal · Musée des ères fracturées</p>
        <h2 className={styles.title} id="museum-title">
          Le musée
        </h2>
        <p className={styles.copy}>
          Les vitrines s'allument une à une. Le portail, lui, attend encore ses
          fragments.
        </p>
      </div>

      <div className={styles.room}>
        <button
          className={styles.portalButton}
          type="button"
          aria-label="Examiner le portail"
          onClick={onPortal}
        >
          <span className={styles.portalFrame}>
            <PixelPortal
              state={progress.puzzle_solved ? 'restored' : 'broken'}
            />
          </span>
          <span className={styles.portalCaption}>
            {progress.puzzle_solved ? 'Portail restauré' : 'Portail brisé'}
          </span>
        </button>

        <ol className={styles.cases} aria-label="Vitrines des ères">
          {ERAS.map((era) => {
            const state = finished.includes(era)
              ? 'lit'
              : target === era
                ? 'target'
                : 'locked'

            return <DisplayCase key={era} era={era} state={state} />
          })}
        </ol>
      </div>
    </PixelPanel>
  )
}

function PortalDialog({
  progress,
  open,
  busy,
  error,
  onClose,
  onOpen,
  onPuzzleSolved,
}: {
  progress: GameProgress
  open: boolean
  busy: boolean
  error: string | null
  onClose: () => void
  onOpen: (target: Era) => void
  onPuzzleSolved: () => Promise<void>
}) {
  const target = nextDestination(progress)
  const canOpen =
    progress.puzzle_solved && target !== null && !progress.completed
  const message = canOpen
    ? `Le portail est stable. La destination ${target} vous attend derrière ses fragments.`
    : "Le portail est encore scellé. Ses fragments refusent de s'assembler pour l'instant."

  return (
    <PixelModal open={open} title="Le Portail Brisé" onClose={onClose}>
      <p className={styles.dialogCopy}>{message}</p>
      {error ? (
        <p className={styles.dialogError} role="alert">
          {error}
        </p>
      ) : null}
      {progress.puzzle_solved && target !== null && !progress.completed ? (
        <PixelButton disabled={busy} onClick={() => onOpen(target)}>
          {busy ? 'Ouverture…' : 'Ouvrir le portail'}
        </PixelButton>
      ) : (
        <>
          {!progress.puzzle_solved ? (
            <PortalPuzzle
              key={target ?? 'none'}
              era={target ?? '2006-2016'}
              onSolved={onPuzzleSolved}
            />
          ) : null}
          <PixelButton onClick={onClose} variant="ghost">
            Fermer le panneau
          </PixelButton>
        </>
      )}
    </PixelModal>
  )
}

export function MuseumPage() {
  const { progress, saveProgress } = usePlayerOutlet()
  const navigate = useNavigate()
  const location = useLocation()
  const lockedEra = readLockedEra(location.state)
  const [portalOpen, setPortalOpen] = useState(false)
  const [portalBusy, setPortalBusy] = useState(false)
  const [portalError, setPortalError] = useState<string | null>(null)
  const next = nextDestination(progress)
  const nextLabel =
    next ?? (progress.completed ? 'fin de la chronique' : 'aucune partie en cours')

  if (!hasSavedGame(progress)) {
    return <Navigate to="/" replace />
  }

  async function openPortal(target: Era) {
    setPortalBusy(true)
    setPortalError(null)

    try {
      await saveProgress({
        current_era: target,
        puzzle_solved: true,
        unlocked_eras: [...progress.unlocked_eras],
        completed: progress.completed,
      })
      setPortalOpen(false)
      navigate(`/era/${target}`)
    } catch (openError) {
      setPortalError(toUserMessage(openError))
    } finally {
      setPortalBusy(false)
    }
  }

  async function solvePuzzle() {
    setPortalError(null)

    try {
      await saveProgress({
        current_era: 'museum',
        puzzle_solved: true,
        unlocked_eras: [...progress.unlocked_eras],
        completed: progress.completed,
      })
    } catch (solveError) {
      setPortalError(toUserMessage(solveError))
      throw solveError
    }
  }

  return (
    <section className={styles.stage} aria-labelledby="museum-title">
      <div className={styles.hud}>
        <span className={styles.hudTitle}>Musée</span>
        <EraPips progress={progress} />
        <span className={styles.hudNext}>
          Prochaine destination : {nextLabel}
        </span>
      </div>

      {lockedEra ? (
        <p className={styles.lockedAlert} role="alert">
          L'ère {lockedEra} est verrouillée. Terminez le portail de l'ère en
          cours pour l'ouvrir.
        </p>
      ) : null}

      <MuseumRoom
        progress={progress}
        onPortal={() => {
          setPortalError(null)
          setPortalOpen(true)
        }}
      />

      <div className={styles.actions}>
        <PixelLink to="/" variant="ghost">
          Retour au titre
        </PixelLink>
        {progress.completed ? (
          <PixelLink to="/ending">Voir l'épilogue</PixelLink>
        ) : null}
      </div>

      <PortalDialog
        progress={progress}
        open={portalOpen}
        busy={portalBusy}
        error={portalError}
        onClose={() => setPortalOpen(false)}
        onOpen={(target) => void openPortal(target)}
        onPuzzleSolved={() => solvePuzzle()}
      />
    </section>
  )
}
