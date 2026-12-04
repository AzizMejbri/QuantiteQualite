import { useEffect, useState, type FormEvent, type CSSProperties } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { DialogBox } from '../components/DialogBox'
import { ErrorPanel } from '../components/ErrorPanel'
import { LoadingPanel } from '../components/LoadingPanel'
import { EraPips } from '../components/pixel/EraPips'
import {
  EVENT_PALETTE,
  EVENT_SPRITES,
  UNKNOWN_EVENT_SPRITE,
} from '../components/pixel/eventSprites'
import { PixelButton } from '../components/pixel/PixelButton'
import { PixelLink } from '../components/pixel/PixelLink'
import { PixelPanel } from '../components/pixel/PixelPanel'
import { PixelSprite } from '../components/pixel/PixelSprite'
import { MASCOT_PALETTE, MASCOT_SPRITE } from '../components/pixel/sprites'
import { useEraEvents } from '../hooks/useEraEvents'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { toUserMessage } from '../lib/errors'
import { ERAS, ERA_META, isEra, type Era } from '../lib/era'
import { canAccessEra } from '../lib/progress'
import type { GameProgress, HistoricalEvent } from '../types'
import styles from './EraPage.module.css'

function EraHud({
  era,
  progress,
  eventIndex,
  eventCount,
}: {
  era: Era
  progress: GameProgress
  eventIndex: number | null
  eventCount: number
}) {
  const index = ERAS.indexOf(era)
  const eventLabel =
    eventIndex === null || eventCount === 0
      ? '—'
      : `${eventIndex + 1} / ${eventCount}`

  return (
    <div className={styles.hud}>
      <span className={styles.hudEra}>Ère {era}</span>
      <EraPips progress={progress} />
      <span className={styles.hudMeta}>
        Archive {index + 1} / {ERAS.length} · Événement {eventLabel}
      </span>
    </div>
  )
}

function EventStage({
  event,
  index,
}: {
  event: HistoricalEvent
  index: number
}) {
  const meta = ERA_META[event.era]

  return (
    <PixelPanel
      className={styles.eventStage}
      tone="dark"
      style={{ '--era-accent': meta.accent } as CSSProperties}
    >
      <div className={styles.eventHead}>
        <span className={styles.eventTag}>
          Événement {String(index + 1).padStart(2, '0')}
        </span>
        <span className={styles.eventYear}>{event.year}</span>
      </div>
      <EventIllustration event={event} />
      <div className={styles.eventBadges}>
        <span
          className={event.isGood ? styles.goodMarker : styles.badMarker}
        >
          {event.isGood ? '+ Événement positif' : '− Événement négatif'}
        </span>
        {event.isProjected ? (
          <span className={styles.projectedMarker}>Simulé</span>
        ) : null}
      </div>
      <h3 className={styles.eventTitle}>{event.title}</h3>
      <p className={styles.eventCopy}>{event.description}</p>
    </PixelPanel>
  )
}

function EventIllustration({ event }: { event: HistoricalEvent }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (event.imageUrl && failedUrl !== event.imageUrl) {
    return (
      <img
        src={event.imageUrl}
        alt={event.title}
        className={styles.eventPhoto}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(event.imageUrl)}
      />
    )
  }

  return (
    <PixelSprite
      rows={EVENT_SPRITES[event.spriteKey] ?? UNKNOWN_EVENT_SPRITE}
      palette={EVENT_PALETTE}
      label={event.title}
      className={styles.illustration}
    />
  )
}

interface ChatMessage {
  question: string
  answer: string
}

const CHAT_SUGGESTIONS = [
  'Pourquoi est-ce arrivé ?',
  'Qu’est-ce qui a changé ensuite ?',
  'Qui a été impliqué ?',
]

function NarratorChat({
  messages,
  question,
  onQuestionChange,
  onAsk,
}: {
  messages: ChatMessage[]
  question: string
  onQuestionChange: (value: string) => void
  onAsk: (value: string) => void
}) {
  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onAsk(question)
  }

  return (
    <div className={styles.chat}>
      <p>Pose une question sur ce souvenir. BYTE te répondra avec les faits disponibles.</p>
      {messages.length > 0 ? (
        <ol className={styles.chatHistory} aria-live="polite">
          {messages.map((message, index) => (
            <li key={`${index}-${message.question}`}>
              <p>
                <strong>Vous :</strong> {message.question}
              </p>
              <p>
                <strong>BYTE :</strong> {message.answer}
              </p>
            </li>
          ))}
        </ol>
      ) : null}
      <form className={styles.chatForm} onSubmit={submitQuestion}>
        <label htmlFor="narrator-question">Votre question</label>
        <input
          id="narrator-question"
          value={question}
          maxLength={200}
          onChange={(event) => onQuestionChange(event.target.value)}
        />
        <PixelButton type="submit" disabled={!question.trim()}>
          Envoyer
        </PixelButton>
      </form>
      <div className={styles.suggestions} aria-label="Suggestions de questions">
        {CHAT_SUGGESTIONS.map((suggestion) => (
          <PixelButton
            key={suggestion}
            size="small"
            variant="ghost"
            onClick={() => onAsk(suggestion)}
          >
            {suggestion}
          </PixelButton>
        ))}
      </div>
    </div>
  )
}

function NarratorShell({
  event,
  hasNext,
  isReturning,
  returnError,
  onNext,
  onReturn,
}: {
  event: HistoricalEvent
  hasNext: boolean
  isReturning: boolean
  returnError: string | null
  onNext: () => void
  onReturn: () => void
}) {
  const [phase, setPhase] = useState<
    'revealing' | 'narrating' | 'menu' | 'asking'
  >('revealing')
  const [narrationIndex, setNarrationIndex] = useState(0)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])

  useEffect(() => {
    setPhase('revealing')
    setNarrationIndex(0)

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setPhase('narrating')
      return
    }

    const timer = window.setTimeout(() => setPhase('narrating'), 700)
    return () => window.clearTimeout(timer)
  }, [event.id])

  function advanceNarration() {
    if (narrationIndex + 1 < event.narration.length) {
      setNarrationIndex((index) => index + 1)
      return
    }

    setPhase('menu')
  }

  function askQuestion(value: string) {
    const normalized = value.trim()
    if (!normalized) {
      return
    }

    setMessages((current) => [
      ...current,
      {
        question: normalized,
        answer:
          'Mon carnet de réponses arrive bientôt. Pour le moment, explore les informations de cette carte.',
      },
    ])
    setQuestion('')
  }

  const actions =
    phase === 'narrating' ? (
      <PixelButton onClick={advanceNarration}>
        {narrationIndex + 1 < event.narration.length
          ? 'Continuer'
          : 'Terminer le récit'}
      </PixelButton>
    ) : phase === 'menu' ? (
      <div className={styles.narratorActions}>
        <PixelButton variant="ghost" onClick={() => setPhase('asking')}>
          Poser une question à BYTE
        </PixelButton>
        {hasNext ? (
          <PixelButton onClick={onNext}>Événement suivant</PixelButton>
        ) : (
          <PixelButton disabled={isReturning} onClick={onReturn}>
            {isReturning ? 'Retour…' : 'Retour au musée'}
          </PixelButton>
        )}
      </div>
    ) : phase === 'asking' ? (
      <PixelButton variant="ghost" onClick={() => setPhase('menu')}>
        Terminer
      </PixelButton>
    ) : null

  return (
    <DialogBox name="BYTE" actions={actions}>
      <div className={styles.narrator}>
        <span className={styles.mascot} aria-hidden="true">
          <PixelSprite rows={MASCOT_SPRITE} palette={MASCOT_PALETTE} />
        </span>
        <div className={styles.narratorCopy} aria-live="polite">
          {phase === 'revealing' ? (
            <p>Le souvenir reprend forme…</p>
          ) : null}
          {phase === 'narrating' ? (
            <p>{event.narration[narrationIndex]}</p>
          ) : null}
          {phase === 'menu' ? (
            <p>Voilà ce que nous avons retrouvé. Que veux-tu faire ensuite ?</p>
          ) : null}
          {phase === 'asking' ? (
            <NarratorChat
              messages={messages}
              question={question}
              onQuestionChange={setQuestion}
              onAsk={askQuestion}
            />
          ) : null}
          {returnError ? (
            <p className={styles.actionError} role="alert">
              {returnError}
            </p>
          ) : null}
        </div>
      </div>
    </DialogBox>
  )
}

function EmptyEvents({ onRetry }: { onRetry: () => void }) {
  return (
    <PixelPanel className={styles.emptyState} role="status" tone="dark">
      <h3>Aucun événement dans cette archive</h3>
      <p>Les souvenirs de cette ère ne sont pas encore disponibles.</p>
      <PixelButton onClick={onRetry}>Réessayer</PixelButton>
    </PixelPanel>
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
  const navigate = useNavigate()
  const { progress, saveProgress } = usePlayerOutlet()
  const validEra = isEra(eraId) ? eraId : null
  const canLoadEra =
    validEra !== null &&
    !progress.completed &&
    canAccessEra(progress, validEra)
  const eventsState = useEraEvents(canLoadEra ? validEra : null)
  const [eventIndex, setEventIndex] = useState(0)
  const [isReturning, setIsReturning] = useState(false)
  const [returnError, setReturnError] = useState<string | null>(null)

  useEffect(() => {
    setEventIndex(0)
    setReturnError(null)
  }, [eraId])

  if (!validEra) {
    return <UnknownEra />
  }

  const era = validEra

  if (progress.completed) {
    return <Navigate to="/ending" replace />
  }

  if (!canAccessEra(progress, era)) {
    return <Navigate to="/museum" replace state={{ lockedEra: era }} />
  }

  const events = eventsState.status === 'ready' ? eventsState.events : []
  const currentIndex =
    events.length > 0 ? Math.min(eventIndex, events.length - 1) : 0
  const currentEvent = events[currentIndex] ?? null

  async function returnToMuseum() {
    const nextEra = ERAS[ERAS.indexOf(era) + 1] ?? null
    const unlockedEras = nextEra
      ? [...new Set([...progress.unlocked_eras, nextEra])]
      : [...progress.unlocked_eras]

    setIsReturning(true)
    setReturnError(null)

    try {
      await saveProgress({
        current_era: 'museum',
        puzzle_solved: false,
        unlocked_eras: unlockedEras,
        completed: nextEra === null,
        chips: progress.chips,
        wager_wins: progress.wager_wins,
        wager_attempts: progress.wager_attempts,
      })
      navigate('/museum')
    } catch (error) {
      setReturnError(toUserMessage(error))
    } finally {
      setIsReturning(false)
    }
  }

  return (
    <section className={styles.stage} aria-labelledby="era-title">
      <EraHud
        era={era}
        progress={progress}
        eventIndex={currentEvent ? currentIndex : null}
        eventCount={events.length}
      />
      <div className={styles.heading}>
        <p className={styles.eyebrow}>Ère active · Archive restaurée</p>
        <h2 className={styles.title} id="era-title">
          {era}
        </h2>
      </div>

      {eventsState.status === 'loading' || eventsState.status === 'idle' ? (
        <LoadingPanel message="Chargement des souvenirs de cette ère…" />
      ) : null}
      {eventsState.status === 'error' ? (
        <ErrorPanel
          title="Impossible de charger les événements"
          message={eventsState.error}
          onRetry={eventsState.retry}
        />
      ) : null}
      {eventsState.status === 'ready' && !currentEvent ? (
        <EmptyEvents onRetry={eventsState.retry} />
      ) : null}
      {currentEvent ? (
        <>
          <EventStage event={currentEvent} index={currentIndex} />
          <NarratorShell
            key={currentEvent.id}
            event={currentEvent}
            hasNext={currentIndex + 1 < events.length}
            isReturning={isReturning}
            returnError={returnError}
            onNext={() => {
              setReturnError(null)
              setEventIndex((index) => Math.min(index + 1, events.length - 1))
            }}
            onReturn={() => void returnToMuseum()}
          />
        </>
      ) : null}
    </section>
  )
}
