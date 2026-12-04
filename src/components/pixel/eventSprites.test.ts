import { describe, expect, it } from 'vitest'
import {
  EVENT_PALETTE,
  EVENT_SPRITES,
  UNKNOWN_EVENT_SPRITE,
} from './eventSprites'

const DATABASE_SPRITE_KEYS = [
  'social-network',
  'smartphone',
  'financial-crisis',
  'higgs-boson',
  'privacy-disclosures',
  'climate-agreement',
  'data-rights',
  'data-misuse',
  'black-hole',
  'public-health',
  'conversational-ai',
  'ai-regulation',
  'community-energy',
  'private-services',
  'climate-warning',
  'device-repair',
  'public-ai-audit',
  'heat-resilient-city',
  'ocean-restoration',
  'accessible-interfaces',
  'community-data',
  'resilient-power',
]

describe('event pixel sprites', () => {
  it('provides an 8-by-8 illustration for every seeded event key', () => {
    expect(Object.keys(EVENT_SPRITES).sort()).toEqual(
      [...DATABASE_SPRITE_KEYS].sort(),
    )

    for (const [key, rows] of Object.entries(EVENT_SPRITES)) {
      expect(rows, key).toHaveLength(8)
      expect(rows.every((row) => row.length === 8), key).toBe(true)
      const pixels = new Set(rows.join(''))
      expect(
        [...pixels].every(
          (pixel) => pixel === '.' || pixel in EVENT_PALETTE,
        ),
        key,
      ).toBe(true)
      expect([...pixels].some((pixel) => pixel !== '.'), key).toBe(true)
    }
  })

  it('provides a matching fallback sprite for unrecognized keys', () => {
    expect(UNKNOWN_EVENT_SPRITE).toHaveLength(8)
    expect(UNKNOWN_EVENT_SPRITE.every((row) => row.length === 8)).toBe(true)
  })
})
