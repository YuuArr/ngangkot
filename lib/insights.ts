import type { RouteLine } from './types'

export interface StreetRank {
  name: string
  refs: string[]
}

/** Jalan yang dilewati paling banyak nomor trayek (arah mana pun). */
export function busiestStreets(routes: RouteLine[], limit = 15): StreetRank[] {
  const map = new Map<string, Set<string>>()
  for (const r of routes)
    for (const d of r.directions)
      for (const s of d.streets) {
        if (!map.has(s.name)) map.set(s.name, new Set())
        map.get(s.name)!.add(r.ref)
      }
  return [...map]
    .map(([name, refs]) => ({ name, refs: [...refs] }))
    .sort((a, b) => b.refs.length - a.refs.length || a.name.localeCompare(b.name, 'id'))
    .slice(0, limit)
}

export const longestDirection = (r: RouteLine) => Math.max(...r.directions.map(d => d.lengthM))

/** Trayek diurutkan dari jalur terpanjang ke terpendek. */
export function byLength(routes: RouteLine[]): RouteLine[] {
  return [...routes].sort((a, b) => longestDirection(b) - longestDirection(a))
}

export function totals(routes: RouteLine[]) {
  const directions = routes.reduce((n, r) => n + r.directions.length, 0)
  const lengthM = routes.reduce((n, r) => n + r.directions.reduce((m, d) => m + d.lengthM, 0), 0)
  return { routes: routes.length, directions, lengthM }
}

/** Pencarian trayek berdasarkan nomor, nama, jalan, atau tempat yang dilewati. */
export function matchRoute(r: RouteLine, query: string, poiNames: string[]): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  if (r.ref.toLowerCase().includes(q) || r.title.toLowerCase().includes(q)) return true
  return r.directions.some(
    d => d.streets.some(s => s.name.toLowerCase().includes(q)) || d.pois.some(p => poiNames[p.poi]?.toLowerCase().includes(q)),
  )
}
