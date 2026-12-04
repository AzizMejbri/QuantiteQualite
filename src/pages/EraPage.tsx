import { useEffect, useState, type CSSProperties } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { DialogBox } from '../components/DialogBox'
import { ErrorPanel } from '../components/ErrorPanel'
import { NarratorChat } from '../components/NarratorChat'
import { EraPips } from '../components/pixel/EraPips'
import { PixelButton } from '../components/pixel/PixelButton'
import { PixelLink } from '../components/pixel/PixelLink'
import { PixelPanel } from '../components/pixel/PixelPanel'
import { PixelSprite } from '../components/pixel/PixelSprite'
import { LoadingPanel } from '../components/LoadingPanel'
import { MASCOT_PALETTE, MASCOT_SPRITE } from '../components/pixel/sprites'
import { useEraEvents } from '../hooks/useEraEvents'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { ERAS, ERA_META, isEra, type Era } from '../lib/era'
import { canAccessEra } from '../lib/progress'
import type { GameProgress, HistoricalEvent } from '../types'
import styles from './EraPage.module.css'

type EventMode = 'revealing' | 'narrating' | 'menu' | 'asking'

function EraHud({
  era,
  progress,
  eventIndex,
  eventCount,
}: {
  era: Era
  progress: GameProgress
  eventIndex: number
  eventCount: number
}) {
  const index = ERAS.indexOf(era)

  return (
    <div
      className={styles.hud}
      style={{ '--era-accent': ERA_META[era].accent } as CSSProperties}
    >
      <span className={styles.hudEra}>Ère {era}</span>
      <EraPips progress={progress} />
      <span className={styles.hudMeta}>
        Archive {index + 1} / {ERAS.length} · Événement {eventIndex + 1} /{' '}
        {eventCount}
      </span>
    </div>
  )
}

function spriteRows(spriteKey: string): string[] {
  const seed = [...spriteKey].reduce(
    (value, character) => value + character.charCodeAt(0),
    0,
  )
  const paletteKeys = ['x', 'w', 'd']

  return Array.from({ length: 8 }, (_row, y) =>
    Array.from({ length: 8 }, (_column, x) => {
      const value = (seed + x * 7 + y * 13 + x * y) % 9
      return value < 2 ? '.' : paletteKeys[value % paletteKeys.length]
    }).join(''),
  )
}

function EventStage({
  event,
  eventNumber,
  resolution,
  era,
}: {
  event: HistoricalEvent
  eventNumber: number
  resolution: number
  era: Era
}) {
  return (
    <PixelPanel
      className={styles.eventStage}
      tone="dark"
      style={{ '--era-accent': ERA_META[era].accent } as CSSProperties}
    >
      <div className={styles.eventHead}>
        <span className={styles.eventTag}>Événement {eventNumber}</span>
        <span className={styles.eventYear}>{event.year}</span>
      </div>
      <div
        className={styles.illustration}
        data-resolution={resolution}
        role="img"
        aria-label={`Illustration pixel temporaire : ${event.title}`}
      >
        <PixelSprite
          rows={spriteRows(event.spriteKey)}
          palette={{
            x: ERA_META[era].accent,
            w: 'var(--text)',
            d: 'var(--bg-mid)',
          }}
        />
      </div>
      <div className={styles.eventLabels}>
        <span
          className={`${styles.eventMarker} ${
            event.isGood ? styles.good : styles.bad
          }`}
        >
          {event.isGood ? '◆ Événement positif' : '◆ Événement difficile'}
        </span>
        {event.isProjected ? (
          <span className={styles.simulated}>SIMULÉ · PROJECTION</span>
        ) : null}
      </div>
      <h3 className={styles.eventTitle}>{event.title}</h3>
      <p className={styles.eventCopy}>{event.description}</p>
    </PixelPanel>
  )
}

function EventExperience({
  era,
  event,
  eventIndex,
  eventCount,
  onNext,
}: {
  era: Era
  event: HistoricalEvent
  eventIndex: number
  eventCount: number
  onNext: () => void
}) {
  const [mode, setMode] = useState<EventMode>('revealing')
  const [resolution, setResolution] = useState(8)
  const [narrationIndex, setNarrationIndex] = useState(0)
  const [visibleNarration, setVisibleNarration] = useState('')
  const lastEvent = eventIndex === eventCount - 1
  const currentNarration = event.narration[narrationIndex] ?? ''

  useEffect(() => {
    if (mode !== 'revealing') {
      return
    }

    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (reducedMotion) {
      setResolution(64)
      setMode('narrating')
      return
    }

    const timer = window.setTimeout(() => {
      if (resolution >= 64) {
        setMode('narrating')
      } else {
        setResolution((current) => current * 2)
      }
    }, 100)

    return () => window.clearTimeout(timer)
  }, [mode, resolution])

  useEffect(() => {
    if (mode !== 'narrating') {
      return
    }

    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (reducedMotion) {
      setVisibleNarration(currentNarration)
      return
    }

    let visibleLength = 0
    setVisibleNarration('')
    const timer = window.setInterval(() => {
      visibleLength += 1
      setVisibleNarration(currentNarration.slice(0, visibleLength))
      if (visibleLength >= currentNarration.length) {
        window.clearInterval(timer)
      }
    }, 16)

    return () => window.clearInterval(timer)
  }, [currentNarration, mode])

  function advanceNarration() {
    if (visibleNarration.length < currentNarration.length) {
      setVisibleNarration(currentNarration)
      return
    }

    if (narrationIndex + 1 < event.narration.length) {
      setNarrationIndex((index) => index + 1)
      return
    }

    setMode('menu')
  }

  let dialogContent
  if (mode === 'revealing') {
    dialogContent = <p>Les pixels se rassemblent autour de ce souvenir…</p>
  } else if (mode === 'narrating') {
    dialogContent = (
      <p className={styles.narrationText} aria-live="polite">
        {visibleNarration}
      </p>
    )
  } else if (mode === 'menu') {
    dialogContent = (
      <p aria-live="polite">
        Voilà ce que cette archive nous raconte. Que souhaitez-vous faire ?
      </p>
    )
  } else {
    dialogContent = <NarratorChat key={event.id} event={event} />
  }

  let dialogActions
  if (mode === 'narrating') {
    dialogActions = (
      <PixelButton onClick={advanceNarration}>
        {visibleNarration.length < currentNarration.length
          ? 'Afficher le texte'
          : narrationIndex + 1 < event.narration.length
            ? 'Continuer'
            : 'Voir les options'}
      </PixelButton>
    )
  } else if (mode === 'menu') {
    dialogActions = (
      <>
        <PixelButton onClick={() => setMode('asking')}>
          Demander à Byte
        </PixelButton>
        {lastEvent ? (
          <PixelLink to="/museum" variant="ghost">
            Retour au musée
          </PixelLink>
        ) : (
          <PixelButton onClick={onNext}>Événement suivant</PixelButton>
        )}
      </>
    )
  } else if (mode === 'asking') {
    dialogActions = (
      <PixelButton onClick={() => setMode('menu')} variant="ghost">
        Terminer les questions
      </PixelButton>
    )
  }

  return (
    <>
      <EventStage
        event={event}
        eventNumber={eventIndex + 1}
        resolution={resolution}
        era={era}
      />
      <DialogBox name="BYTE" actions={dialogActions}>
        <div className={styles.narrator}>
          <span className={styles.mascot} aria-hidden="true">
            <PixelSprite rows={MASCOT_SPRITE} palette={MASCOT_PALETTE} />
          </span>
          <div className={styles.dialogContent}>{dialogContent}</div>
        </div>
      </DialogBox>
    </>
  )
}

function UnknownEra() {
  return (
    <section className={styles.unknown} aria-labelledby="unknown-era-title">
      <PixelPanel className={styles.unknownPanel} tone="dark">
        <p className={styles.unknownCode} aria-hidden="true">
          ?
        </p>
        <p className={styles.eyebrow}>Coordonnée inconnue</p>
        <h2 className={styles.unknownTitle} id="unknown-era-title">
          Ère inconnue
        </h2>
        <p className={styles.unknownCopy}>
          Cette période n'existe pas dans le portail.
        </p>
        <PixelLink to="/museum">Retour au musée</PixelLink>
      </PixelPanel>
    </section>
  )
}

export function EraPage() {
  const { eraId } = useParams()
  const { progress } = usePlayerOutlet()

  if (!isEra(eraId)) {
    return <UnknownEra />
  }

  if (progress.completed) {
    return <Navigate to="/ending" replace />
  }

  if (!canAccessEra(progress, eraId)) {
    return <Navigate to="/museum" replace state={{ lockedEra: eraId }} />
  }

  return <AccessibleEraPage era={eraId} progress={progress} />
}

function AccessibleEraPage({
  era,
  progress,
}: {
  era: Era
  progress: GameProgress
}) {
  const { status, events, error, retry } = useEraEvents(era)
  const [eventIndex, setEventIndex] = useState(0)

  if (status === 'loading') {
    return <LoadingPanel message="Chargement des archives de l'époque…" />
  }

  if (status === 'error') {
    return (
      <ErrorPanel
        title="Archives indisponibles"
        message={error}
        onRetry={retry}
      />
    )
  }

  if (status === 'empty') {
    return (
      <section className={styles.stage} aria-labelledby="era-title">
        <PixelPanel className={styles.emptyPanel} tone="dark">
          <h2 id="era-title">Aucun événement disponible</h2>
          <p>Les archives de cette époque sont momentanément vides.</p>
          <PixelButton onClick={retry}>Réessayer</PixelButton>
          <PixelLink to="/museum" variant="ghost">
            Retour au musée
          </PixelLink>
        </PixelPanel>
      </section>
    )
  }

  const event = events[eventIndex]
  if (!event) {
    return (
      <ErrorPanel
        title="Archive introuvable"
        message="L'événement demandé ne figure pas dans cette époque."
        onRetry={() => setEventIndex(0)}
      />
    )
  }

  return (
    <section
      className={styles.stage}
      aria-labelledby="era-title"
      style={{ '--era-accent': ERA_META[era].accent } as CSSProperties}
    >
      <EraHud
        era={era}
        progress={progress}
        eventIndex={eventIndex}
        eventCount={events.length}
      />
      <div className={styles.heading}>
        <p className={styles.eyebrow}>Ère active · Archive restaurée</p>
        <h2 className={styles.title} id="era-title">
          {era}
        </h2>
      </div>
      <EventExperience
        key={event.id}
        era={era}
        event={event}
        eventIndex={eventIndex}
        eventCount={events.length}
        onNext={() =>
          setEventIndex((index) => Math.min(index + 1, events.length - 1))
        }
      />
    </section>
  )
}
