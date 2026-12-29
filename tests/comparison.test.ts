import { describe, expect, it } from 'vitest'
import { attachComparison, parseComparison } from '../lib/comparison'
import type { AngkotData } from '../lib/types'

const data: AngkotData = { generatedAt: '', source: '', license: '', pois: [], routes: [{ ref: '07', title: 'Cicaheum – Ciwastra', colour: '#000', directions: [] }] }
const doc = {
  sumber: { ib: { nama: 'infobdg', url: 'https://example.org', diakses: '2026-12-29' } },
  trayek: { '07': { namaLapangan: ['Gasibu – Ciwastra'], catatan: [{ teks: 'Jarang penuh.', sumber: 'ib' }], cekJalan: [{ arah: 'A → B', cocok: 3, jumlah: 4, tidakAda: ['Jl. X'] }] } },
}

describe('attachComparison', () => {
  it('adds field names, notes and street checks to the matching route', () => {
    const out = attachComparison(data, parseComparison(doc))
    expect(out.routes[0]).toMatchObject({ knownAs: ['Gasibu – Ciwastra'], notes: [{ text: 'Jarang penuh.', source: 'ib' }], checks: [{ label: 'A → B', matched: 3, total: 4, missing: ['Jl. X'] }] })
    expect(out.sources?.ib).toEqual({ name: 'infobdg', url: 'https://example.org', date: '2026-12-29' })
  })
  it('refuses a route number that the OSM data does not have', () => {
    expect(() => attachComparison(data, parseComparison({ ...doc, trayek: { '99': {} } }))).toThrow('99')
  })
})

describe('parseComparison', () => {
  it('refuses a note that names an unknown source', () => {
    expect(() => parseComparison({ ...doc, trayek: { '07': { catatan: [{ teks: 'x', sumber: 'lain' }] } } })).toThrow('07')
  })
  it('refuses a file without sources', () => {
    expect(() => parseComparison({ trayek: {} })).toThrow()
  })
})
