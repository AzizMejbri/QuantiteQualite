import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Era } from '../../lib/era'
import { PUZZLE_CONFIGS, type PuzzleShard } from '../../lib/puzzle'
import { PortalPuzzle } from './PortalPuzzle'

function renderPuzzle(
  era: Era = '2006-2016',
  overrides: {
    onSolved?: () => Promise<void>
    onHintShown?: () => void
    onReset?: () => void
    hintDelayMs?: number
  } = {},
) {
  const onSolved = overrides.onSolved ?? vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
  const onHintShown = overrides.onHintShown ?? vi.fn()
  const onReset = overrides.onReset ?? vi.fn()

  render(
    <PortalPuzzle
      era={era}
      onSolved={onSolved}
      onHintShown={onHintShown}
      onReset={onReset}
      hintDelayMs={overrides.hintDelayMs ?? 1_000_000}
    />,
  )

  return { onSolved, onHintShown, onReset }
}

function selectShard(shard: PuzzleShard) {
  fireEvent.click(screen.getByText(shard.label))
}

function statusMessage(): string {
  return (
    screen
      .getAllByRole('status')
      .map((element) => element.textContent?.trim() ?? '')
      .find((text) => text.length > 0) ?? ''
  )
}

function slotButton(era: Era, shard: PuzzleShard) {
  const index = PUZZLE_CONFIGS[era].slots.indexOf(shard.homeSlot)
  return screen.getByRole('button', { name: `Emplacement ${index + 1}` })
}

function placeShard(era: Era, shard: PuzzleShard) {
  selectShard(shard)
  fireEvent.click(slotButton(era, shard))
}

describe('PortalPuzzle', () => {
  it('renders the classic variant with its shards and controls', () => {
    renderPuzzle('2006-2016')

    expect(screen.getByRole('group', { name: 'Puzzle du portail 2006-2016' })).toBeTruthy()
    expect(screen.getByText(/Glissez un fragment/)).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Fragments à assembler' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Pivoter' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Réinitialiser' })).toBeTruthy()
  })

  it('asks the player to select a shard before an empty slot', () => {
    renderPuzzle('2006-2016')

    fireEvent.click(screen.getByRole('button', { name: 'Emplacement 1' }))

    expect(statusMessage()).toContain(
      "Sélectionnez d'abord un fragment.",
    )
  })

  it('rejects a shard placed in the wrong slot', () => {
    const era: Era = '2006-2016'
    renderPuzzle(era)
    const config = PUZZLE_CONFIGS[era]
    const shard = config.shards[0]
    const wrongIndex = config.slots.findIndex((slot) => slot !== shard.homeSlot)

    selectShard(shard)
    fireEvent.click(screen.getByRole('button', { name: `Emplacement ${wrongIndex + 1}` }))

    expect(statusMessage()).toContain(
      "Ce fragment ne s'emboîte pas ici.",
    )
  })

  it('solves the classic puzzle and saves the milestone once', async () => {
    const era: Era = '2006-2016'
    const { onSolved } = renderPuzzle(era)

    for (const shard of PUZZLE_CONFIGS[era].shards) {
      placeShard(era, shard)
    }

    expect(screen.getByText('Portail restauré !')).toBeTruthy()
    await waitFor(() => expect(onSolved).toHaveBeenCalledTimes(1))
    expect(screen.getByText('Le passage est prêt.')).toBeTruthy()
  })

  it('shows a safe message and retries when saving fails', async () => {
    const era: Era = '2006-2016'
    const onSolved = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined)
    renderPuzzle(era, { onSolved })

    for (const shard of PUZZLE_CONFIGS[era].shards) {
      placeShard(era, shard)
    }

    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    expect(screen.getByRole('alert').textContent).not.toContain('boom')

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

    await waitFor(() => expect(onSolved).toHaveBeenCalledTimes(2))
    expect(screen.getByText('Le passage est prêt.')).toBeTruthy()
  })

  it('rotates the selected shard with the button and the R key', () => {
    renderPuzzle('2016-2026')

    const rotate = screen.getByRole('button', { name: 'Pivoter' }) as HTMLButtonElement
    expect(rotate.disabled).toBe(true)

    const [first] = PUZZLE_CONFIGS['2016-2026'].shards
    selectShard(first)

    expect(rotate.disabled).toBe(false)
    fireEvent.click(rotate)
    expect(statusMessage()).toContain('Fragment pivoté.')

    fireEvent.keyDown(screen.getByRole('group', { name: 'Puzzle du portail 2016-2026' }), {
      key: 'R',
    })
    expect(statusMessage()).toContain('Fragment pivoté.')
  })

  it('swaps two placed tiles in the swap variant', () => {
    renderPuzzle('2026-2036')

    const [first, second] = PUZZLE_CONFIGS['2026-2036'].shards
    fireEvent.click(screen.getByText(first.label))
    fireEvent.click(screen.getByText(second.label))

    expect(statusMessage()).toContain('Fragments échangés.')
    expect(screen.getByText(/Tous les fragments sont dans le cadre/)).toBeTruthy()
  })

  it('pulses a compatible slot after inactivity and reports the hint', async () => {
    const onHintShown = vi.fn()
    renderPuzzle('2006-2016', { hintDelayMs: 10, onHintShown })

    await waitFor(() =>
      expect(statusMessage()).toContain('Indice'),
    )
    expect(onHintShown).toHaveBeenCalled()
  })

  it('resets the board and notifies the caller', () => {
    const onReset = vi.fn()
    renderPuzzle('2016-2026', { onReset })
    const [first] = PUZZLE_CONFIGS['2016-2026'].shards

    selectShard(first)
    fireEvent.click(screen.getByRole('button', { name: 'Pivoter' }))
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }))

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(statusMessage()).toBe('')
  })
})
