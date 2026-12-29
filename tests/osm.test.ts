import { describe, expect, test } from 'vitest'
import { buildData, cleanName, compareRefs, isCityAngkot, normalizeRef, parsePois, type OsmElement } from '../lib/osm'

describe('isCityAngkot', () => {
  test('memakai tag network bila ada', () => {
    expect(isCityAngkot({ ref: 'KPAD', name: 'Rute Angkot Gegerkalong Girang-KPAD', network: 'Angkot Kota Bandung' })).toBe(true)
    expect(isCityAngkot({ ref: '08', name: 'Rute Angkot Cangkuang-Leuwipanjang', network: 'Angkot Lintas Bandung Raya' })).toBe(false)
  })
  test('menerima angkot kota bernomor', () => {
    expect(isCityAngkot({ ref: '02', name: 'Rute Angkot 02. Abdul Muis → Dago' })).toBe(true)
    expect(isCityAngkot({ ref: '11A', name: 'Rute Angkot 11A. Ciumbuleuit-Stasiun Hall' })).toBe(true)
  })
  test('menolak bus, koridor, dan angkot luar kota', () => {
    expect(isCityAngkot({ ref: 'K2', name: 'Koridor 2 Trans Metro Bandung' })).toBe(false)
    expect(isCityAngkot({ ref: 'Cimahi-Ledeng', name: 'Rute Angkot Cimahi-Ledeng' })).toBe(false)
    expect(isCityAngkot({ ref: '04', name: 'Angkot 04. Cileunyi-Sumedang' })).toBe(false)
    expect(isCityAngkot({ ref: '4', name: 'Koridor 4 Metro Jabar Trans' })).toBe(false)
  })
})

describe('normalizeRef dan compareRefs', () => {
  test('nomor diberi nol di depan', () => {
    expect(normalizeRef('2')).toBe('02')
    expect(normalizeRef('1A')).toBe('01A')
    expect(normalizeRef('16')).toBe('16')
  })
  test('urutan alami: 01A, 01B, 02, 10', () => {
    expect(['10', '02', '01B', '01A'].sort(compareRefs)).toEqual(['01A', '01B', '02', '10'])
  })
})

test('cleanName membuang awalan "Rute Angkot nn."', () => {
  expect(cleanName('Rute Angkot 02. Abdul Muis → Dago')).toBe('Abdul Muis → Dago')
  expect(cleanName('Rute Angkot 16: Dago → Riung Bandung')).toBe('Dago → Riung Bandung')
})

test('cleanName menyeragamkan pemisah arah menjadi →', () => {
  expect(cleanName('Rute Angkot Cangkuang-Leuwipanjang')).toBe('Cangkuang → Leuwipanjang')
  expect(cleanName('Cicaheum - Ciwastra - Derwati')).toBe('Cicaheum → Ciwastra → Derwati')
  expect(cleanName('Sadang Serang-Stasiun Hall')).toBe('Sadang Serang → Stasiun Hall')
  expect(cleanName('Rute Angkot KPAD-Gegerkalong Girang')).toBe('KPAD → Gegerkalong Girang')
  expect(cleanName('Cipagalo (Kalapa) - Sederhana')).toBe('Cipagalo (Kalapa) → Sederhana')
})

test('cleanName tidak memecah nama bertanda hubung', () => {
  expect(cleanName('Alun-alun → Ledeng')).toBe('Alun-alun → Ledeng')
})

describe('parsePois', () => {
  test('memilah jenis tempat dan membuang yang tidak relevan atau ganda', () => {
    const els: OsmElement[] = [
      { type: 'node', id: 1, lat: -6.9, lon: 107.6, tags: { railway: 'station', name: 'Stasiun Bandung' } },
      { type: 'node', id: 2, lat: -6.9, lon: 107.6, tags: { railway: 'station', name: 'Stasiun Bandung' } },
      { type: 'way', id: 3, center: { lat: -6.89, lon: 107.61 }, tags: { amenity: 'bus_station', name: 'Pangkalan Ojek' } },
      { type: 'way', id: 4, center: { lat: -6.89, lon: 107.61 }, tags: { leisure: 'park', name: 'Taman Eatboss' } },
      { type: 'way', id: 5, center: { lat: -6.921, lon: 107.607 }, tags: { leisure: 'park', name: 'Alun-alun Bandung' } },
    ]
    expect(parsePois(els).map(p => [p.name, p.kind])).toEqual([
      ['Stasiun Bandung', 'stasiun'],
      ['Alun-alun Bandung', 'taman'],
    ])
  })
})

describe('buildData', () => {
  // dua way, yang kedua tersimpan terbalik
  const rel: OsmElement = {
    type: 'relation',
    id: 100,
    tags: { ref: '2', name: 'Rute Angkot 02. A → B', colour: '#f59b00', from: 'A', to: 'B' },
    members: [
      { type: 'node', ref: 9, role: 'stop', lat: -6.92, lon: 107.6 },
      { type: 'way', ref: 1, role: '', geometry: [{ lat: -6.92, lon: 107.6 }, { lat: -6.91, lon: 107.6 }] },
      { type: 'way', ref: 2, role: '', geometry: [{ lat: -6.91, lon: 107.61 }, { lat: -6.91, lon: 107.6 }] },
    ],
  }
  const ways: OsmElement[] = [
    { type: 'way', id: 1, tags: { name: 'Jalan Satu' } },
    { type: 'way', id: 2, tags: { name: 'Jalan Dua' } },
  ]
  const pois: OsmElement[] = [
    { type: 'node', id: 50, lat: -6.9101, lon: 107.605, tags: { amenity: 'marketplace', name: 'Pasar Dekat' } },
    { type: 'node', id: 51, lat: -6.95, lon: 107.7, tags: { amenity: 'marketplace', name: 'Pasar Jauh' } },
  ]
  const data = buildData([rel], ways, pois, '2026-01-01T00:00:00Z')
  const d = data.routes[0].directions[0]

  test('trayek dikelompokkan per nomor yang dinormalkan', () => {
    expect(data.routes.map(r => r.ref)).toEqual(['02'])
    expect(data.routes[0].colour).toBe('#f59b00')
    expect(data.routes[0].title).toBe('A – B')
  })
  test('jalan tercatat urut dengan jarak dari awal jalur', () => {
    expect(d.streets.map(s => s.name)).toEqual(['Jalan Satu', 'Jalan Dua'])
    expect(d.streets[0].atM).toBe(0)
    expect(d.streets[1].atM).toBeGreaterThan(1000)
    expect(d.gaps).toBe(0)
  })
  test('hanya tempat yang dekat jalur yang disimpan', () => {
    expect(data.pois.map(p => p.name)).toEqual(['Pasar Dekat'])
    expect(d.pois).toEqual([{ poi: 0, atM: expect.any(Number) }])
  })
})

test('compareRefs menaruh nomor huruf di akhir', () => {
  expect(['KPAD', '11B', '02', '01A', '11A'].sort(compareRefs)).toEqual(['01A', '02', '11A', '11B', 'KPAD'])
})
