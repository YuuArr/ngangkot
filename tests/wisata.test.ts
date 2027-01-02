import { describe, expect, it } from 'vitest'
import { accessTo, filterWisata, KIND_LABEL, nearbyWisata, walkLabel, WISATA, type Wisata } from '../lib/wisata'
import { insideBbox } from '../lib/geocode'
import type { LonLat, RouteLine } from '../lib/types'

// Sekitar 0,009° = 1 km di Bandung.
const KM = 0.009
const O: LonLat = [107.6, -6.9]
const at = (xKm: number, yKm: number): LonLat => [O[0] + xKm * KM, O[1] + yKm * KM]

const route = (ref: string, coords: LonLat[]): RouteLine => ({
  ref,
  title: ref,
  colour: '#000000',
  directions: [{ osmId: 1, name: ref, from: null, to: null, lengthM: 4000, gaps: 0, coords, streets: [{ name: 'Jalan Satu', atM: 0 }], pois: [] }],
})
const place = (id: string, coord: LonLat, kind: Wisata['kind'] = 'sejarah'): Wisata => ({ id, name: id, kind, coord, about: '' })

describe('data wisata', () => {
  it('memakai id unik dan koordinat di Bandung Raya', () => {
    const ids = WISATA.map(w => w.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const w of WISATA) {
      expect(insideBbox(w.coord), w.name).toBe(true)
      expect(w.about.length, w.name).toBeGreaterThan(20)
      expect(KIND_LABEL[w.kind]).toBeTruthy()
    }
  })
})

describe('accessTo', () => {
  const routes = [route('01', [at(-1, 0.1), at(1, 0.1)]), route('02', [at(-1, 0.3), at(1, 0.3)]), route('03', [at(-1, 3), at(1, 3)])]

  it('mengurutkan trayek yang lewat dekat tempat, terdekat dulu', () => {
    const a = accessTo(routes, place('x', O))
    expect(a.near.map(n => n.route.ref)).toEqual(['01', '02'])
    expect(a.nearest?.route.ref).toBe('01')
  })

  it('tetap memberi trayek terdekat bila tidak ada yang lewat dekat', () => {
    const a = accessTo([routes[2]], place('x', O))
    expect(a.near).toEqual([])
    expect(a.nearest?.route.ref).toBe('03')
    expect(a.nearest!.distM).toBeGreaterThan(3000)
  })
})

describe('walkLabel', () => {
  it('menambah 30% untuk belokan jalan dan membulatkan', () => {
    expect(walkLabel(100)).toBe('±130 m')
    expect(walkLabel(3)).toBe('±10 m')
    expect(walkLabel(800)).toBe('±1,0 km')
  })
})

describe('filterWisata dan nearbyWisata', () => {
  const list = [place('a', O, 'alam'), place('b', at(0.5, 0), 'sejarah'), place('c', at(3, 0), 'alam')]

  it('menyaring menurut jenis, semua bila tanpa jenis', () => {
    expect(filterWisata(list, null).map(w => w.id)).toEqual(['a', 'b', 'c'])
    expect(filterWisata(list, 'alam').map(w => w.id)).toEqual(['a', 'c'])
  })

  it('memberi tempat lain dalam jarak jalan kaki, terdekat dulu, tanpa tempat itu sendiri', () => {
    const near = nearbyWisata(list, list[0])
    expect(near.map(n => n.place.id)).toEqual(['b'])
    expect(near[0].distM).toBeGreaterThan(450)
  })
})
