import type { LonLat } from './types'

const R = 6_371_008.8
const rad = (d: number) => (d * Math.PI) / 180

/** Jarak dua titik dalam meter (rumus haversine). */
export function distanceM(a: LonLat, b: LonLat): number {
  const dLat = rad(b[1] - a[1])
  const dLon = rad(b[0] - a[0])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Jarak kumulatif dari titik pertama ke setiap titik di garis. */
export function cumulative(line: LonLat[]): number[] {
  const out = new Array<number>(line.length)
  out[0] = 0
  for (let i = 1; i < line.length; i++) out[i] = out[i - 1] + distanceM(line[i - 1], line[i])
  return out
}

/** Arah dari a ke b dalam derajat, 0 = utara, searah jarum jam. */
export function bearing(a: LonLat, b: LonLat): number {
  const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1]))
  const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0]))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

export interface Position {
  coord: LonLat
  bearing: number
}

/** Posisi dan arah hadap pada jarak `d` meter dari awal garis. Jarak di luar rentang dijepit ke ujung garis. */
export function positionAt(line: LonLat[], cum: number[], d: number): Position {
  if (line.length === 0) throw new Error('positionAt: garis kosong')
  if (line.length === 1) return { coord: line[0], bearing: 0 }
  const total = cum[cum.length - 1]
  const s = Math.max(0, Math.min(total, d))
  let lo = 0
  let hi = cum.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= s) lo = mid
    else hi = mid
  }
  const seg = cum[hi] - cum[lo] || 1
  const f = (s - cum[lo]) / seg
  const a = line[lo]
  const b = line[hi]
  return { coord: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], bearing: bearing(a, b) }
}

/** Indeks item terakhir yang `atM`-nya sudah dilewati pada jarak `d`. Daftar harus urut menaik. */
export function indexAt<T extends { atM: number }>(items: T[], d: number): number {
  let idx = -1
  for (let i = 0; i < items.length; i++) {
    if (items[i].atM <= d + 0.5) idx = i
    else break
  }
  return idx
}

/** Proyeksi lokal ke meter (equirectangular) di sekitar titik acuan. Cukup akurat untuk satu kota. */
export function localProjector(origin: LonLat) {
  const kx = (Math.PI / 180) * R * Math.cos(rad(origin[1]))
  const ky = (Math.PI / 180) * R
  return {
    toXY: (p: LonLat): [number, number] => [(p[0] - origin[0]) * kx, (p[1] - origin[1]) * ky],
    toLonLat: (q: [number, number]): LonLat => [q[0] / kx + origin[0], q[1] / ky + origin[1]],
  }
}

function pointSegmentDistance(p: [number, number], a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2))
  return { dist: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t }
}

/** Douglas-Peucker. `toleranceM` dalam meter. Titik pertama dan terakhir selalu dipertahankan. */
export function simplify(line: LonLat[], toleranceM: number): LonLat[] {
  if (line.length < 3) return line.slice()
  const proj = localProjector(line[0])
  const xy = line.map(proj.toXY)
  const keep = new Uint8Array(line.length)
  keep[0] = keep[line.length - 1] = 1
  const stack: [number, number][] = [[0, line.length - 1]]
  while (stack.length) {
    const [i, j] = stack.pop()!
    let best = 0
    let bi = -1
    for (let k = i + 1; k < j; k++) {
      const { dist } = pointSegmentDistance(xy[k], xy[i], xy[j])
      if (dist > best) {
        best = dist
        bi = k
      }
    }
    if (bi >= 0 && best > toleranceM) {
      keep[bi] = 1
      stack.push([i, bi], [bi, j])
    }
  }
  return line.filter((_, k) => keep[k])
}

/** Jarak terdekat titik ke garis, dan posisinya (meter dari awal garis). */
export function nearestOnLine(point: LonLat, line: LonLat[], cum: number[]) {
  const proj = localProjector(point)
  const p: [number, number] = [0, 0]
  let best = { dist: Infinity, atM: 0 }
  for (let i = 0; i + 1 < line.length; i++) {
    const a = proj.toXY(line[i])
    const b = proj.toXY(line[i + 1])
    const { dist, t } = pointSegmentDistance(p, a, b)
    if (dist < best.dist) best = { dist, atM: cum[i] + t * (cum[i + 1] - cum[i]) }
  }
  return best
}

export interface WaySegment {
  id: number
  coords: LonLat[]
  role?: string
}

export interface StitchResult {
  coords: LonLat[]
  /** Jumlah sambungan yang ujungnya berjauhan lebih dari `gapToleranceM`. */
  gaps: number
  maxGapM: number
  /** Jarak dari awal garis saat setiap way mulai, sesuai urutan masukan. */
  wayStartM: number[]
}

/**
 * Menyambung potongan jalan (way) anggota relasi OSM menjadi satu garis urut.
 * Way bisa tersimpan berlawanan arah, jadi setiap potongan dibalik bila ujung
 * akhirnya lebih dekat ke titik terakhir garis.
 */
export function stitchWays(segments: WaySegment[], gapToleranceM = 30): StitchResult {
  const coords: LonLat[] = []
  const wayStartM: number[] = []
  let gaps = 0
  let maxGapM = 0
  let length = 0
  segments.forEach((seg, i) => {
    let g = seg.role === 'backward' ? [...seg.coords].reverse() : seg.coords
    if (g.length === 0) {
      wayStartM.push(length)
      return
    }
    if (coords.length === 0) {
      const next = segments[i + 1]?.coords
      if (next && next.length) {
        const headToNext = Math.min(distanceM(g[0], next[0]), distanceM(g[0], next[next.length - 1]))
        const tailToNext = Math.min(distanceM(g[g.length - 1], next[0]), distanceM(g[g.length - 1], next[next.length - 1]))
        if (headToNext < tailToNext) g = [...g].reverse()
      }
      wayStartM.push(0)
      coords.push(...g)
      for (let k = 1; k < g.length; k++) length += distanceM(g[k - 1], g[k])
      return
    }
    const end = coords[coords.length - 1]
    if (distanceM(end, g[g.length - 1]) < distanceM(end, g[0])) g = [...g].reverse()
    const jump = distanceM(end, g[0])
    if (jump > gapToleranceM) {
      gaps++
      maxGapM = Math.max(maxGapM, jump)
    }
    wayStartM.push(length)
    const start = jump < 1 ? 1 : 0
    for (let k = start; k < g.length; k++) {
      length += distanceM(coords[coords.length - 1], g[k])
      coords.push(g[k])
    }
  })
  return { coords, gaps, maxGapM, wayStartM }
}
