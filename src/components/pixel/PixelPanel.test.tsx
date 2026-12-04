import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PixelPanel } from './PixelPanel'

describe('PixelPanel', () => {
  it('renders children with the default tone', () => {
    render(<PixelPanel>Panneau par défaut</PixelPanel>)

    expect(screen.getByText('Panneau par défaut')).toBeTruthy()
  })

  it('supports compact accent panels, custom classes and ARIA attributes', () => {
    render(
      <PixelPanel
        compact
        tone="accent"
        className="custom-panel"
        role="note"
        aria-label="Note du conservateur"
      >
        Archive restaurée
      </PixelPanel>,
    )

    const panel = screen.getByRole('note', { name: 'Note du conservateur' })
    expect(panel.className).toContain('custom-panel')
    expect(screen.getByText('Archive restaurée')).toBeTruthy()
  })
})
