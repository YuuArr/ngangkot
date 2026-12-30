import { describe, expect, it } from 'vitest'
import { MAX_NAME, parseTripQuery, tripQuery } from '../lib/share'
import type { Place } from '../lib/geocode'

const from: Place = { name: 'Stasiun Bandung', detail: 'Jalan Kebon Kawung', coord: [107.6022, -6.9126] }
const to: Place = { name: 'Gedung Sate', detail: 'Jalan Diponegoro', coord: [107.6186, -6.9025] }

describe('link perjalanan', () => {
  it('reads back the same places it wrote', () => {
    const back = parseTripQuery(tripQuery(from, to))
    expect(back?.from.name).toBe('Stasiun Bandung')
    expect(back?.to.name).toBe('Gedung Sate')
    expect(back?.from.coord[0]).toBeCloseTo(107.6022, 4)
    expect(back?.to.coord[1]).toBeCloseTo(-6.9025, 4)
  })

  it('ignores links with a point outside Bandung', () => {
    expect(parseTripQuery('?dari=-6.2,106.8&dn=Jakarta&ke=-6.90,107.61&kn=Sate')).toBeNull()
  })

  it('ignores links with malformed coordinates', () => {
    expect(parseTripQuery('?dari=abc&dn=X&ke=-6.90,107.61&kn=Sate')).toBeNull()
    expect(parseTripQuery('')).toBeNull()
  })

  it('shortens long names and fills in a missing one', () => {
    const back = parseTripQuery(`?dari=-6.91,107.60&dn=${'a'.repeat(300)}&ke=-6.90,107.61`)
    expect(back?.from.name).toHaveLength(MAX_NAME)
    expect(back?.to.name).toBe('Titik di peta')
  })
})
