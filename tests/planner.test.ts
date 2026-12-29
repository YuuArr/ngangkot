import { describe, expect, it } from 'vitest'
import { buildNetwork, MAX_WALK_M, pickTrips, planTrips, sliceLine, walkingTrip, type Trip } from '../lib/planner'
import { cumulative } from '../lib/geo'
import type { LonLat, RouteLine } from '../lib/types'

// Sekitar 0,009° = 1 km di Bandung.
const KM = 0.009
const O: LonLat = [107.6, -6.9]
const at = (xKm: number, yKm: number): LonLat => [O[0] + xKm * KM, O[1] + yKm * KM]
const line = (ref: string, coords: LonLat[]): RouteLine => ({
  ref,
  title: ref,
  colour: '#000000',
  directions: [{ osmId: 1, name: ref, from: null, to: null, lengthM: 0, gaps: 0, coords, streets: [{ name: `Jalan ${ref}`, atM: 0 }], pois: [] }],
})

// A: barat ke timur sepanjang 8 km. B: selatan ke utara memotong A di x = 6 km. C: jauh di utara.
const A = line('A', [at(0, 0), at(8, 0)])
const B = line('B', [at(6, -1), at(6, 8)])
const C = line('C', [at(0, 20), at(8, 20)])
const net = buildNetwork([A, B, C])

describe('planTrips', () => {
  it('finds a direct ride when one angkot passes both places', () => {
    const trips = planTrips(net, at(0.5, 0.2), at(5, 0.2))
    expect(trips[0].refs).toEqual(['A'])
    expect(trips[0].transfers).toBe(0)
    expect(trips[0].legs.map(l => l.kind)).toEqual(['walk', 'ride', 'walk'])
  })

  it('changes angkot once when no single route connects the places', () => {
    const trips = planTrips(net, at(1, 0.1), at(6.1, 6))
    expect(trips[0].refs).toEqual(['A', 'B'])
    expect(trips[0].transfers).toBe(1)
  })

  it('only rides in the direction the angkot travels', () => {
    const trips = planTrips(net, at(5, 0.1), at(1, 0.1))
    expect(trips.every(t => !t.refs.includes('A'))).toBe(true)
  })

  it('returns nothing when no angkot runs near the start', () => {
    expect(planTrips(net, at(30, 30), at(5, 0))).toEqual([])
  })
})

describe('walkingTrip', () => {
  it('suggests walking for short distances only', () => {
    expect(walkingTrip(at(0, 0), at(0.5, 0))?.legs).toHaveLength(1)
    expect(walkingTrip(at(0, 0), at(MAX_WALK_M / 1000 + 0.5, 0))).toBeNull()
  })
})

describe('pickTrips', () => {
  const trip = (seconds: number, transfers: number, walkM: number): Trip => ({ legs: [], seconds, transfers, walkM, rideM: 0, refs: [] })
  it('drops a trip that is slower, walks more and changes angkot more often', () => {
    const fast = trip(1200, 0, 300)
    expect(pickTrips([trip(1500, 1, 400), fast], 5)).toEqual([fast])
  })
  it('keeps a faster trip even if it needs a transfer', () => {
    expect(pickTrips([trip(2400, 0, 300), trip(1500, 1, 300)], 5)).toHaveLength(2)
  })
})

describe('sliceLine', () => {
  it('cuts the part of a line between two distances', () => {
    const coords = [at(0, 0), at(1, 0), at(2, 0)]
    const part = sliceLine(coords, cumulative(coords), 500, 1500)
    expect(part).toHaveLength(3)
    expect(part[1]).toEqual(at(1, 0))
  })
})
