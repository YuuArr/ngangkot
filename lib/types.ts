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

/** Catatan lapangan tentang satu trayek dari sumber selain OpenStreetMap. */
export interface FieldNote {
  text: string
  /** Kunci ke `AngkotData.sources`. */
  source: string
}

/** Hasil mencocokkan daftar jalan dari sumber lain dengan jalan yang dilewati jalur OSM. */
export interface StreetCheck {
  label: string
  matched: number
  total: number
  /** Jalan yang disebut sumber lain tetapi tidak ada di jalur OSM. */
  missing: string[]
}

export interface RouteLine {
  ref: string
  title: string
  colour: string
  directions: RouteDirection[]
  /** Nama yang dipakai di lapangan bila berbeda dari nama trayek resmi. */
  knownAs?: string[]
  notes?: FieldNote[]
  checks?: StreetCheck[]
}

export interface SourceInfo {
  name: string
  url: string
  /** Tanggal terbit atau tanggal diakses, YYYY-MM atau YYYY-MM-DD. */
  date: string
}

export interface AngkotData {
  generatedAt: string
  source: string
  license: string
  pois: Poi[]
  routes: RouteLine[]
  /** Sumber pembanding untuk `knownAs`, `notes` dan `checks`. */
  sources?: Record<string, SourceInfo>
}
