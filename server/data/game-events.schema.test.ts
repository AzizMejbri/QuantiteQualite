import { describe, expect, it } from 'vitest'
import { parseGameEventRows } from './game-events.schema.js'

function createRow(era: string, index: number) {
  const isProjected = era === '2026-2036' || era === '2036-2046'
  const year = Number(era.slice(0, 4)) + (isProjected ? 1 : 0)

  return {
    id: `${era}-${index}`,
    title: `Event ${index}`,
    description: 'A sample event description.',
    era,
    is_good: index % 2 === 0,
    year,
    narration: ['A short first line.', 'A short second line.'],
    sprite_key: 'sample-event',
    image_url: null,
    entry: null,
    is_projected: isProjected,
  }
}

function createRows(era: string) {
  return Array.from({ length: 4 }, (_, index) => createRow(era, index))
}

describe('parseGameEventRows', () => {
  it('maps validated database rows to the public event contract', () => {
    const [event] = parseGameEventRows('2006-2016', createRows('2006-2016'))

    expect(event).toEqual({
      id: '2006-2016-0',
      title: 'Event 0',
      description: 'A sample event description.',
      era: '2006-2016',
      isGood: true,
      year: 2006,
      narration: ['A short first line.', 'A short second line.'],
      spriteKey: 'sample-event',
      imageUrl: null,
      isProjected: false,
    })
  })

  it('prefers the linked entry image, then image_url, else null', () => {
    const rows = createRows('2006-2016')
    rows[0] = {
      ...rows[0],
      image_url: 'https://cdn.example.com/own.png',
      entry: { image: 'https://cdn.example.com/entry.png' },
    }
    rows[1] = { ...rows[1], image_url: 'https://cdn.example.com/own.png' }
    rows[2] = { ...rows[2], entry: { image: 'javascript:alert(1)' } }

    const events = parseGameEventRows('2006-2016', rows)

    expect(events[0].imageUrl).toBe('https://cdn.example.com/entry.png')
    expect(events[1].imageUrl).toBe('https://cdn.example.com/own.png')
    expect(events[2].imageUrl).toBeNull()
  })

  it('rejects rows from another era and invalid year ranges', () => {
    const rows = createRows('2006-2016')
    rows[0] = { ...rows[0], era: '2016-2026', year: 2017 }

    expect(() => parseGameEventRows('2006-2016', rows)).toThrow(
      'Supabase returned invalid game event data.',
    )
  })

  it('rejects unprojected events in future eras', () => {
    const rows = createRows('2026-2036')
    rows[0] = { ...rows[0], is_projected: false }

    expect(() => parseGameEventRows('2026-2036', rows)).toThrow(
      'Supabase returned invalid game event data.',
    )
  })

  it('rejects incomplete datasets and malformed narration', () => {
    const rows = createRows('2006-2016')
    rows[0] = { ...rows[0], narration: ['x'.repeat(141), 'Second line.'] }

    expect(() => parseGameEventRows('2006-2016', rows.slice(1))).toThrow()
    expect(() => parseGameEventRows('2006-2016', rows)).toThrow(
      'Supabase returned invalid game event data.',
    )
  })

  it('rejects unknown database columns', () => {
    const rows = createRows('2006-2016')
    rows[0] = { ...rows[0], unexpected: 'not a contract field' }

    expect(() => parseGameEventRows('2006-2016', rows)).toThrow(
      'Supabase returned invalid game event data.',
    )
  })
})
