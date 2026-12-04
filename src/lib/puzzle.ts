import type { Era } from './era'

export type Rotation = 0 | 90 | 180 | 270
export type PuzzleVariant = 'classic' | 'rotate' | 'swap' | 'final'

export interface PuzzleShard {
  readonly id: string
  readonly label: string
  readonly motif: number
  readonly homeSlot: string
  readonly requiredRotation: Rotation
}

export interface PuzzleConfig {
  readonly era: Era
  readonly variant: PuzzleVariant
  readonly columns: number
  readonly rotation: boolean
  readonly glitch: boolean
  readonly slots: readonly string[]
  readonly shards: readonly PuzzleShard[]
}

export interface PuzzleState {
  readonly placements: Readonly<Record<string, string | null>>
  readonly rotations: Readonly<Record<string, Rotation>>
  readonly selectedShardId: string | null
}

export type PuzzleRejection = 'wrong-slot' | 'occupied' | 'rotation'

export type PuzzleMove =
  | { readonly status: 'placed' | 'swapped' }
  | { readonly status: 'rejected'; readonly reason: PuzzleRejection }

interface VariantSpec {
  readonly columns: number
  readonly rotation: boolean
  readonly glitch: boolean
  readonly homeIndexes: readonly number[]
}

const VARIANTS: Record<PuzzleVariant, VariantSpec> = {
  classic: { columns: 2, rotation: false, glitch: false, homeIndexes: [1, 3, 0, 2] },
  rotate: { columns: 3, rotation: true, glitch: false, homeIndexes: [2, 0, 4, 1, 3] },
  swap: { columns: 3, rotation: false, glitch: false, homeIndexes: [0, 1, 2, 3, 4, 5] },
  final: { columns: 3, rotation: true, glitch: true, homeIndexes: [3, 0, 5, 1, 4, 2] },
}

const INITIAL_ROTATIONS: readonly Rotation[] = [270, 90, 180]

function buildConfig(era: Era, variant: PuzzleVariant): PuzzleConfig {
  const spec = VARIANTS[variant]
  const slots = spec.homeIndexes.map((_index, position) => `slot-${position + 1}`)
  const shards = spec.homeIndexes.map((slotIndex, position) => ({
    id: `shard-${position + 1}`,
    label: `Éclat ${position + 1}`,
    motif: slotIndex,
    homeSlot: slots[slotIndex],
    requiredRotation: 0 as const,
  }))

  return {
    era,
    variant,
    columns: spec.columns,
    rotation: spec.rotation,
    glitch: spec.glitch,
    slots,
    shards,
  }
}

export const PUZZLE_CONFIGS: Record<Era, PuzzleConfig> = {
  '2006-2016': buildConfig('2006-2016', 'classic'),
  '2016-2026': buildConfig('2016-2026', 'rotate'),
  '2026-2036': buildConfig('2026-2036', 'swap'),
  '2036-2046': buildConfig('2036-2046', 'final'),
}

function initialPlacements(config: PuzzleConfig): Record<string, string | null> {
  const placements: Record<string, string | null> = {}

  config.shards.forEach((shard, index) => {
    placements[shard.id] =
      config.variant === 'swap'
        ? config.slots[(index + 1) % config.slots.length]
        : null
  })

  return placements
}

export function createPuzzleState(config: PuzzleConfig): PuzzleState {
  const rotations: Record<string, Rotation> = {}

  config.shards.forEach((shard, index) => {
    rotations[shard.id] = config.rotation
      ? INITIAL_ROTATIONS[index % INITIAL_ROTATIONS.length]
      : shard.requiredRotation
  })

  return {
    placements: initialPlacements(config),
    rotations,
    selectedShardId: null,
  }
}

export function selectShard(state: PuzzleState, shardId: string): PuzzleState {
  return {
    ...state,
    selectedShardId: state.selectedShardId === shardId ? null : shardId,
  }
}

export function rotateShard(state: PuzzleState, shardId: string): PuzzleState {
  const current = state.rotations[shardId] ?? 0
  const next = ((current + 90) % 360) as Rotation

  return {
    ...state,
    rotations: { ...state.rotations, [shardId]: next },
  }
}

function occupantOf(
  state: PuzzleState,
  slotId: string,
  ignoredShardId: string,
): string | undefined {
  // Runs on every shard placement: read the placement record directly instead
  // of allocating its key array and a closure for each move.
  for (const shardId in state.placements) {
    if (shardId !== ignoredShardId && state.placements[shardId] === slotId) {
      return shardId
    }
  }
  return undefined
}

function swapShard(
  state: PuzzleState,
  shardId: string,
  slotId: string,
): { readonly state: PuzzleState; readonly move: PuzzleMove } {
  const previousSlot = state.placements[shardId]
  const occupant = occupantOf(state, slotId, shardId)

  if (!previousSlot || previousSlot === slotId) {
    return { state, move: { status: 'rejected', reason: 'wrong-slot' } }
  }

  const placements = { ...state.placements, [shardId]: slotId }

  if (occupant) {
    placements[occupant] = previousSlot
  }

  return {
    state: { ...state, placements, selectedShardId: null },
    move: { status: 'swapped' },
  }
}

export function placeShard(
  state: PuzzleState,
  config: PuzzleConfig,
  shardId: string,
  slotId: string,
): { readonly state: PuzzleState; readonly move: PuzzleMove } {
  const shard = config.shards.find((candidate) => candidate.id === shardId)

  if (!shard || !config.slots.includes(slotId)) {
    return { state, move: { status: 'rejected', reason: 'wrong-slot' } }
  }

  if (config.variant === 'swap') {
    return swapShard(state, shardId, slotId)
  }

  if (occupantOf(state, slotId, shardId)) {
    return { state, move: { status: 'rejected', reason: 'occupied' } }
  }

  if (shard.homeSlot !== slotId) {
    return { state, move: { status: 'rejected', reason: 'wrong-slot' } }
  }

  if (state.rotations[shardId] !== shard.requiredRotation) {
    return { state, move: { status: 'rejected', reason: 'rotation' } }
  }

  return {
    state: {
      ...state,
      placements: { ...state.placements, [shardId]: slotId },
      selectedShardId: null,
    },
    move: { status: 'placed' },
  }
}

export function isSolved(config: PuzzleConfig, state: PuzzleState): boolean {
  return config.shards.every(
    (shard) =>
      state.placements[shard.id] === shard.homeSlot &&
      state.rotations[shard.id] === shard.requiredRotation,
  )
}

export function hintSlot(
  config: PuzzleConfig,
  state: PuzzleState,
): string | null {
  const shard = config.shards.find(
    (candidate) =>
      state.placements[candidate.id] !== candidate.homeSlot ||
      state.rotations[candidate.id] !== candidate.requiredRotation,
  )

  return shard?.homeSlot ?? null
}

function rotateOnce(grid: string[][]): string[][] {
  const height = grid.length

  if (height === 0) {
    return []
  }

  const width = grid[0].length

  return Array.from({ length: width }, (_unused, y) =>
    Array.from({ length: height }, (_cell, x) => grid[height - 1 - x][y]),
  )
}

/** Rotates a square pixel grid clockwise so shard art stays crisp. */
export function rotateGrid(
  rows: readonly string[],
  rotation: Rotation,
): readonly string[] {
  let grid = rows.map((row) => [...row])

  for (let turn = 0; turn < rotation / 90; turn += 1) {
    grid = rotateOnce(grid)
  }

  return grid.map((row) => row.join(''))
}
