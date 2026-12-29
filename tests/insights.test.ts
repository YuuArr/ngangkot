import { describe, expect, it } from 'vitest'
import { directionEnds, endpoints, mainStreets } from '../lib/insights'
import type { RouteDirection } from '../lib/types'

const dir = (streets: [string, number][], lengthM: number): RouteDirection => ({
  osmId: 1,
  name: 'x',
  from: null,
  to: null,
  lengthM,
  gaps: 0,
  coords: [],
  streets: streets.map(([name, atM]) => ({ name, atM })),
  pois: [],
})

describe('mainStreets', () => {
  it('returns the longest streets in travel order', () => {
    const d = dir([['A', 0], ['B', 100], ['C', 1100], ['D', 1200]], 3000)
    expect(mainStreets(d)).toEqual(['B', 'D'])
  })

  it('sums a street that appears twice', () => {
    const d = dir([['A', 0], ['B', 500], ['A', 600], ['C', 1000]], 1100)
    expect(mainStreets(d, 1)).toEqual(['A'])
  })

  it('returns an empty list when there are no streets', () => {
    expect(mainStreets(dir([], 100))).toEqual([])
  })
})

describe('endpoints', () => {
  it('splits a title on the dash', () => {
    expect(endpoints('Abdul Muis – Dago')).toEqual({ from: 'Abdul Muis', to: 'Dago' })
  })

  it('keeps extra dashes in the destination', () => {
    expect(endpoints('Cicaheum – Ciwastra – Derwati')).toEqual({ from: 'Cicaheum', to: 'Ciwastra – Derwati' })
  })

  it('returns null without a dash', () => {
    expect(endpoints('Dago')).toBeNull()
  })
})

describe('directionEnds', () => {
  it('takes the first and last stop', () => {
    expect(directionEnds('Cicaheum → Ciwastra → Derwati')).toEqual({ from: 'Cicaheum', to: 'Derwati' })
  })

  it('ignores notes in brackets', () => {
    expect(directionEnds('Bumi Panyileukan → Sekemirung (Gedebage → Simpang Dago)')).toEqual({ from: 'Bumi Panyileukan', to: 'Sekemirung' })
  })
})
