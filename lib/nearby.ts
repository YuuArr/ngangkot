import { cumulative, indexAt, nearestOnLine } from './geo'
import type { LonLat, Poi, PoiKind, RouteDirection, RouteLine } from './types'

/** Tempat penting sejauh ini dari titik naik atau turun masih berguna sebagai patokan. */
export const LANDMARK_M = 600
/** Jarak "lewat sini": sekitar tiga menit jalan kaki ke jalur angkot. */
export const NEARBY_M = 200

export interface Landmark {
  name: string
  kind: PoiKind
  /** `passed`: angkot sudah lewat tempat ini; `ahead`: tempat ini masih di depan. */
  relation: 'passed' | 'ahead'
  /** Jarak di sepanjang jalur dari tempat itu ke titik yang dimaksud. */
  distM: number
}

/**
 * Patokan terdekat di sepanjang jalur untuk titik `atM`, untuk memberi tahu penumpang kapan bilang "kiri".
 * Angkot tidak punya halte, jadi orang Bandung memakai tempat yang dikenal sebagai patokan.
 */
export function landmarkAt(direction: RouteDirection, pois: Poi[], atM: number, maxM = LANDMARK_M): Landmark | null {
  let best: Landmark | null = null
  for (const stop of direction.pois) {
    const distM = Math.abs(atM - stop.atM)
    if (distM > maxM || (best && distM >= best.distM)) continue
    const poi = pois[stop.poi]
    if (!poi) continue
    best = { name: poi.name, kind: poi.kind, relation: stop.atM <= atM ? 'passed' : 'ahead', distM }
  }
  return best
}

export interface NearbyRoute {
  route: RouteLine
  /** Arah yang paling dekat dengan titik. */
  dir: number
  distM: number
  /** Jalan tempat angkot itu lewat di dekat titik. */
  street: string | null
}

/** Trayek yang lewat dalam `radiusM` dari satu titik, terdekat dulu, satu baris per nomor trayek. */
export function routesNear(routes: RouteLine[], point: LonLat, radiusM = NEARBY_M): NearbyRoute[] {
  const out: NearbyRoute[] = []
  for (const route of routes) {
    let best: NearbyRoute | null = null
    route.directions.forEach((d, dir) => {
      const near = nearestOnLine(point, d.coords, cumulative(d.coords))
      if (near.dist > radiusM || (best && near.dist >= best.distM)) return
      best = { route, dir, distM: near.dist, street: d.streets[indexAt(d.streets, near.atM)]?.name ?? null }
    })
    if (best) out.push(best)
  }
  return out.sort((a, b) => a.distM - b.distM)
}
