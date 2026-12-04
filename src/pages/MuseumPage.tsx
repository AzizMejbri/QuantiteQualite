import { useRef, useState, type CSSProperties } from 'react'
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
import { PUZZLE_CONFIGS } from '../lib/puzzle'
import { finishedEras, hasSavedGame, nextDestination } from '../lib/progress'
import { computeWagerOdds, hintRateFrom, resolveWager } from '../lib/wager'
import type { GameProgress } from '../types'
import styles from './MuseumPage.module.css'

const WAGER_STEP = 10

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

interface WagerResult {
  readonly won: boolean
  readonly payoutChips: number
  readonly newBalance: number
}

function WagerOffer({
  chips,
  multiplier,
  bet,
  onBetChange,
  onAccept,
  onSkip,
}: {
  chips: number
  multiplier: number
  bet: number
  onBetChange: (bet: number) => void
  onAccept: () => void
  onSkip: () => void
}) {
  if (chips < WAGER_STEP) {
    return (
      <div className={styles.wager}>
        <p className={styles.dialogCopy}>
          BYTE grésille. « Plus assez de jetons pour parier. Le portail
          reste jouable, sans filet. »
        </p>
        <PixelButton onClick={onSkip}>Assembler le portail</PixelButton>
      </div>
    )
  }

  return (
    <div className={styles.wager}>
      <p className={styles.dialogCopy}>
        BYTE fait tourner un jeton dans ses circuits. « Je te parie{' '}
        <strong>×{multiplier}</strong> tes jetons que tu restaures ce
        portail sans mon indice, et sans tout réinitialiser. »
      </p>
      <div className={styles.wagerStepper}>
        <PixelButton
          size="small"
          variant="ghost"
          disabled={bet <= 0}
          aria-label="Diminuer le pari"
          onClick={() => onBetChange(Math.max(0, bet - WAGER_STEP))}
        >
          −
        </PixelButton>
        <span className={styles.wagerAmount}>{bet} jeton{bet === 1 ? '' : 's'}</span>
        <PixelButton
          size="small"
          variant="ghost"
          disabled={bet >= chips}
          aria-label="Augmenter le pari"
          onClick={() => onBetChange(Math.min(chips, bet + WAGER_STEP))}
        >
          +
        </PixelButton>
      </div>
      <div className={styles.actions}>
        <PixelButton disabled={bet <= 0} onClick={onAccept}>
          Accepter le pari
        </PixelButton>
        <PixelButton variant="ghost" onClick={onSkip}>
          Jouer sans pari
        </PixelButton>
      </div>
    </div>
  )
}

type WagerPhase = 'offering' | 'active' | 'skipped'

function PortalDialog({
  progress,
  open,
  busy,
  error,
  wagerPhase,
  wagerBet,
  wagerMultiplier,
  wagerResult,
  onClose,
  onOpen,
  onBetChange,
  onAcceptWager,
  onSkipWager,
  onHintShown,
  onReset,
  onPuzzleSolved,
}: {
  progress: GameProgress
  open: boolean
  busy: boolean
  error: string | null
  wagerPhase: WagerPhase
  wagerBet: number
  wagerMultiplier: number
  wagerResult: WagerResult | null
  onClose: () => void
  onOpen: (target: Era) => void
  onBetChange: (bet: number) => void
  onAcceptWager: () => void
  onSkipWager: () => void
  onHintShown: () => void
  onReset: () => void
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
      {wagerResult ? (
        <p className={styles.dialogCopy}>
          {wagerResult.won
            ? `Pari gagné : +${wagerResult.payoutChips} jetons (solde : ${wagerResult.newBalance}).`
            : `Pari perdu : -${-wagerResult.payoutChips} jetons (solde : ${wagerResult.newBalance}).`}
        </p>
      ) : null}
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
          {!progress.puzzle_solved && wagerPhase === 'offering' ? (
            <WagerOffer
              chips={progress.chips}
              multiplier={wagerMultiplier}
              bet={wagerBet}
              onBetChange={onBetChange}
              onAccept={onAcceptWager}
              onSkip={onSkipWager}
            />
          ) : null}
          {!progress.puzzle_solved && wagerPhase !== 'offering' ? (
            <PortalPuzzle
              key={target ?? 'none'}
              era={target ?? '2006-2016'}
              onSolved={onPuzzleSolved}
              onHintShown={onHintShown}
              onReset={onReset}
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
  const [wagerPhase, setWagerPhase] = useState<WagerPhase>('offering')
  const [wagerBet, setWagerBet] = useState(WAGER_STEP)
  const [wagerResult, setWagerResult] = useState<WagerResult | null>(null)
  const usedHelpRef = useRef(false)
  const next = nextDestination(progress)
  const nextLabel =
    next ?? (progress.completed ? 'fin de la chronique' : 'aucune partie en cours')
  const wagerVariant = PUZZLE_CONFIGS[next ?? '2006-2016'].variant
  const wagerOdds = computeWagerOdds(
    wagerVariant,
    hintRateFrom(progress.wager_wins, progress.wager_attempts),
  )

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
        chips: progress.chips,
        wager_wins: progress.wager_wins,
        wager_attempts: progress.wager_attempts,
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

    let chips = progress.chips
    let wagerWins = progress.wager_wins
    let wagerAttempts = progress.wager_attempts

    if (wagerPhase === 'active') {
      const resolution = resolveWager(wagerBet, usedHelpRef.current, wagerOdds)
      chips += resolution.payoutChips
      wagerAttempts += 1
      wagerWins += resolution.won ? 1 : 0
      setWagerResult({ ...resolution, newBalance: chips })
    }

    try {
      await saveProgress({
        current_era: 'museum',
        puzzle_solved: true,
        unlocked_eras: [...progress.unlocked_eras],
        completed: progress.completed,
        chips,
        wager_wins: wagerWins,
        wager_attempts: wagerAttempts,
      })
    } catch (solveError) {
      setPortalError(toUserMessage(solveError))
      throw solveError
    }
  }

  function openPortalDialog() {
    setPortalError(null)
    setWagerPhase('offering')
    setWagerBet(Math.min(WAGER_STEP, progress.chips))
    setWagerResult(null)
    usedHelpRef.current = false
    setPortalOpen(true)
  }

  function markHelpUsed() {
    usedHelpRef.current = true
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

      <MuseumRoom progress={progress} onPortal={openPortalDialog} />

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
        wagerPhase={wagerPhase}
        wagerBet={wagerBet}
        wagerMultiplier={wagerOdds.multiplier}
        wagerResult={wagerResult}
        onClose={() => setPortalOpen(false)}
        onOpen={(target) => void openPortal(target)}
        onBetChange={setWagerBet}
        onAcceptWager={() => setWagerPhase('active')}
        onSkipWager={() => setWagerPhase('skipped')}
        onHintShown={markHelpUsed}
        onReset={markHelpUsed}
        onPuzzleSolved={() => solvePuzzle()}
      />
    </section>
  )
}
