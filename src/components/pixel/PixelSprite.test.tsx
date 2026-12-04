import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PixelSprite } from './PixelSprite'

describe('PixelSprite', () => {
  it('sizes the sprite from its rows and exposes a label', () => {
    const { container } = render(
      <PixelSprite
        rows={['.X', 'X.']}
        palette={{ X: '#ffffff' }}
        label="Visiteur pixel"
      />,
    )

    expect(screen.getByRole('img', { name: 'Visiteur pixel' })).toBeTruthy()
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 2 2',
    )
    expect(container.querySelectorAll('rect')).toHaveLength(2)
  })

  it('renders an empty grid as a decorative sprite', () => {
    const { container } = render(<PixelSprite rows={[]} palette={{}} />)
    const svg = container.querySelector('svg')

    expect(svg?.getAttribute('viewBox')).toBe('0 0 0 0')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
  })

  it('falls back to transparent for unknown palette keys', () => {
    const { container } = render(<PixelSprite rows={['X']} palette={{}} />)

    expect(container.querySelector('rect')?.getAttribute('fill')).toBe(
      'transparent',
    )
  })
})
