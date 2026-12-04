import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('renders the project title and subtitle', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Quantité Qualité',
    )
    expect(screen.getByText("Nuit de l'Info 2026 — TPS Challenge")).toBeTruthy()
  })
})
