import type { LonLat, Poi } from './types'

/** Tempat hasil pencarian, dari data Ngangkot sendiri atau dari Photon. */
export interface Place {
  name: string
  /** Keterangan singkat, misalnya kecamatan atau jenis tempat. */
  detail: string
  coord: LonLat
}

const PHOTON_URL = 'https://photon.komoot.io/api/'
/** Wilayah Bandung Raya: barat, selatan, timur, utara. */
export const SEARCH_BBOX: [number, number, number, number] = [107.45, -7.08, 107.85, -6.78]
/** Pusat kota, hanya untuk mengutamakan hasil di Bandung; lokasi pengguna tidak pernah dikirim. */
const BANDUNG_CENTER: LonLat = [107.6098, -6.9147]
const LIMIT = 6

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

export function insideBbox([lon, lat]: LonLat, [w, s, e, n] = SEARCH_BBOX): boolean {
  return lon >= w && lon <= e && lat >= s && lat <= n
}

/** Mengubah jawaban GeoJSON Photon menjadi daftar tempat, membuang isian yang tidak lengkap. */
export function parsePhoton(json: unknown): Place[] {
  if (!isRecord(json) || !Array.isArray(json.features)) return []
  const out: Place[] = []
  for (const f of json.features) {
    if (!isRecord(f) || !isRecord(f.properties) || !isRecord(f.geometry)) continue
    const c = f.geometry.coordinates
    if (!Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number') continue
    const p = f.properties
    const street = str(p.street) && str(p.housenumber) ? `${p.street} ${p.housenumber}` : str(p.street)
    const name = str(p.name) ?? street
    if (!name) continue
    const detail = [name === street ? null : street, str(p.district) ?? str(p.locality), str(p.city)].filter(Boolean).join(', ')
    const coord: LonLat = [c[0], c[1]]
    if (insideBbox(coord) && !out.some(o => o.name === name && o.detail === detail)) out.push({ name, detail, coord })
  }
  return out
}

/** Mencari tempat di Bandung lewat Photon (komoot). Hanya teks yang diketik yang dikirim. */
export async function searchPhoton(query: string, signal: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({
    q: query,
    limit: String(LIMIT),
    lat: String(BANDUNG_CENTER[1]),
    lon: String(BANDUNG_CENTER[0]),
    bbox: SEARCH_BBOX.join(','),
  })
  let res: Response
  try {
    res = await fetch(`${PHOTON_URL}?${params}`, { signal })
  } catch (e) {
    if (signal.aborted) throw e
    throw new Error('Layanan pencarian tempat tidak bisa dihubungi')
  }
  if (!res.ok) throw new Error(`Pencarian tempat gagal (HTTP ${res.status})`)
  return parsePhoton(await res.json())
}

/** Tempat penting dari data Ngangkot yang namanya cocok, tanpa internet. */
export function searchLocal(pois: Poi[], query: string, kindLabel: (p: Poi) => string): Place[] {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  return pois
    .filter(p => p.name.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)))
    .slice(0, 3)
    .map(p => ({ name: p.name, detail: kindLabel(p), coord: p.coord }))
}
