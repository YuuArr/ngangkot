import { describe, expect, it } from 'vitest'
import { rideFare, rupiah, tripFare } from '../lib/fare'
import type { Trip } from '../lib/planner'

describe('rideFare', () => {
  it('follows the Transport for Bandung distance bands', () => {
    expect(rideFare(800)).toBe(3000)
    expect(rideFare(1500)).toBe(3000)
    expect(rideFare(3000)).toBe(5000)
    expect(rideFare(5000)).toBe(5000)
  })

  it('rises gradually between 5 and 25 km, rounded to a thousand', () => {
    expect(rideFare(12_500)).toBe(10_000)
    expect(rideFare(20_000)).toBe(15_000)
    expect(rideFare(25_000)).toBe(18_000)
  })

  it('never goes above the longest-route fare', () => {
    expect(rideFare(40_000)).toBe(18_000)
  })
})

describe('tripFare', () => {
  it('adds one fare per angkot and nothing for walking', () => {
    const ride = (meters: number) => ({ kind: 'ride', meters }) as Trip['legs'][number]
    const walk = { kind: 'walk', meters: 400 } as Trip['legs'][number]
    const trip = { legs: [walk, ride(3000), walk, ride(12_500), walk] } as Trip
    expect(tripFare(trip)).toBe(15_000)
    expect(tripFare({ legs: [walk] } as Trip)).toBe(0)
  })

  it('formats rupiah the Indonesian way', () => {
    expect(rupiah(15000)).toBe('Rp15.000')
  })
})
