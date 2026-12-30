import { describe, expect, test } from 'vitest'
import { busiestStreets, byLength, matchRoute, totals } from '../lib/insights'
import { PLAYBACK_S, playbackDistance, prepare, travelMinutes } from '../lib/simulation'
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

describe('pemutaran perjalanan', () => {
  test('angkot maju sebanding waktu dan selesai dalam PLAYBACK_S detik', () => {
    expect(playbackDistance(0, 6000)).toBe(0)
    expect(playbackDistance(PLAYBACK_S / 2, 6000)).toBeCloseTo(3000)
    expect(playbackDistance(PLAYBACK_S, 6000)).toBe(6000)
  })
  test('berhenti di ujung jalur, tidak berulang dari awal', () => {
    expect(playbackDistance(PLAYBACK_S * 3, 6000)).toBe(6000)
  })
  test('jalur kosong atau waktu negatif memberi nol', () => {
    expect(playbackDistance(5, 0)).toBe(0)
    expect(playbackDistance(-1, 6000)).toBe(0)
  })
  test('waktu tempuh 10 km pada 20 km/jam adalah 30 menit', () => {
    expect(travelMinutes(10_000)).toBe(30)
  })
  test('setiap arah trayek disiapkan dengan panjangnya', () => {
    expect(prepare(routes).every(p => p.length > 0)).toBe(true)
  })
})
