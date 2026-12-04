import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DialogBox } from './DialogBox'

describe('DialogBox', () => {
  it('renders the mascot line with its actions', () => {
    render(
      <DialogBox
        name="BYTE"
        actions={<button type="button">Continuer</button>}
      >
        <p>Le portail vous attend.</p>
      </DialogBox>,
    )

    expect(
      screen.getByRole('region', { name: 'Dialogue de BYTE' }),
    ).toBeTruthy()
    expect(screen.getByText('Le portail vous attend.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continuer' })).toBeTruthy()
  })

  it('renders without an actions row', () => {
    render(
      <DialogBox name="BYTE">
        <p>Silence dans le musée.</p>
      </DialogBox>,
    )

    expect(screen.getByText('Silence dans le musée.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
