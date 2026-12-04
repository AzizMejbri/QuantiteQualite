import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import { ERAS } from './lib/era'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App', () => {
  it('redirects the root route to the login page', () => {
    renderAt('/')

    expect(
      screen.getByRole('heading', { level: 2, name: 'Connexion' }),
    ).toBeTruthy()
  })

  it('renders the museum with every era', () => {
    renderAt('/museum')

    expect(
      screen.getByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()

    for (const era of ERAS) {
      expect(screen.getByRole('link', { name: era })).toBeTruthy()
    }
  })

  it('renders a valid era route', () => {
    renderAt('/era/2016-2026')

    expect(
      screen.getByRole('heading', { level: 2, name: '2016-2026' }),
    ).toBeTruthy()
  })

  it('shows the unknown-era state for an invalid era', () => {
    renderAt('/era/1996-2006')

    expect(
      screen.getByRole('heading', { level: 2, name: 'Ère inconnue' }),
    ).toBeTruthy()
  })

  it('shows the not-found page for an unknown route', () => {
    renderAt('/does-not-exist')

    expect(
      screen.getByRole('heading', { level: 2, name: 'Page introuvable' }),
    ).toBeTruthy()
  })

  it('renders the game title in the layout', () => {
    renderAt('/login')

    expect(
      screen.getByRole('heading', { level: 1, name: 'The Shattered Portal' }),
    ).toBeTruthy()
  })
})
