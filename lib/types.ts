export type LonLat = [number, number]

export type PoiKind = 'stasiun' | 'terminal' | 'kampus' | 'mal' | 'pasar' | 'wisata' | 'taman'

export interface Poi {
  name: string
  kind: PoiKind
  coord: LonLat
}

/** Nama jalan dan jarak (meter) dari awal jalur saat angkot mulai masuk ke jalan itu. */
export interface StreetStop {
  name: string
  atM: number
}

/** Tempat penting (indeks ke daftar `pois`) dan jaraknya dari awal jalur. */
export interface PoiStop {
  poi: number
  atM: number
}

/** Satu arah atau varian dari satu nomor trayek, sama dengan satu relasi OSM. */
export interface RouteDirection {
  osmId: number
  name: string
  from: string | null
  to: string | null
  lengthM: number
  gaps: number
  coords: LonLat[]
  streets: StreetStop[]
  pois: PoiStop[]
}

export interface RouteLine {
  ref: string
  title: string
  colour: string
  directions: RouteDirection[]
}

export interface AngkotData {
  generatedAt: string
  source: string
  license: string
  pois: Poi[]
  routes: RouteLine[]
}
