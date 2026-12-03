import { describe, expect, it, vi } from 'vitest'

describe('main entry without a root element', () => {
  it('throws a clear error', async () => {
    document.body.innerHTML = ''
    vi.resetModules()

    await expect(import('./main')).rejects.toThrow(
      'Root element #root not found',
    )
  })
})
