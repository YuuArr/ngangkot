import { describe, expect, it } from 'vitest'
import { landmarkAt, routesNear } from '../lib/nearby'
import type { LonLat, Poi, RouteLine } from '../lib/types'

// Sekitar 0,009° = 1 km di Bandung.
const KM = 0.009
const O: LonLat = [107.6, -6.9]
const at = (xKm: number, yKm: number): LonLat => [O[0] + xKm * KM, O[1] + yKm * KM]

const pois: Poi[] = [
  { name: 'Pasar Kosambi', kind: 'pasar', coord: at(1, 0) },
  { name: 'Stasiun Bandung', kind: 'stasiun', coord: at(3, 0) },
]
const route = (ref: string, coords: LonLat[]): RouteLine => ({
  ref,
  title: ref,
  colour: '#000000',
  directions: [
    {
      osmId: 1,
      name: ref,
      from: null,
      to: null,
      lengthM: 4000,
      gaps: 0,
      coords,
      streets: [
        { name: 'Jalan Satu', atM: 0 },
        { name: 'Jalan Dua', atM: 2000 },
      ],
      pois: [
        { poi: 0, atM: 1000 },
        { poi: 1, atM: 3000 },
      ],
    },
  ],
})
const A = route('A', [at(0, 0), at(4, 0)])
const B = route('B', [at(0, 1), at(4, 1)])

describe('landmarkAt', () => {
  it('names the place the angkot has just passed', () => {
    expect(landmarkAt(A.directions[0], pois, 1200)).toMatchObject({ name: 'Pasar Kosambi', relation: 'passed', distM: 200 })
  })

  it('names a place still ahead when it is the closest one', () => {
    expect(landmarkAt(A.directions[0], pois, 2900)).toMatchObject({ name: 'Stasiun Bandung', relation: 'ahead', distM: 100 })
  })

  it('gives nothing when every place is too far to be a useful landmark', () => {
    expect(landmarkAt(A.directions[0], pois, 2000)).toBeNull()
  })
})

describe('routesNear', () => {
  it('lists routes within the radius, nearest first, with the street', () => {
    const near = routesNear([B, A], at(2.5, 0.1), 200)
    expect(near.map(n => n.route.ref)).toEqual(['A'])
    expect(near[0].street).toBe('Jalan Dua')
    expect(near[0].distM).toBeGreaterThan(90)
    expect(near[0].distM).toBeLessThan(120)
  })

  it('sorts several routes by distance', () => {
    const near = routesNear([A, B], at(2, 0.6), 700)
    expect(near.map(n => n.route.ref)).toEqual(['B', 'A'])
  })

  it('returns nothing when no route passes nearby', () => {
    expect(routesNear([A, B], at(2, 5))).toEqual([])
  })
})
