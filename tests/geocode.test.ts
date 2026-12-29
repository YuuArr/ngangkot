import { describe, expect, it } from 'vitest'
import { insideBbox, parsePhoton, searchLocal } from '../lib/geocode'
import type { Poi } from '../lib/types'

const feature = (props: Record<string, unknown>, coords: unknown = [107.61, -6.9]) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: coords } })

describe('parsePhoton', () => {
  it('reads name and area from a Photon answer', () => {
    const places = parsePhoton({ features: [feature({ name: 'Gedung Sate', street: 'Jalan Diponegoro', housenumber: '22', district: 'Citarum', city: 'Bandung' })] })
    expect(places).toEqual([{ name: 'Gedung Sate', detail: 'Jalan Diponegoro 22, Citarum, Bandung', coord: [107.61, -6.9] }])
  })
  it('uses the street when a place has no name', () => {
    expect(parsePhoton({ features: [feature({ street: 'Jalan Braga', city: 'Bandung' })] })[0].name).toBe('Jalan Braga')
  })
  it('drops places outside Bandung and malformed features', () => {
    const json = { features: [feature({ name: 'Jakarta' }, [106.8, -6.2]), feature({ name: 'Rusak' }, 'x'), null, feature({})] }
    expect(parsePhoton(json)).toEqual([])
  })
  it('returns nothing for an unexpected answer', () => {
    expect(parsePhoton('error')).toEqual([])
  })
})

describe('searchLocal', () => {
  const pois: Poi[] = [
    { name: 'Institut Teknologi Bandung', kind: 'kampus', coord: [107.61, -6.89] },
    { name: 'Stasiun Bandung', kind: 'stasiun', coord: [107.6, -6.91] },
  ]
  it('puts names that start with the query first', () => {
    expect(searchLocal(pois, 'band', p => p.kind).map(p => p.name)).toEqual(['Institut Teknologi Bandung', 'Stasiun Bandung'])
    expect(searchLocal(pois, 'stas', p => p.kind)[0].detail).toBe('stasiun')
  })
  it('waits for at least two letters', () => {
    expect(searchLocal(pois, 's', p => p.kind)).toEqual([])
  })
})

describe('insideBbox', () => {
  it('knows Bandung from Jakarta', () => {
    expect(insideBbox([107.6, -6.9])).toBe(true)
    expect(insideBbox([106.8, -6.2])).toBe(false)
  })
})
