import { cumulative, positionAt, type Position } from './geo'
import type { RouteDirection, RouteLine } from './types'

/** Kecepatan rata-rata angkot yang diasumsikan, tanpa macet dan ngetem. */
export const AVG_SPEED_KMH = 20
export const AVG_SPEED_MS = AVG_SPEED_KMH / 3.6
/** Jarak antar angkot pada mode semua trayek. */
export const HEADWAY_M = 2200

export const travelMinutes = (meters: number) => Math.round(meters / AVG_SPEED_MS / 60)

export interface PreparedDirection {
  route: RouteLine
  index: number
  direction: RouteDirection
  cum: number[]
  length: number
}

export function prepare(routes: RouteLine[]): PreparedDirection[] {
  return routes.flatMap(route =>
    route.directions.map((direction, index) => {
      const cum = cumulative(direction.coords)
      return { route, index, direction, cum, length: cum.at(-1) ?? 0 }
    }),
  )
}

/** Jarak tempuh (meter) setelah `simSeconds` detik simulasi, berulang dari awal setelah sampai ujung. */
export function distanceAfter(simSeconds: number, length: number, offsetM = 0): number {
  if (length <= 0) return 0
  const d = (simSeconds * AVG_SPEED_MS + offsetM) % length
  return d < 0 ? d + length : d
}

export interface Vehicle extends Position {
  ref: string
  colour: string
}

/** Semua angkot pada satu waktu simulasi. Banyaknya angkot per jalur sebanding dengan panjang jalurnya. */
export function vehiclesAt(prepared: PreparedDirection[], simSeconds: number, only?: Set<string>): Vehicle[] {
  const out: Vehicle[] = []
  for (const p of prepared) {
    if (only && !only.has(p.route.ref)) continue
    const count = Math.max(1, Math.floor(p.length / HEADWAY_M))
    const seed = (p.direction.osmId % 997) * 13 // supaya jalur bolak-balik tidak berangkat bersamaan
    for (let k = 0; k < count; k++) {
      const d = distanceAfter(simSeconds, p.length, seed + (k * p.length) / count)
      out.push({ ref: p.route.ref, colour: p.route.colour, ...positionAt(p.direction.coords, p.cum, d) })
    }
  }
  return out
}
