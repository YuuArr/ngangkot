import { cumulative, indexAt, positionAt } from './geo'
import { AVG_SPEED_MS } from './simulation'
import type { LonLat, RouteDirection, RouteLine } from './types'

/** Kecepatan jalan kaki orang dewasa, sekitar 4,5 km/jam. */
export const WALK_SPEED_MS = 4.5 / 3.6
/** Jalan kaki sungguhan lebih jauh dari garis lurus karena mengikuti jalan dan gang. */
export const WALK_DETOUR = 1.3
/** Perkiraan waktu menunggu angkot lewat setiap kali naik. */
export const WAIT_S = 5 * 60
/** Pindah angkot terasa lebih repot dari angka waktunya, jadi diberi tambahan agar rute langsung lebih diutamakan. */
const TRANSFER_PENALTY_S = 3 * 60
/** Jarak garis lurus terjauh untuk berjalan ke tempat naik atau dari tempat turun. */
export const MAX_WALK_M = 1000
/** Jarak garis lurus terjauh antara tempat turun dan tempat naik angkot berikutnya. */
export const TRANSFER_M = 250
export const MAX_TRANSFERS = 2
/** Jarak antar titik naik-turun yang dipertimbangkan di sepanjang jalur. */
const STEP_M = 100
/** Ukuran sel pencarian dalam derajat, sedikit lebih besar dari TRANSFER_M. */
const CELL = 0.0025
/** Selisih jalan kaki yang dianggap sama saat membandingkan dua pilihan. */
const WALK_SLACK_M = 200
/** Pilihan yang jauh lebih lama dari pilihan tercepat tidak ditampilkan. */
const MAX_EXTRA_S = 25 * 60

const M_PER_DEG = 111_320

/** Jarak cepat untuk jarak pendek di sekitar khatulistiwa (Bandung ada di 6,9° LS). */
function nearM(a: LonLat, b: LonLat): number {
  const x = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180))
  const y = b[1] - a[1]
  return Math.hypot(x, y) * M_PER_DEG
}

interface Line {
  route: RouteLine
  dir: number
  direction: RouteDirection
  cum: number[]
}

interface Node {
  line: number
  atM: number
  coord: LonLat
  /** Titik berikutnya di jalur yang sama, -1 bila ini ujung jalur. */
  next: number
}

export interface Network {
  lines: Line[]
  nodes: Node[]
  grid: Map<string, number[]>
  /** Untuk setiap titik: titik jalur lain terdekat yang bisa dicapai dengan jalan kaki, dan jaraknya. */
  transfers: { to: number; m: number }[][]
}

const cellKey = (cx: number, cy: number) => `${cx},${cy}`
const cellOf = (c: LonLat) => [Math.floor(c[0] / CELL), Math.floor(c[1] / CELL)] as const

function nodesWithin(net: Pick<Network, 'grid' | 'nodes'>, c: LonLat, radiusM: number): { node: number; m: number }[] {
  const [cx, cy] = cellOf(c)
  const r = Math.ceil(radiusM / (CELL * M_PER_DEG * 0.99))
  const out: { node: number; m: number }[] = []
  for (let dx = -r; dx <= r; dx++) {
    for (let dy = -r; dy <= r; dy++) {
      for (const n of net.grid.get(cellKey(cx + dx, cy + dy)) ?? []) {
        const m = nearM(c, net.nodes[n].coord)
        if (m <= radiusM) out.push({ node: n, m })
      }
    }
  }
  return out
}

/** Menyiapkan jaringan titik naik-turun dari semua jalur. Cukup sekali setelah data dimuat. */
export function buildNetwork(routes: RouteLine[]): Network {
  const lines: Line[] = routes.flatMap(route => route.directions.map((direction, dir) => ({ route, dir, direction, cum: cumulative(direction.coords) })))
  const nodes: Node[] = []
  const grid = new Map<string, number[]>()
  lines.forEach((l, li) => {
    const length = l.cum.at(-1) ?? 0
    const count = Math.max(1, Math.ceil(length / STEP_M))
    for (let k = 0; k <= count; k++) {
      const atM = Math.min(length, k * STEP_M)
      const id = nodes.length
      nodes.push({ line: li, atM, coord: positionAt(l.direction.coords, l.cum, atM).coord, next: k < count ? id + 1 : -1 })
      const key = cellKey(...cellOf(nodes[id].coord))
      grid.set(key, [...(grid.get(key) ?? []), id])
    }
  })
  const transfers = nodes.map((n, id) => {
    const best = new Map<number, { to: number; m: number }>()
    for (const near of nodesWithin({ grid, nodes }, n.coord, TRANSFER_M)) {
      const other = nodes[near.node]
      if (near.node === id || lines[other.line].route.ref === lines[n.line].route.ref) continue
      const prev = best.get(other.line)
      if (!prev || near.m < prev.m) best.set(other.line, { to: near.node, m: near.m })
    }
    return [...best.values()]
  })
  return { lines, nodes, grid, transfers }
}

export interface WalkLeg {
  kind: 'walk'
  from: LonLat
  to: LonLat
  /** Perkiraan jarak jalan kaki, sudah termasuk belokan. */
  meters: number
  seconds: number
}

export interface RideLeg {
  kind: 'ride'
  route: RouteLine
  dir: number
  direction: RouteDirection
  fromM: number
  toM: number
  coords: LonLat[]
  meters: number
  /** Termasuk waktu menunggu angkot. */
  seconds: number
  boardStreet: string | null
  alightStreet: string | null
}

export type Leg = WalkLeg | RideLeg

export interface Trip {
  legs: Leg[]
  seconds: number
  walkM: number
  rideM: number
  transfers: number
  /** Nomor trayek yang dinaiki, berurutan. */
  refs: string[]
}

const walkLeg = (from: LonLat, to: LonLat): WalkLeg => {
  const meters = nearM(from, to) * WALK_DETOUR
  return { kind: 'walk', from, to, meters, seconds: meters / WALK_SPEED_MS }
}
const walkSeconds = (m: number) => (m * WALK_DETOUR) / WALK_SPEED_MS

/** Bagian garis di antara dua jarak dari awal jalur. */
export function sliceLine(coords: LonLat[], cum: number[], fromM: number, toM: number): LonLat[] {
  const out: LonLat[] = [positionAt(coords, cum, fromM).coord]
  for (let i = 0; i < coords.length; i++) if (cum[i] > fromM && cum[i] < toM) out.push(coords[i])
  out.push(positionAt(coords, cum, toM).coord)
  return out
}

/** Cara sampai di satu titik: naik dari jalan kaki, menumpang dari titik sebelumnya, atau pindah angkot. */
const Step = { Board: 0, Ride: 1, Transfer: 2 } as const
type Step = (typeof Step)[keyof typeof Step]

/**
 * Mencari beberapa pilihan perjalanan angkot dari `from` ke `to`, paling banyak dua kali pindah angkot.
 * Dijkstra pada titik-titik jalur; setiap titik dicatat terpisah untuk 0, 1 dan 2 kali pindah.
 */
export function planTrips(net: Network, from: LonLat, to: LonLat, limit = 5): Trip[] {
  const layers = MAX_TRANSFERS + 1
  const size = net.nodes.length * layers
  const cost = new Float64Array(size).fill(Infinity)
  const prev = new Int32Array(size).fill(-1)
  const how = new Uint8Array(size)
  const heap = new MinHeap()

  for (const s of nodesWithin(net, from, MAX_WALK_M)) {
    const state = s.node * layers
    const c = walkSeconds(s.m) + WAIT_S
    if (c < cost[state]) {
      cost[state] = c
      how[state] = Step.Board
      heap.push(state, c)
    }
  }

  while (heap.size) {
    const [state, c] = heap.pop()
    if (c > cost[state]) continue
    const node = Math.floor(state / layers)
    const k = state % layers
    const n = net.nodes[node]
    const relax = (to: number, nc: number, step: Step) => {
      if (nc < cost[to]) {
        cost[to] = nc
        prev[to] = state
        how[to] = step
        heap.push(to, nc)
      }
    }
    if (n.next >= 0) relax(n.next * layers + k, c + (net.nodes[n.next].atM - n.atM) / AVG_SPEED_MS, Step.Ride)
    // Pindah angkot hanya setelah benar-benar menumpang, bukan langsung sesudah naik atau pindah.
    if (k < MAX_TRANSFERS && how[state] === Step.Ride) {
      for (const t of net.transfers[node]) relax(t.to * layers + k + 1, c + walkSeconds(t.m) + WAIT_S + TRANSFER_PENALTY_S, Step.Transfer)
    }
  }

  const best = new Map<string, Trip>()
  for (const e of nodesWithin(net, to, MAX_WALK_M)) {
    for (let k = 0; k < layers; k++) {
      const state = e.node * layers + k
      if (!Number.isFinite(cost[state]) || how[state] !== Step.Ride) continue
      const trip = buildTrip(net, state, layers, prev, how, from, to)
      const key = trip.refs.join('>')
      const old = best.get(key)
      if (!old || trip.seconds < old.seconds) best.set(key, trip)
    }
  }
  return pickTrips([...best.values()], limit)
}

/** Menyusun ulang langkah-langkah perjalanan dari titik turun terakhir. */
function buildTrip(net: Network, end: number, layers: number, prev: Int32Array, how: Uint8Array, from: LonLat, to: LonLat): Trip {
  const chain: number[] = []
  for (let s = end; s >= 0; s = prev[s]) chain.unshift(s)
  const nodeOf = (s: number) => net.nodes[Math.floor(s / layers)]
  const legs: Leg[] = [walkLeg(from, nodeOf(chain[0]).coord)]
  let boardAt = 0
  for (let i = 1; i <= chain.length; i++) {
    const endsHere = i === chain.length || how[chain[i]] === Step.Transfer
    if (!endsHere) continue
    const a = nodeOf(chain[boardAt])
    const b = nodeOf(chain[i - 1])
    const line = net.lines[a.line]
    const meters = b.atM - a.atM
    legs.push({
      kind: 'ride',
      route: line.route,
      dir: line.dir,
      direction: line.direction,
      fromM: a.atM,
      toM: b.atM,
      coords: sliceLine(line.direction.coords, line.cum, a.atM, b.atM),
      meters,
      seconds: meters / AVG_SPEED_MS + WAIT_S,
      boardStreet: line.direction.streets[indexAt(line.direction.streets, a.atM)]?.name ?? null,
      alightStreet: line.direction.streets[indexAt(line.direction.streets, b.atM)]?.name ?? null,
    })
    if (i < chain.length) {
      legs.push(walkLeg(b.coord, nodeOf(chain[i]).coord))
      boardAt = i
    }
  }
  legs.push(walkLeg(nodeOf(end).coord, to))
  return summarize(legs)
}

function summarize(legs: Leg[]): Trip {
  const rides = legs.filter((l): l is RideLeg => l.kind === 'ride')
  return {
    legs,
    seconds: legs.reduce((s, l) => s + l.seconds, 0),
    walkM: legs.reduce((s, l) => s + (l.kind === 'walk' ? l.meters : 0), 0),
    rideM: rides.reduce((s, l) => s + l.meters, 0),
    transfers: Math.max(0, rides.length - 1),
    refs: rides.map(r => r.route.ref),
  }
}

/** Membuang pilihan yang kalah di semua hal dari pilihan lain, lalu mengurutkan dari yang tercepat. */
export function pickTrips(trips: Trip[], limit: number): Trip[] {
  const sorted = [...trips].sort((a, b) => a.seconds - b.seconds)
  const fastest = sorted[0]?.seconds ?? 0
  const kept = sorted.filter(
    t =>
      t.seconds <= fastest + MAX_EXTRA_S &&
      !sorted.some(o => o !== t && o.transfers <= t.transfers && o.seconds <= t.seconds && o.walkM <= t.walkM + WALK_SLACK_M && (o.transfers < t.transfers || o.seconds < t.seconds)),
  )
  return kept.slice(0, limit)
}

/** Pilihan jalan kaki saja bila tujuan cukup dekat. */
export function walkingTrip(from: LonLat, to: LonLat): Trip | null {
  if (nearM(from, to) > MAX_WALK_M) return null
  return summarize([walkLeg(from, to)])
}

/** Antrean prioritas biner sederhana untuk Dijkstra. */
class MinHeap {
  private items: [number, number][] = []
  get size() {
    return this.items.length
  }
  push(state: number, cost: number) {
    const a = this.items
    a.push([state, cost])
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p][1] <= a[i][1]) break
      ;[a[p], a[i]] = [a[i], a[p]]
      i = p
    }
  }
  pop(): [number, number] {
    const a = this.items
    const top = a[0]
    const last = a.pop()!
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < a.length && a[l][1] < a[m][1]) m = l
        if (r < a.length && a[r][1] < a[m][1]) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
}
