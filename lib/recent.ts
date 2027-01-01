import type { Place } from './geocode'
import type { LonLat } from './types'

export const RECENT_KEY = 'ngangkot-recent'
export const MAX_RECENT = 5
/** Tempat sedekat ini dianggap sama, supaya riwayat tidak terisi tempat kembar. */
const SAME_PLACE_DEG = 0.0003

const samePlace = (a: LonLat, b: LonLat) => Math.abs(a[0] - b[0]) < SAME_PLACE_DEG && Math.abs(a[1] - b[1]) < SAME_PLACE_DEG

/** Menaruh tempat di depan riwayat tanpa mengubah daftar lama. "Lokasi saya" tidak disimpan karena cepat basi. */
export function addRecent(list: readonly Place[], place: Place, max = MAX_RECENT): Place[] {
  if (place.name === 'Lokasi saya') return [...list]
  return [place, ...list.filter(p => !(p.name === place.name && samePlace(p.coord, place.coord)))].slice(0, max)
}

function isPlace(x: unknown): x is Place {
  if (!x || typeof x !== 'object') return false
  const p = x as Record<string, unknown>
  return (
    typeof p.name === 'string' &&
    Array.isArray(p.coord) &&
    p.coord.length === 2 &&
    p.coord.every(n => typeof n === 'number' && Number.isFinite(n)) &&
    (p.detail === undefined || typeof p.detail === 'string')
  )
}

/** Membaca riwayat yang tersimpan. Isi yang rusak atau diubah tangan diabaikan. */
export function parseRecent(raw: string | null): Place[] {
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    return Array.isArray(data) ? data.filter(isPlace).slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}
