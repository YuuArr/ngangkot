import { cumulative } from './geo'
import type { RouteDirection, RouteLine } from './types'

/** Kecepatan rata-rata angkot yang diasumsikan, tanpa macet dan ngetem. */
export const AVG_SPEED_KMH = 20
export const AVG_SPEED_MS = AVG_SPEED_KMH / 3.6
/** Lama satu kali putar perjalanan di detail trayek, berapa pun panjang jalurnya. */
export const PLAYBACK_S = 25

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

/**
 * Jarak angkot (meter) dari awal jalur setelah `elapsedS` detik pemutaran.
 * Satu jalur selalu selesai dalam PLAYBACK_S detik lalu berhenti di ujung, tidak berulang.
 */
export function playbackDistance(elapsedS: number, length: number): number {
  if (length <= 0 || elapsedS <= 0) return 0
  return Math.min(length, (elapsedS / PLAYBACK_S) * length)
}
