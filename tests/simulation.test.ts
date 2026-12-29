import { describe, expect, test } from 'vitest'
import { busiestStreets, byLength, matchRoute, totals } from '../lib/insights'
import { AVG_SPEED_MS, distanceAfter, HEADWAY_M, prepare, travelMinutes, vehiclesAt } from '../lib/simulation'
import type { RouteLine } from '../lib/types'

const line = (ref: string, streets: string[], coords: [number, number][], poi?: number): RouteLine => ({
  ref,
  title: ref,
  colour: '#000',
  directions: [
    {
      osmId: Number(ref.replace(/\D/g, '')) || 1,
      name: ref,
      from: null,
      to: null,
      lengthM: 1000 * Number(ref.replace(/\D/g, '')),
      gaps: 0,
      coords,
      streets: streets.map((name, i) => ({ name, atM: i * 100 })),
      pois: poi === undefined ? [] : [{ poi, atM: 0 }],
    },
  ],
})

const routes = [
  line('01', ['Jalan Merdeka', 'Jalan Aceh'], [[107.6, -6.92], [107.6, -6.9]]),
  line('02', ['Jalan Merdeka'], [[107.6, -6.92], [107.6, -6.919]], 0),
  line('03', ['Jalan Merdeka', 'Jalan Riau'], [[107.6, -6.92], [107.65, -6.92]]),
]

describe('wawasan', () => {
  test('jalan terpadat diurutkan dari jumlah trayek terbanyak', () => {
    const top = busiestStreets(routes)
    expect(top[0]).toEqual({ name: 'Jalan Merdeka', refs: ['01', '02', '03'] })
    expect(top).toHaveLength(3)
  })
  test('trayek terpanjang lebih dulu', () => {
    expect(byLength(routes).map(r => r.ref)).toEqual(['03', '02', '01'])
  })
  test('total menjumlahkan semua arah', () => {
    expect(totals(routes)).toEqual({ routes: 3, directions: 3, lengthM: 6000 })
  })
  test('pencarian mencocokkan nomor, jalan, dan nama tempat', () => {
    expect(matchRoute(routes[0], 'aceh', [])).toBe(true)
    expect(matchRoute(routes[1], 'pasar', ['Pasar Baru'])).toBe(true)
    expect(matchRoute(routes[2], 'pasar', ['Pasar Baru'])).toBe(false)
    expect(matchRoute(routes[2], '  ', [])).toBe(true)
  })
})

describe('simulasi', () => {
  test('jarak tempuh berulang dari awal setelah sampai ujung', () => {
    expect(distanceAfter(10, 1000)).toBeCloseTo(10 * AVG_SPEED_MS)
    expect(distanceAfter(1000 / AVG_SPEED_MS + 1, 1000)).toBeCloseTo(AVG_SPEED_MS)
    expect(distanceAfter(5, 0)).toBe(0)
  })
  test('waktu tempuh 10 km pada 20 km/jam adalah 30 menit', () => {
    expect(travelMinutes(10_000)).toBe(30)
  })
  test('banyak angkot sebanding panjang jalur, minimal satu', () => {
    const prepared = prepare(routes)
    const v = vehiclesAt(prepared, 0)
    const long = prepared.find(p => p.route.ref === '03')!
    expect(v.filter(x => x.ref === '02')).toHaveLength(1)
    expect(v.filter(x => x.ref === '03')).toHaveLength(Math.floor(long.length / HEADWAY_M))
  })
  test('filter trayek hanya menampilkan angkot yang dipilih', () => {
    const v = vehiclesAt(prepare(routes), 30, new Set(['01']))
    expect(new Set(v.map(x => x.ref))).toEqual(new Set(['01']))
  })
})
