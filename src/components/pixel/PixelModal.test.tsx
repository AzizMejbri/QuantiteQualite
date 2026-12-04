import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PixelModal } from './PixelModal'

function renderModal() {
  const onClose = vi.fn()

  const view = render(
    <PixelModal open title="Le Portail Brisé" onClose={onClose}>
      <button type="button">Premier</button>
      <button type="button">Dernier</button>
    </PixelModal>,
  )

  return { onClose, ...view }
}

describe('PixelModal', () => {
  it('renders nothing while closed', () => {
    render(
      <PixelModal open={false} title="Fermé" onClose={vi.fn()}>
        <p>Contenu caché</p>
      </PixelModal>,
    )

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('focuses the close button and closes on Escape', () => {
    const { onClose } = renderModal()
    const close = screen.getByRole('button', { name: 'Fermer' })

    expect(document.activeElement).toBe(close)

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('restores focus to the previously focused element', () => {
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()

    const { unmount } = render(
      <PixelModal open title="Réglages" onClose={vi.fn()}>
        <button type="button">Enregistrer</button>
      </PixelModal>,
    )

    unmount()

    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('wraps Tab from the last element to the first', () => {
    renderModal()
    const close = screen.getByRole('button', { name: 'Fermer' })
    const last = screen.getByRole('button', { name: 'Dernier' })

    last.focus()
    fireEvent.keyDown(document, { key: 'Tab' })

    expect(document.activeElement).toBe(close)
  })

  it('leaves Tab alone when focus is not on the last element', () => {
    renderModal()
    const close = screen.getByRole('button', { name: 'Fermer' })

    close.focus()
    fireEvent.keyDown(document, { key: 'Tab' })

    expect(document.activeElement).toBe(close)
  })

  it('wraps Shift+Tab from the first element to the last', () => {
    renderModal()
    const last = screen.getByRole('button', { name: 'Dernier' })

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })

    expect(document.activeElement).toBe(last)
  })

  it('traps Shift+Tab when focus is outside the dialog', () => {
    renderModal()
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Dernier' }),
    )
    outside.remove()
  })

  it('ignores other keys', () => {
    renderModal()
    const close = screen.getByRole('button', { name: 'Fermer' })

    fireEvent.keyDown(document, { key: 'a' })

    expect(document.activeElement).toBe(close)
  })

  it('closes on a backdrop click but not on a dialog click', () => {
    const { onClose } = renderModal()
    const dialog = screen.getByRole('dialog')
    const backdrop = dialog.parentElement as HTMLElement

    fireEvent.mouseDown(dialog)
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.mouseDown(backdrop)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
