import { describe, expect, test } from 'vitest'
import { bearing, cumulative, distanceM, indexAt, nearestOnLine, positionAt, simplify, stitchWays } from '../lib/geo'
import type { LonLat } from '../lib/types'

// Titik-titik nyata di Bandung
const gedungSate: LonLat = [107.6186, -6.9025]
const alunAlun: LonLat = [107.6074, -6.9218]

describe('distanceM', () => {
  test('jarak Gedung Sate ke Alun-alun sekitar 2,48 km', () => {
    expect(distanceM(gedungSate, alunAlun)).toBeGreaterThan(2400)
    expect(distanceM(gedungSate, alunAlun)).toBeLessThan(2550)
  })
  test('jarak titik ke dirinya sendiri nol', () => {
    expect(distanceM(alunAlun, alunAlun)).toBe(0)
  })
})

describe('bearing', () => {
  test('arah ke utara 0 derajat dan ke timur 90 derajat', () => {
    expect(bearing([107.6, -6.92], [107.6, -6.91])).toBeCloseTo(0, 3)
    expect(bearing([107.6, -6.92], [107.61, -6.92])).toBeCloseTo(90, 1)
  })
})

describe('positionAt', () => {
  const line: LonLat[] = [[107.6, -6.92], [107.6, -6.91], [107.61, -6.91]]
  const cum = cumulative(line)

  test('di tengah segmen pertama, posisinya di tengah dan menghadap utara', () => {
    const p = positionAt(line, cum, cum[1] / 2)
    expect(p.coord[1]).toBeCloseTo(-6.915, 6)
    expect(p.bearing).toBeCloseTo(0, 3)
  })
  test('jarak melebihi panjang garis dijepit ke titik akhir', () => {
    expect(positionAt(line, cum, cum[2] + 500).coord).toEqual(line[2])
  })
  test('jarak negatif dijepit ke titik awal', () => {
    expect(positionAt(line, cum, -10).coord).toEqual(line[0])
  })
  test('garis kosong melempar error', () => {
    expect(() => positionAt([], [], 0)).toThrow()
  })
})

describe('indexAt', () => {
  const streets = [{ atM: 0 }, { atM: 100 }, { atM: 250 }]
  test('mengembalikan jalan yang sedang dilewati', () => {
    expect(indexAt(streets, 0)).toBe(0)
    expect(indexAt(streets, 99)).toBe(0)
    expect(indexAt(streets, 100)).toBe(1)
    expect(indexAt(streets, 9999)).toBe(2)
  })
  test('daftar kosong mengembalikan -1', () => {
    expect(indexAt([], 10)).toBe(-1)
  })
})

describe('simplify', () => {
  test('titik segaris dibuang, ujung dipertahankan', () => {
    const line: LonLat[] = [[107.6, -6.92], [107.6, -6.915], [107.6, -6.91]]
    expect(simplify(line, 1)).toEqual([line[0], line[2]])
  })
  test('tikungan yang lebih besar dari toleransi tetap ada', () => {
    const line: LonLat[] = [[107.6, -6.92], [107.605, -6.915], [107.6, -6.91]]
    expect(simplify(line, 5)).toHaveLength(3)
  })
})

describe('nearestOnLine', () => {
  test('menemukan jarak tegak lurus dan posisi sepanjang garis', () => {
    const line: LonLat[] = [[107.6, -6.92], [107.62, -6.92]]
    const cum = cumulative(line)
    const r = nearestOnLine([107.61, -6.9195], line, cum)
    expect(r.dist).toBeGreaterThan(50)
    expect(r.dist).toBeLessThan(60)
    expect(r.atM / cum[1]).toBeCloseTo(0.5, 2)
  })
})

describe('stitchWays', () => {
  const a: LonLat = [107.6, -6.92]
  const b: LonLat = [107.6, -6.91]
  const c: LonLat = [107.61, -6.91]
  const d: LonLat = [107.61, -6.9]

  test('way yang tersimpan terbalik ikut dibalik agar garis bersambung', () => {
    const r = stitchWays([
      { id: 1, coords: [a, b] },
      { id: 2, coords: [c, b] },
      { id: 3, coords: [c, d] },
    ])
    expect(r.coords).toEqual([a, b, c, d])
    expect(r.gaps).toBe(0)
  })
  test('way pertama dibalik bila ujung awalnya yang menyambung ke way berikutnya', () => {
    const r = stitchWays([
      { id: 1, coords: [b, a] },
      { id: 2, coords: [b, c] },
    ])
    expect(r.coords).toEqual([a, b, c])
  })
  test('celah antar way terhitung', () => {
    const r = stitchWays([
      { id: 1, coords: [a, b] },
      { id: 2, coords: [c, d] },
    ])
    expect(r.gaps).toBe(1)
    expect(r.maxGapM).toBeGreaterThan(1000)
  })
  test('jarak awal setiap way tercatat urut', () => {
    const r = stitchWays([
      { id: 1, coords: [a, b] },
      { id: 2, coords: [b, c] },
    ])
    expect(r.wayStartM[0]).toBe(0)
    expect(r.wayStartM[1]).toBeCloseTo(distanceM(a, b), 3)
  })
})
