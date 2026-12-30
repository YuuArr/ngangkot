import { insideBbox, type Place } from './geocode'
import type { LonLat } from './types'

/** Nama tempat di link dipotong supaya link tetap pendek dan tidak bisa dipakai menyisipkan teks panjang. */
export const MAX_NAME = 80
const COORD_DIGITS = 5

const fmt = ([lon, lat]: LonLat) => `${lat.toFixed(COORD_DIGITS)},${lon.toFixed(COORD_DIGITS)}`

/** Menyusun query link perjalanan, misalnya `?dari=-6.91,107.60&dn=Stasiun+Bandung&ke=...&kn=...`. */
export function tripQuery(from: Place, to: Place): string {
  const q = new URLSearchParams({ dari: fmt(from.coord), dn: from.name.slice(0, MAX_NAME), ke: fmt(to.coord), kn: to.name.slice(0, MAX_NAME) })
  return `?${q.toString()}`
}

function parseCoord(text: string | null): LonLat | null {
  const m = text?.match(/^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/)
  if (!m) return null
  const coord: LonLat = [Number(m[2]), Number(m[1])]
  return insideBbox(coord) ? coord : null
}

function parsePlace(q: URLSearchParams, coordKey: string, nameKey: string): Place | null {
  const coord = parseCoord(q.get(coordKey))
  if (!coord) return null
  const name = (q.get(nameKey) ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) || 'Titik di peta'
  return { name, detail: 'dari link yang dibagikan', coord }
}

/** Membaca titik awal dan tujuan dari link. Titik di luar Bandung atau tidak valid diabaikan. */
export function parseTripQuery(search: string): { from: Place; to: Place } | null {
  const q = new URLSearchParams(search)
  const from = parsePlace(q, 'dari', 'dn')
  const to = parsePlace(q, 'ke', 'kn')
  return from && to ? { from, to } : null
}
