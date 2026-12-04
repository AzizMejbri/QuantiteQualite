import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import {
  PUZZLE_CONFIGS,
  createPuzzleState,
  hintSlot,
  isSolved,
  placeShard,
  rotateGrid,
  rotateShard,
  selectShard,
  type PuzzleConfig,
  type PuzzleMove,
  type PuzzleShard,
  type PuzzleState,
  type Rotation,
} from '../../lib/puzzle'
import type { Era } from '../../lib/era'
import { ERA_META } from '../../lib/era'
import { toUserMessage } from '../../lib/errors'
import { PixelButton } from '../pixel/PixelButton'
import { PixelPortal } from '../pixel/PixelPortal'
import { PixelSprite } from '../pixel/PixelSprite'
import { SHARD_MOTIFS, SHARD_PALETTE } from './puzzleSprites'
import styles from './PortalPuzzle.module.css'

const REJECTION_MESSAGES = {
  'wrong-slot': "Ce fragment ne s'emboîte pas ici.",
  occupied: 'Cet emplacement est déjà occupé.',
  rotation: "Le fragment n'est pas dans le bon sens. Faites-le pivoter.",
} as const

interface Feedback {
  readonly tone: 'info' | 'error'
  readonly text: string
}

function feedbackFor(move: PuzzleMove): Feedback {
  if (move.status === 'rejected') {
    return { tone: 'error', text: REJECTION_MESSAGES[move.reason] }
  }

  return {
    tone: 'info',
    text:
      move.status === 'swapped' ? 'Fragments échangés.' : 'Fragment assemblé.',
  }
}

function ShardArt({
  motif,
  rotation = 0,
  dim = false,
}: {
  motif: number
  rotation?: Rotation
  dim?: boolean
}) {
  return (
    <span className={dim ? styles.artDim : styles.art} aria-hidden="true">
      <PixelSprite
        rows={rotateGrid(SHARD_MOTIFS[motif], rotation)}
        palette={SHARD_PALETTE}
      />
    </span>
  )
}

function DraggableShard({
  shard,
  rotation,
  selected,
  onSelect,
}: {
  shard: PuzzleShard
  rotation: Rotation
  selected: boolean
  onSelect: (shardId: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: shard.id })
  const style: CSSProperties | undefined = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined

  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`${styles.shard} ${selected ? styles.selected : ''}`}
      style={style}
      onClick={() => onSelect(shard.id)}
      {...listeners}
      {...attributes}
    >
      <ShardArt motif={shard.motif} rotation={rotation} />
      <span className={styles.shardLabel}>{shard.label}</span>
      {isDragging ? <span className={styles.dragging}>Déplacement</span> : null}
    </button>
  )
}

function PuzzleSlot({
  config,
  slotId,
  index,
  occupant,
  rotation,
  selectedShardId,
  hint,
  onPlace,
  onOccupantSelect,
}: {
  config: PuzzleConfig
  slotId: string
  index: number
  occupant: PuzzleShard | undefined
  rotation: Rotation
  selectedShardId: string | null
  hint: boolean
  onPlace: (slotId: string) => void
  onOccupantSelect: (slotId: string, shardId: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: slotId })
  const classes = [
    styles.slot,
    isOver ? styles.over : '',
    hint ? styles.hint : '',
    occupant ? styles.filled : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={setNodeRef} className={classes}>
      {occupant ? (
        config.variant === 'swap' ? (
          <DraggableShard
            shard={occupant}
            rotation={rotation}
            selected={selectedShardId === occupant.id}
            onSelect={(shardId) => onOccupantSelect(slotId, shardId)}
          />
        ) : (
          <span
            className={styles.placed}
            role="img"
            aria-label={`${occupant.label} placé`}
          >
            <ShardArt motif={occupant.motif} rotation={rotation} />
          </span>
        )
      ) : (
        <button
          type="button"
          className={styles.empty}
          aria-label={`Emplacement ${index + 1}`}
          onClick={() => onPlace(slotId)}
        >
          <ShardArt motif={index} dim />
        </button>
      )}
    </div>
  )
}

function ShardTray({
  shards,
  rotations,
  selectedShardId,
  onSelect,
}: {
  shards: readonly PuzzleShard[]
  rotations: PuzzleState['rotations']
  selectedShardId: string | null
  onSelect: (shardId: string) => void
}) {
  if (shards.length === 0) {
    return (
      <p className={styles.emptyTray}>
        Tous les fragments sont dans le cadre. Échangez-les pour reformer le
        portail.
      </p>
    )
  }

  return (
    <div className={styles.tray} role="group" aria-label="Fragments à assembler">
      {shards.map((shard) => (
        <DraggableShard
          key={shard.id}
          shard={shard}
          rotation={rotations[shard.id]}
          selected={selectedShardId === shard.id}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

function PuzzleBoard({
  config,
  state,
  hint,
  onSelect,
  onPlace,
  onDrop,
  onRotate,
  onReset,
}: {
  config: PuzzleConfig
  state: PuzzleState
  hint: string | null
  onSelect: (shardId: string) => void
  onPlace: (slotId: string) => void
  onDrop: (shardId: string, slotId: string) => void
  onRotate: () => void
  onReset: () => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  )
  const occupants = new Map<string, PuzzleShard>()

  config.shards.forEach((shard) => {
    const slotId = state.placements[shard.id]

    if (slotId) {
      occupants.set(slotId, shard)
    }
  })

  const trayShards = config.shards.filter(
    (shard) => state.placements[shard.id] === null,
  )

  function handleDragEnd(event: DragEndEvent) {
    if (event.over) {
      onDrop(String(event.active.id), String(event.over.id))
    }
  }

  function handleOccupantSelect(slotId: string, shardId: string) {
    if (state.selectedShardId && state.selectedShardId !== shardId) {
      onDrop(state.selectedShardId, slotId)
    } else {
      onSelect(shardId)
    }
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <div
          className={`${styles.frame} ${config.glitch ? styles.glitch : ''}`}
          style={{ '--puzzle-columns': config.columns } as CSSProperties}
        >
          {config.slots.map((slotId, index) => {
            const occupant = occupants.get(slotId)

            return (
              <PuzzleSlot
                key={slotId}
                config={config}
                slotId={slotId}
                index={index}
                occupant={occupant}
                rotation={occupant ? state.rotations[occupant.id] : 0}
                selectedShardId={state.selectedShardId}
                hint={hint === slotId}
                onPlace={onPlace}
                onOccupantSelect={handleOccupantSelect}
              />
            )
          })}
        </div>
        <ShardTray
          shards={trayShards}
          rotations={state.rotations}
          selectedShardId={state.selectedShardId}
          onSelect={onSelect}
        />
      </DndContext>

      <div className={styles.controls}>
        {config.rotation ? (
          <PixelButton
            disabled={!state.selectedShardId}
            onClick={onRotate}
            size="small"
          >
            Pivoter
          </PixelButton>
        ) : null}
        <PixelButton onClick={onReset} size="small" variant="ghost">
          Réinitialiser
        </PixelButton>
      </div>
    </>
  )
}

function SolvedPanel({
  saving,
  error,
  onRetry,
}: {
  saving: boolean
  error: string | null
  onRetry: () => void
}) {
  return (
    <div className={styles.solved}>
      <PixelPortal state="restored" className={styles.solvedPortal} />
      <p className={styles.solvedTitle}>Portail restauré !</p>
      {error ? (
        <PixelButton onClick={onRetry} size="small">
          Réessayer
        </PixelButton>
      ) : (
        <p className={styles.solvedCopy}>
          {saving ? "Le portail s'illumine…" : 'Le passage est prêt.'}
        </p>
      )}
    </div>
  )
}

function useHintTimer(
  config: PuzzleConfig,
  state: PuzzleState,
  solved: boolean,
  delay: number,
  setHint: (slotId: string | null) => void,
  onHintShown?: () => void,
) {
  useEffect(() => {
    setHint(null)

    if (solved) {
      return
    }

    const timer = window.setTimeout(() => {
      const slot = hintSlot(config, state)
      setHint(slot)

      if (slot) {
        onHintShown?.()
      }
    }, delay)

    return () => window.clearTimeout(timer)
  }, [config, state, solved, delay, setHint, onHintShown])
}

interface PortalPuzzleProps {
  era: Era
  onSolved: () => Promise<void>
  hintDelayMs?: number
  /** Fired the first time this attempt's inactivity hint pulses. */
  onHintShown?: () => void
  /** Fired every time the player presses "Réinitialiser". */
  onReset?: () => void
}

export function PortalPuzzle({
  era,
  onSolved,
  hintDelayMs = 20_000,
  onHintShown,
  onReset: onResetCallback,
}: PortalPuzzleProps) {
  const config = PUZZLE_CONFIGS[era]
  const [state, setState] = useState<PuzzleState>(() =>
    createPuzzleState(config),
  )
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const reported = useRef(false)
  const solved = isSolved(config, state)

  useHintTimer(config, state, solved, hintDelayMs, setHint, onHintShown)

  const submit = useCallback(async () => {
    setSaving(true)
    setSaveError(null)

    try {
      await onSolved()
    } catch (error) {
      setSaveError(toUserMessage(error))
    } finally {
      setSaving(false)
    }
  }, [onSolved])

  useEffect(() => {
    if (!solved || reported.current) {
      return
    }

    reported.current = true
    void submit()
  }, [solved, submit])

  function select(shardId: string) {
    setState((current) => selectShard(current, shardId))
    setFeedback(null)
  }

  function applyMove(shardId: string, slotId: string) {
    const result = placeShard(state, config, shardId, slotId)
    setState(result.state)
    setFeedback(feedbackFor(result.move))
  }

  function placeAt(slotId: string) {
    if (!state.selectedShardId) {
      setFeedback({ tone: 'error', text: "Sélectionnez d'abord un fragment." })
      return
    }

    applyMove(state.selectedShardId, slotId)
  }

  function rotate() {
    if (!state.selectedShardId) {
      return
    }

    const shardId = state.selectedShardId
    setState((current) => rotateShard(current, shardId))
    setFeedback({ tone: 'info', text: 'Fragment pivoté.' })
  }

  function reset() {
    setState(createPuzzleState(config))
    setFeedback(null)
    setHint(null)
    onResetCallback?.()
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!config.rotation || !state.selectedShardId) {
      return
    }

    if (event.key.toLowerCase() !== 'r') {
      return
    }

    event.preventDefault()
    rotate()
  }

  const status =
    feedback?.text ??
    (hint ? 'Indice : un emplacement compatible pulse.' : '')

  return (
    <div
      className={styles.puzzle}
      role="group"
      aria-label={`Puzzle du portail ${era}`}
      style={{ '--era-accent': ERA_META[era].accent } as CSSProperties}
      onKeyDown={handleKeyDown}
    >
      <p className={styles.instructions}>
        Glissez un fragment dans son emplacement, ou sélectionnez-le puis
        choisissez un emplacement.
      </p>

      {solved ? (
        <SolvedPanel
          saving={saving}
          error={saveError}
          onRetry={() => void submit()}
        />
      ) : (
        <PuzzleBoard
          config={config}
          state={state}
          hint={hint}
          onSelect={select}
          onPlace={placeAt}
          onDrop={applyMove}
          onRotate={rotate}
          onReset={reset}
        />
      )}

      {status ? (
        <p
          className={`${styles.status} ${
            feedback?.tone === 'error' ? styles.statusError : ''
          }`}
          role="status"
        >
          {status}
        </p>
      ) : null}
      {solved && saveError ? (
        <p className={styles.statusError} role="alert">
          {saveError}
        </p>
      ) : null}
    </div>
  )
}
