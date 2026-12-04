import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PixelTabs, type PixelTab } from './PixelTabs'

const TABS: PixelTab<'alpha' | 'beta'>[] = [
  { id: 'alpha', label: 'Alpha' },
  { id: 'beta', label: 'Beta' },
]

function renderTabs(active: 'alpha' | 'beta' = 'alpha') {
  const onChange = vi.fn()

  render(
    <PixelTabs
      tabs={TABS}
      active={active}
      label="Sections"
      onChange={onChange}
    />,
  )

  return onChange
}

describe('PixelTabs', () => {
  it('selects a tab on click', () => {
    const onChange = renderTabs()

    fireEvent.click(screen.getByRole('tab', { name: 'Beta' }))

    expect(onChange).toHaveBeenCalledWith('beta')
  })

  it('moves to the next tab with ArrowRight', () => {
    const onChange = renderTabs()
    const alpha = screen.getByRole('tab', { name: 'Alpha' })
    alpha.focus()

    fireEvent.keyDown(alpha, { key: 'ArrowRight' })

    expect(onChange).toHaveBeenCalledWith('beta')
    expect(screen.getByRole('tab', { name: 'Beta' })).toBe(
      document.activeElement,
    )
  })

  it('wraps backwards with ArrowLeft', () => {
    const onChange = renderTabs('beta')

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Beta' }), {
      key: 'ArrowLeft',
    })

    expect(onChange).toHaveBeenCalledWith('alpha')
  })

  it('ignores other keys', () => {
    const onChange = renderTabs()

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Alpha' }), {
      key: 'Enter',
    })

    expect(onChange).not.toHaveBeenCalled()
  })
})
