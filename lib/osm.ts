import { cumulative, distanceM, nearestOnLine, simplify, stitchWays, type WaySegment } from './geo'
import type { AngkotData, LonLat, Poi, PoiKind, RouteDirection, RouteLine } from './types'

/** Bentuk elemen dari Overpass API yang dipakai di sini. */
export interface OsmMember {
  type: 'node' | 'way' | 'relation'
  ref: number
  role: string
  lat?: number
  lon?: number
  geometry?: ({ lat: number; lon: number } | null)[]
}
export interface OsmElement {
  type: 'node' | 'way' | 'relation'
  id: number
  tags?: Record<string, string>
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  members?: OsmMember[]
}

const FALLBACK_COLOURS = ['#2f6fdf', '#d23f8b', '#0f9d76', '#e0731d', '#7a4fd6', '#b8860b']
const POI_RADIUS_M: Record<PoiKind, number> = { stasiun: 150, terminal: 150, kampus: 150, mal: 150, wisata: 150, pasar: 100, taman: 80 }
const NOISY_POI = /Eatboss|Supermarket|Car Free|Jurusan|Pascasarjana|Magister|PUSAT|Fakultas|Gedung|Program Studi/

/** Angkot kota Bandung bernomor 01A–35. Trayek lain (Cimahi, Kab. Bandung, bus) tidak diambil. */
export const CITY_NETWORK = 'Angkot Kota Bandung'

/**
 * Relasi angkot kota Bandung. Tag `network` dipakai bila ada, karena trayek lintas daerah
 * (mis. "Angkot Lintas Bandung Raya") kadang memakai nomor yang sama dengan trayek kota.
 */
export function isCityAngkot(tags: Record<string, string> = {}): boolean {
  const ref = tags.ref ?? ''
  const name = tags.name ?? ''
  if (!ref || !name.includes('Angkot')) return false
  if (tags.network) return tags.network === CITY_NETWORK
  return /^\d{1,2}[AB]?$/.test(ref) && !name.startsWith('Angkot 04. ')
}

/** "1A" → "01A", "2" → "02", "16" → "16". */
export function normalizeRef(ref: string): string {
  const m = ref.match(/^(\d+)([AB]?)$/)
  return m ? m[1].padStart(2, '0') + m[2] : ref
}

export function cleanName(name: string): string {
  return name
    .replace(/^(Rute )?Angkot( \S+?[.:])?\s*/, '')
    .replace(/\s*(?:→|=>|->)\s*|\s+-\s+|(?<=[A-Za-z)])-(?=[A-Z(])/g, ' → ')
    .trim()
}

export function poiKind(tags: Record<string, string>): PoiKind | null {
  if (tags.railway === 'station') return 'stasiun'
  if (tags.amenity === 'bus_station') return 'terminal'
  if (tags.amenity === 'university') return 'kampus'
  if (tags.shop === 'mall') return 'mal'
  if (tags.amenity === 'marketplace') return 'pasar'
  if (tags.tourism === 'attraction' || tags.tourism === 'museum') return 'wisata'
  if (tags.leisure === 'park') return 'taman'
  return null
}

export function parsePois(elements: OsmElement[]): Poi[] {
  const seen = new Set<string>()
  const out: Poi[] = []
  for (const e of elements) {
    const tags = e.tags ?? {}
    const name = tags.name?.trim()
    const kind = poiKind(tags)
    const lat = e.center?.lat ?? e.lat
    const lon = e.center?.lon ?? e.lon
    if (!name || !kind || lat === undefined || lon === undefined) continue
    if (kind === 'terminal' && !/terminal|stasiun|halte/i.test(name)) continue
    if (kind === 'taman' && !/alun|taman/i.test(name)) continue
    if (NOISY_POI.test(name) || seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    out.push({ name, kind, coord: [round5(lon), round5(lat)] })
  }
  return out
}

const round5 = (v: number) => Math.round(v * 1e5) / 1e5

/** Mengubah satu relasi rute OSM menjadi satu arah trayek. */
export function buildDirection(rel: OsmElement, wayNames: Map<number, string>, pois: Poi[]): RouteDirection | null {
  const tags = rel.tags ?? {}
  const segments: WaySegment[] = []
  for (const m of rel.members ?? []) {
    if (m.type !== 'way' || !['', 'forward', 'backward'].includes(m.role) || !m.geometry) continue
    const coords = m.geometry.filter((g): g is { lat: number; lon: number } => g !== null).map(g => [g.lon, g.lat] as LonLat)
    segments.push({ id: m.ref, coords, role: m.role })
  }
  const stitched = stitchWays(segments)
  if (stitched.coords.length < 2) return null

  const rawLength = cumulative(stitched.coords).at(-1)!
  const coords = simplify(stitched.coords, 3).map(([lon, lat]) => [round5(lon), round5(lat)] as LonLat)
  const cum = cumulative(coords)
  const lengthM = cum.at(-1)!
  const scale = lengthM / rawLength

  const streets: RouteDirection['streets'] = []
  segments.forEach((s, i) => {
    const name = wayNames.get(s.id)
    if (name && streets.at(-1)?.name !== name) streets.push({ name, atM: Math.round(stitched.wayStartM[i] * scale) })
  })

  const hits: RouteDirection['pois'] = []
  pois.forEach((p, i) => {
    const near = nearestOnLine(p.coord, coords, cum)
    if (near.dist < POI_RADIUS_M[p.kind]) hits.push({ poi: i, atM: Math.round(near.atM) })
  })
  hits.sort((a, b) => a.atM - b.atM)

  return {
    osmId: rel.id,
    name: cleanName(tags.name ?? ''),
    from: tags.from ?? null,
    to: tags.to ?? null,
    lengthM: Math.round(lengthM),
    gaps: stitched.gaps,
    coords,
    streets,
    pois: hits,
  }
}

/** Urut nomor (01A, 02, …, 35); nomor berupa huruf seperti "KPAD" di akhir. */
export function compareRefs(a: string, b: string): number {
  const na = parseInt(a, 10)
  const nb = parseInt(b, 10)
  if (Number.isNaN(na) !== Number.isNaN(nb)) return Number.isNaN(na) ? 1 : -1
  return (na - nb || 0) || a.localeCompare(b)
}

/** Menggabungkan arah-arah per nomor trayek dan membuang tempat yang tidak dilewati trayek mana pun. */
export function buildData(relations: OsmElement[], wayTags: OsmElement[], poiElements: OsmElement[], generatedAt: string): AngkotData {
  const wayNames = new Map<number, string>()
  for (const w of wayTags) if (w.tags?.name) wayNames.set(w.id, w.tags.name)
  const allPois = parsePois(poiElements)

  const byRef = new Map<string, { colour?: string; dirs: RouteDirection[] }>()
  for (const rel of relations) {
    if (!isCityAngkot(rel.tags)) continue
    const dir = buildDirection(rel, wayNames, allPois)
    if (!dir) continue
    const ref = normalizeRef(rel.tags!.ref)
    const entry = byRef.get(ref) ?? { dirs: [] }
    entry.colour ??= rel.tags!.colour
    entry.dirs.push(dir)
    byRef.set(ref, entry)
  }

  // simpan hanya tempat yang dilewati, lalu susun ulang indeksnya
  const used = [...new Set([...byRef.values()].flatMap(e => e.dirs.flatMap(d => d.pois.map(p => p.poi))))].sort((a, b) => a - b)
  const remap = new Map(used.map((old, i) => [old, i]))
  const pois = used.map(i => allPois[i])

  let fallback = 0
  const routes: RouteLine[] = [...byRef.keys()].sort(compareRefs).map(ref => {
    const { colour, dirs } = byRef.get(ref)!
    for (const d of dirs) d.pois = d.pois.map(p => ({ poi: remap.get(p.poi)!, atM: p.atM }))
    return {
      ref,
      title: dirs[0].name.replace(/\s*(→|->|–|—|-)\s*/g, ' – '),
      colour: colour ?? FALLBACK_COLOURS[fallback++ % FALLBACK_COLOURS.length],
      directions: dirs,
    }
  })

  return {
    generatedAt,
    source: 'OpenStreetMap lewat Overpass API',
    license: 'Data © kontributor OpenStreetMap, lisensi ODbL 1.0',
    pois,
    routes,
  }
}

export { distanceM }
