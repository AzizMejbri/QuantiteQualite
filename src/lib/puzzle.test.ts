import { describe, expect, it } from 'vitest'
import {
  PUZZLE_CONFIGS,
  createPuzzleState,
  hintSlot,
  isSolved,
  placeShard,
  rotateGrid,
  rotateShard,
  selectShard,
} from './puzzle'

describe('portal puzzle rules', () => {
  it('creates each era variant with the documented shard count', () => {
    expect(PUZZLE_CONFIGS['2006-2016'].shards).toHaveLength(4)
    expect(PUZZLE_CONFIGS['2016-2026'].shards).toHaveLength(5)
    expect(PUZZLE_CONFIGS['2026-2036'].shards).toHaveLength(6)
    expect(PUZZLE_CONFIGS['2036-2046'].shards).toHaveLength(6)
  })

  it('rejects an incorrect classic shard placement', () => {
    const config = PUZZLE_CONFIGS['2006-2016']
    const state = createPuzzleState(config)
    const shard = config.shards[0]
    const wrongSlot = config.slots.find((slot) => slot !== shard.homeSlot)!

    expect(placeShard(state, config, shard.id, wrongSlot).move).toEqual({
      status: 'rejected',
      reason: 'wrong-slot',
    })
  })

  it('requires a rotated shard to be in the correct orientation', () => {
    const config = PUZZLE_CONFIGS['2016-2026']
    let state = createPuzzleState(config)
    const shard = config.shards[0]
    const wrongSlot = shard.homeSlot

    expect(placeShard(state, config, shard.id, wrongSlot).move).toEqual({
      status: 'rejected',
      reason: 'rotation',
    })

    const rotationsNeeded =
      ((360 - (state.rotations[shard.id] ?? 0)) / 90) % 4
    for (let index = 0; index < rotationsNeeded; index += 1) {
      state = rotateShard(state, shard.id)
    }

    expect(placeShard(state, config, shard.id, wrongSlot).move.status).toBe(
      'placed',
    )
  })

  it('swaps pre-placed swap-variant tiles', () => {
    const config = PUZZLE_CONFIGS['2026-2036']
    let state = createPuzzleState(config)

    for (const shard of config.shards) {
      if (state.placements[shard.id] === shard.homeSlot) continue
      const occupant = config.shards.find(
        (candidate) => state.placements[candidate.id] === shard.homeSlot,
      )
      if (!occupant) continue
      const result = placeShard(state, config, shard.id, shard.homeSlot)
      state = result.state
    }

    expect(isSolved(config, state)).toBe(true)
  })

  it('returns a hint and tracks selection', () => {
    const config = PUZZLE_CONFIGS['2006-2016']
    const state = selectShard(createPuzzleState(config), 'shard-1')

    expect(state.selectedShardId).toBe('shard-1')
    expect(hintSlot(config, state)).toBe(config.shards[0].homeSlot)
  })

  it('rotates square pixel grids clockwise', () => {
    expect(rotateGrid(['12', '34'], 90)).toEqual(['31', '42'])
  })
})

describe('puzzle contract', () => {
  it('keeps the era puzzle configurations immutable', () => {
    expect(Object.isFrozen(PUZZLE_CONFIGS)).toBe(true)
  })
})
