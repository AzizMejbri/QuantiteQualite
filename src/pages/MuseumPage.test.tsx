import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameProgress, GameProgressUpdate, Profile } from '../types'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { PUZZLE_CONFIGS } from '../lib/puzzle'
import { computeWagerOdds, resolveWager } from '../lib/wager'
import { MuseumPage } from './MuseumPage'

vi.mock('../hooks/usePlayerOutlet', () => ({ usePlayerOutlet: vi.fn() }))

const USER_ID = '11111111-1111-4111-8111-111111111111'
const TIMESTAMP = '2026-12-04T00:00:00Z'

const profile: Profile = {
  id: USER_ID,
  display_name: 'Aria',
  created_at: TIMESTAMP,
  updated_at: TIMESTAMP,
}

const baseProgress: GameProgress = {
  user_id: USER_ID,
  current_era: 'museum',
  puzzle_solved: false,
  unlocked_eras: ['2006-2016'],
  completed: false,
  chips: 100,
  wager_wins: 0,
  wager_attempts: 0,
  updated_at: TIMESTAMP,
}

function progressWith(overrides: Partial<GameProgress> = {}): GameProgress {
  return { ...baseProgress, ...overrides }
}

interface MuseumOptions {
  progress?: GameProgress
  saveProgress?: ReturnType<typeof vi.fn>
  initialEntries?: Parameters<typeof MemoryRouter>[0]['initialEntries']
}

function renderMuseum({
  progress = progressWith(),
  saveProgress = vi.fn().mockResolvedValue(progressWith()),
  initialEntries = ['/museum'],
}: MuseumOptions = {}) {
  vi.mocked(usePlayerOutlet).mockReturnValue({
    profile,
    progress,
    updateDisplayName: vi.fn(),
    saveProgress: saveProgress as unknown as (update: GameProgressUpdate) => Promise<GameProgress>,
    startNewGame: vi.fn(),
    enterMuseum: vi.fn(),
    reload: vi.fn(),
  })

  render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/museum" element={<MuseumPage />} />
        <Route path="/" element={<div>Title route</div>} />
        <Route path="/era/:era" element={<div>Era route</div>} />
        <Route path="/ending" element={<div>Ending route</div>} />
      </Routes>
    </MemoryRouter>,
  )

  return { saveProgress }
}

function openPortalDialog() {
  fireEvent.click(screen.getByRole('button', { name: 'Examiner le portail' }))
}

function placeAllShards(era: keyof typeof PUZZLE_CONFIGS) {
  const config = PUZZLE_CONFIGS[era]

  for (const shard of config.shards) {
    fireEvent.click(screen.getByText(shard.label))
    const index = config.slots.indexOf(shard.homeSlot)
    fireEvent.click(screen.getByRole('button', { name: `Emplacement ${index + 1}` }))
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('MuseumPage', () => {
  it('redirects to the title screen when there is no saved game', async () => {
    renderMuseum({
      progress: progressWith({ current_era: 'intro', unlocked_eras: [] }),
    })

    expect(await screen.findByText('Title route')).toBeTruthy()
  })

  it('shows the locked-era alert from router state', () => {
    renderMuseum({
      initialEntries: [{ pathname: '/museum', state: { lockedEra: '2016-2026' } }],
    })

    expect(screen.getByRole('alert').textContent).toContain(
      "L'ère 2016-2026 est verrouillée.",
    )
  })

  it('renders the museum room and the next destination', () => {
    renderMuseum()

    expect(screen.getByRole('heading', { name: 'Le musée' })).toBeTruthy()
    expect(screen.getByText(/Prochaine destination : 2006-2016/)).toBeTruthy()
    expect(screen.getByText('Portail brisé')).toBeTruthy()
    expect(screen.getByText('À ouvrir')).toBeTruthy()
  })

  it('offers a wager and lets the player change the bet', () => {
    renderMuseum()
    openPortalDialog()

    expect(screen.getByRole('dialog', { name: 'Le Portail Brisé' })).toBeTruthy()
    expect(screen.getByText(/Le portail est encore scellé/)).toBeTruthy()
    expect(screen.getByText('10 jetons')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Diminuer le pari' }))
    expect(screen.getByText('0 jetons')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Accepter le pari' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Augmenter le pari' }))
    expect(screen.getByText('10 jetons')).toBeTruthy()
  })

  it('hides the wager when the player has too few chips', () => {
    renderMuseum({ progress: progressWith({ chips: 5 }) })
    openPortalDialog()

    expect(screen.getByText(/Plus assez de jetons/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Assembler le portail' }))

    expect(screen.getByRole('group', { name: 'Puzzle du portail 2006-2016' })).toBeTruthy()
  })

  it('solves the puzzle and records a won wager', async () => {
    const progress = progressWith()
    const { saveProgress } = renderMuseum({ progress })
    openPortalDialog()
    fireEvent.click(screen.getByRole('button', { name: 'Accepter le pari' }))

    placeAllShards('2006-2016')

    const multiplier = computeWagerOdds('classic', null).multiplier
    const resolution = resolveWager(10, false, { multiplier })

    await waitFor(() =>
      expect(saveProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          current_era: 'museum',
          puzzle_solved: true,
          chips: progress.chips + resolution.payoutChips,
          wager_wins: 1,
          wager_attempts: 1,
        }),
      ),
    )
    expect(await screen.findByText(/Pari gagné/)).toBeTruthy()
  })

  it('records a lost wager when the hint or reset is used', async () => {
    const progress = progressWith()
    const { saveProgress } = renderMuseum({ progress })
    openPortalDialog()
    fireEvent.click(screen.getByRole('button', { name: 'Accepter le pari' }))

    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }))
    placeAllShards('2006-2016')

    await waitFor(() =>
      expect(saveProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          chips: progress.chips - 10,
          wager_wins: 0,
          wager_attempts: 1,
        }),
      ),
    )
    expect(await screen.findByText(/Pari perdu/)).toBeTruthy()
  })

  it('opens the portal and navigates to the target era', async () => {
    const progress = progressWith({ puzzle_solved: true })
    const { saveProgress } = renderMuseum({ progress })
    openPortalDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le portail' }))

    expect(await screen.findByText('Era route')).toBeTruthy()
    expect(saveProgress).toHaveBeenCalledWith(
      expect.objectContaining({ current_era: '2006-2016', puzzle_solved: true }),
    )
  })

  it('shows the busy state while the portal opens', async () => {
    const progress = progressWith({ puzzle_solved: true })
    let resolveSave: (value: GameProgress) => void = () => undefined
    const saveProgress = vi.fn(
      () => new Promise<GameProgress>((resolve) => {
        resolveSave = resolve
      }),
    )
    renderMuseum({ progress, saveProgress })
    openPortalDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le portail' }))

    const busy = screen.getByRole('button', { name: 'Ouverture…' }) as HTMLButtonElement
    expect(busy.disabled).toBe(true)

    resolveSave(progress)
    expect(await screen.findByText('Era route')).toBeTruthy()
  })

  it('surfaces a safe error when opening the portal fails', async () => {
    const progress = progressWith({ puzzle_solved: true })
    const saveProgress = vi.fn().mockRejectedValue(new Error('database down'))
    renderMuseum({ progress, saveProgress })
    openPortalDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le portail' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('Une erreur inattendue est survenue. Réessayez.')
    expect(screen.queryByText('Era route')).toBeNull()
  })

  it('links to the epilogue once the chronicle is complete', () => {
    renderMuseum({
      progress: progressWith({
        puzzle_solved: true,
        completed: true,
        unlocked_eras: ['2006-2016', '2016-2026', '2026-2036', '2036-2046'],
      }),
    })
    openPortalDialog()

    expect(screen.getByText(/Le portail est encore scellé/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ouvrir le portail' })).toBeNull()
    expect(screen.getByRole('link', { name: "Voir l'épilogue" })).toBeTruthy()
  })
})
